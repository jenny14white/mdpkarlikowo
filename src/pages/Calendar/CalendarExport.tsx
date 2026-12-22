import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  CalendarDays,
  Download,
  Info,
  Loader2,
  Check,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Dialog } from '../../components/Dialog';
import { DatePicker } from '../../components/DatePicker';
import type { useCalendar } from '../../hooks/useCalendar';
import {
  EVENT_TYPES,
  formatEventDateRange,
  formatEventTimeRange,
  getEventAudience,
  getEventAudienceLabel,
  isEventVisibleInPersonalCalendar,
  isEventVisibleInUnitCalendar,
  type EventRecord,
} from '../../types/event';
import {
  calendarDateKey,
  parseCalendarDate,
  addCalendarDays,
  getCalendarHolidays,
  isEventInCalendarRange,
  sortCalendarEvents,
  getCalendarScopeLabel,
  getCalendarScopeDescription,
  type CalendarHoliday,
} from '../../types/calendar';
import './CalendarExport.css';

type ExportFormat = 'pdf' | 'ics';
type ExportRange = 'current' | 'all' | 'custom';

interface CalendarExportProps {
  h: ReturnType<typeof useCalendar>;
  onClose: () => void;
}

interface ExportOptions {
  format: ExportFormat;
  range: ExportRange;
  dateFrom: string;
  dateTo: string;
  title: string;
  includeDescription: boolean;
  includeLocation: boolean;
  includeHolidays: boolean;
  includeAudience: boolean;
  respectFilters: boolean;
}

interface ExportData {
  events: EventRecord[];
  holidays: CalendarHoliday[];
  period: string;
}

interface ExportRow {
  date: string;
  time: string;
  holiday: boolean;
  values: string[];
}

const BASE = import.meta.env.BASE_URL;
const FONT_VERSION = 'roboto-pl-1';
const FONT_REGULAR = `${BASE}fonts/Roboto-Regular.ttf?v=${FONT_VERSION}`;
const FONT_BOLD = `${BASE}fonts/Roboto-Bold.ttf?v=${FONT_VERSION}`;
const LOGO_PATH = `${BASE}images/logo-print.jpg`;

async function loadFont(path: string): Promise<string> {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Nie udało się wczytać czcionki: ${path}`);
  }

  const bytes = new Uint8Array(await response.arrayBuffer());

  if (
    bytes.length < 12 ||
    new DataView(bytes.buffer).getUint32(0) !== 0x00010000
  ) {
    throw new Error(
      `Nieprawidłowa lub pusta czcionka TTF: ${path}. Uruchom instalator Roboto.`
    );
  }

  let binary = '';

  for (let index = 0; index < bytes.length; index += 8192) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  }

  return btoa(binary);
}

function registerFont(
  pdf: jsPDF,
  filename: string,
  contents: string,
  style: 'normal' | 'bold'
) {
  pdf.addFileToVFS(filename, contents);
  pdf.addFont(filename, 'Roboto', style);
  pdf.setFont('Roboto', style);

  // jsPDF może zgłosić błąd rejestracji tylko w konsoli (PubSub).
  // Nie rozpoczynamy generowania tabeli, jeśli nie ma metryk czcionki.
  const font = pdf.getFont() as unknown as {
    fontName?: string;
    fontStyle?: string;
    metadata?: {
      Unicode?: { widths?: unknown };
      characterToGlyph?: (code: number) => number;
    };
  };

  if (
    font.fontName !== 'Roboto' ||
    font.fontStyle !== style ||
    !font.metadata?.Unicode?.widths
  ) {
    throw new Error(
      `Nie udało się zarejestrować czcionki ${filename}. Uruchom instalator Roboto.`
    );
  }

  const metadata = font.metadata;

  if (
    typeof metadata.characterToGlyph === 'function' &&
    Array.from('ąćęłńóśźżĄĆĘŁŃÓŚŹŻ–—').some(
      (letter) => !metadata.characterToGlyph!(letter.charCodeAt(0))
    )
  ) {
    throw new Error(
      `Czcionka ${filename} nie zawiera wszystkich polskich znaków. Uruchom instalator Roboto.`
    );
  }
}

async function loadLogo(): Promise<string> {
  const response = await fetch(LOGO_PATH);

  if (!response.ok) {
    throw new Error('Nie udało się wczytać logo wydruku MDP Karlikowo.');
  }

  const blob = await response.blob();

  if (!blob.size) {
    throw new Error('Plik logo wydruku jest pusty.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Błąd odczytu logo.'));
    reader.readAsDataURL(blob);
  });
}

function formatDate(value: string): string {
  return parseCalendarDate(value).toLocaleDateString('pl-PL');
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = parseCalendarDate(value);

  return (
    !Number.isNaN(date.getTime()) &&
    calendarDateKey(date) === value &&
    date.getFullYear() >= 1900 &&
    date.getFullYear() <= 2099
  );
}

function escapeICS(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldICSLine(value: string): string {
  const encoder = new TextEncoder();
  const lines: string[] = [];

  let current = '';
  let length = 0;

  for (const character of value) {
    const size = encoder.encode(character).length;

    if (length + size > 75) {
      lines.push(current);
      current = ' ';
      length = 1;
    }

    current += character;
    length += size;
  }

  lines.push(current);

  return lines.join('\r\n');
}

function formatICSDate(value: string): string {
  return value.replace(/-/g, '');
}

function formatICSDateTime(date: string, time: string): string {
  return `${formatICSDate(date)}T${time.replace(':', '')}00`;
}

function formatICSStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function getExportFilename(scope: string, extension: ExportFormat): string {
  const scopeName = scope === 'personal' ? 'osobisty' : 'jednostki';

  return `kalendarz-mdp-${scopeName}-${calendarDateKey(
    new Date()
  )}.${extension}`;
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], {
    type: mime,
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function getExportAudienceLabel(event: EventRecord): string {
  return getEventAudienceLabel(getEventAudience(event));
}

function exportICS(
  data: ExportData,
  options: ExportOptions,
  scope: string,
  isAllowed: () => boolean
) {
  if (!isAllowed()) {
    throw new Error('Dostęp do kalendarza uległ zmianie.');
  }

  const stamp = formatICSStamp(new Date());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MDP Karlikowo//Kalendarz//PL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICS(options.title.trim())}`,
    'X-WR-TIMEZONE:Europe/Warsaw',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Warsaw',
    'BEGIN:STANDARD',
    'DTSTART:19961027T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'END:STANDARD',
    'BEGIN:DAYLIGHT',
    'DTSTART:19960331T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'END:DAYLIGHT',
    'END:VTIMEZONE',
  ];

  for (const event of data.events) {
    if (event.publicationStatus !== 'published') {
      continue;
    }

    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeICS(event.id)}@mdp-karlikowo`,
      `DTSTAMP:${stamp}`,
      `SUMMARY:${escapeICS(event.name)}`,
      `CATEGORIES:${escapeICS(EVENT_TYPES[event.type].label)}`,
      'STATUS:CONFIRMED',
      'CLASS:PRIVATE'
    );

    if (event.allDay) {
      const exclusiveEnd = calendarDateKey(
        addCalendarDays(parseCalendarDate(event.endDate), 1)
      );

      lines.push(
        `DTSTART;VALUE=DATE:${formatICSDate(event.startDate)}`,
        `DTEND;VALUE=DATE:${formatICSDate(exclusiveEnd)}`
      );
    } else {
      if (!event.startTime || !event.endTime) {
        throw new Error(`Wydarzenie „${event.name}” ma nieprawidłowe godziny.`);
      }

      lines.push(
        `DTSTART;TZID=Europe/Warsaw:${formatICSDateTime(
          event.startDate,
          event.startTime
        )}`,
        `DTEND;TZID=Europe/Warsaw:${formatICSDateTime(
          event.endDate,
          event.endTime
        )}`
      );
    }

    if (options.includeLocation && event.location) {
      lines.push(`LOCATION:${escapeICS(event.location)}`);
    }

    const description: string[] = [];

    if (options.includeDescription && event.description) {
      description.push(event.description);
    }

    if (options.includeAudience) {
      description.push(`Odbiorcy: ${getExportAudienceLabel(event)}`);
    }

    if (description.length > 0) {
      lines.push(`DESCRIPTION:${escapeICS(description.join('\n\n'))}`);
    }

    lines.push('END:VEVENT');
  }

  for (const holiday of data.holidays) {
    const exclusiveEnd = calendarDateKey(
      addCalendarDays(parseCalendarDate(holiday.date), 1)
    );

    lines.push(
      'BEGIN:VEVENT',
      `UID:holiday-${holiday.date}@mdp-karlikowo`,
      `DTSTAMP:${stamp}`,
      `SUMMARY:${escapeICS(holiday.name)}`,
      `DTSTART;VALUE=DATE:${formatICSDate(holiday.date)}`,
      `DTEND;VALUE=DATE:${formatICSDate(exclusiveEnd)}`,
      'CATEGORIES:Święta',
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');

  if (!isAllowed()) {
    throw new Error('Dostęp do kalendarza uległ zmianie.');
  }

  downloadFile(
    lines.map(foldICSLine).join('\r\n') + '\r\n',
    getExportFilename(scope, 'ics'),
    'text/calendar;charset=utf-8'
  );
}

async function exportPDF(
  data: ExportData,
  options: ExportOptions,
  scope: string,
  scopeLabel: string,
  isAllowed: () => boolean
) {
  const [regular, bold, logo] = await Promise.all([
    loadFont(FONT_REGULAR),
    loadFont(FONT_BOLD),
    loadLogo(),
  ]);

  if (!isAllowed()) {
    throw new Error(
      'Dostęp do kalendarza uległ zmianie podczas generowania dokumentu.'
    );
  }

  const document = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
    putOnlyUsedFonts: true,
  });

  registerFont(document, 'Roboto-Regular.ttf', regular, 'normal');
  registerFont(document, 'Roboto-Bold.ttf', bold, 'bold');

  document.setFont('Roboto', 'normal');

  document.setProperties({
    title: options.title.trim(),
    subject: scopeLabel,
    author: 'MDP Karlikowo',
    creator: 'System MDP Karlikowo',
  });

  const width = document.internal.pageSize.getWidth();

  const height = document.internal.pageSize.getHeight();

  const headers = ['Termin', 'Godzina', 'Nazwa wydarzenia', 'Typ'];

  if (options.includeAudience) {
    headers.push('Odbiorcy');
  }

  if (options.includeLocation) {
    headers.push('Miejsce');
  }

  if (options.includeDescription) {
    headers.push('Opis');
  }

  const rows: ExportRow[] = data.events
    .filter((event) => event.publicationStatus === 'published')
    .map((event) => {
      const values = [
        formatEventDateRange(event),
        formatEventTimeRange(event),
        event.name,
        EVENT_TYPES[event.type].label,
      ];

      if (options.includeAudience) {
        values.push(getExportAudienceLabel(event));
      }

      if (options.includeLocation) {
        values.push(event.location || '—');
      }

      if (options.includeDescription) {
        values.push(event.description || '—');
      }

      return {
        date: event.startDate,
        time: event.startTime ?? '',
        holiday: false,
        values,
      };
    });

  for (const holiday of data.holidays) {
    const values = [
      formatDate(holiday.date),
      'Cały dzień',
      holiday.name,
      'Święto',
    ];

    if (options.includeAudience) {
      values.push('—');
    }

    if (options.includeLocation) {
      values.push('—');
    }

    if (options.includeDescription) {
      values.push('—');
    }

    rows.push({
      date: holiday.date,
      time: '',
      holiday: true,
      values,
    });
  }

  rows.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.time.localeCompare(b.time) ||
      a.values[2].localeCompare(b.values[2], 'pl')
  );

  // Nagłówek i stopka zgodne ze wzorcem MembersExport.
  const margin = 14;
  const image = document.getImageProperties(logo);
  const ratio = Math.min(27 / image.width, 27 / image.height);
  const logoWidth = image.width * ratio;
  const logoHeight = image.height * ratio;
  const generatedAt = new Date();
  const date = generatedAt.toLocaleDateString('pl-PL');
  const time = generatedAt.toLocaleTimeString('pl-PL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  document.setFont('Roboto', 'bold');
  document.setFontSize(18);

  const titleLines = document.splitTextToSize(
    options.title.trim().toLocaleUpperCase('pl-PL'),
    width - margin * 2
  ) as string[];

  const titleExtra = Math.max(0, titleLines.length - 1) * 7;
  const tableStart = 68 + titleExtra;

  const drawHeader = () => {
    document.setFillColor(255, 255, 255);
    document.rect(0, 0, width, tableStart, 'F');

    document.addImage(
      logo,
      'JPEG',
      margin,
      9 + (27 - logoHeight) / 2,
      logoWidth,
      logoHeight
    );

    const organizationX = margin + logoWidth + 5;

    document.setFont('Roboto', 'bold');
    document.setFontSize(14);
    document.setTextColor(185, 28, 40);
    document.text('MDP KARLIKOWO', organizationX, 17);

    document.setFont('Roboto', 'normal');
    document.setFontSize(8);
    document.setTextColor(85, 92, 102);
    document.text('Ochotnicza Straż Pożarna', organizationX, 23);
    document.text('w Karlikowie', organizationX, 27);

    document.setTextColor(100, 105, 115);
    document.text('DATA WYDRUKU', width - margin, 14, { align: 'right' });

    document.setFont('Roboto', 'bold');
    document.setFontSize(10);
    document.setTextColor(30, 35, 42);
    document.text(date, width - margin, 20, { align: 'right' });

    document.setFont('Roboto', 'normal');
    document.text(time, width - margin, 25, { align: 'right' });

    document.setDrawColor(185, 28, 40);
    document.setLineWidth(0.8);
    document.line(margin, 38, width - margin, 38);

    document.setFont('Roboto', 'bold');
    document.setFontSize(18);
    document.setTextColor(25, 30, 38);
    document.text(titleLines, width / 2, 48, {
      align: 'center',
      lineHeightFactor: 1.1,
    });

    document.setFont('Roboto', 'normal');
    document.setFontSize(9);
    document.setTextColor(100, 105, 115);
    document.text(scopeLabel, width / 2, 54 + titleExtra, {
      align: 'center',
    });

    document.setFontSize(8);
    document.setTextColor(55, 60, 68);
    document.text(`Okres: ${data.period}`, margin, 63 + titleExtra);

    document.text(
      `Wydarzenia: ${data.events.length}   |   Święta: ${data.holidays.length}`,
      width - margin,
      63 + titleExtra,
      { align: 'right' }
    );
  };

  // Dzielimy pozostałe miejsce proporcjonalnie, aby długie opisy nie
  // zawężały nadmiernie nazwy, lokalizacji i grup odbiorców.
  const variableColumns = [{ index: 2, weight: 2.2 }];
  let column = 4;
  if (options.includeAudience) {
    variableColumns.push({ index: column++, weight: 1.15 });
  }
  if (options.includeLocation) {
    variableColumns.push({ index: column++, weight: 1.5 });
  }
  if (options.includeDescription) {
    variableColumns.push({ index: column, weight: 2.7 });
  }

  const columnStyles: Record<number, { cellWidth: number }> = {
    0: { cellWidth: 32 },
    1: { cellWidth: 25 },
    3: { cellWidth: 25 },
  };
  const freeWidth = width - margin * 2 - 32 - 25 - 25;
  const weightSum = variableColumns.reduce((sum, item) => sum + item.weight, 0);
  for (const item of variableColumns) {
    columnStyles[item.index] = {
      cellWidth: (freeWidth * item.weight) / weightSum,
    };
  }

  autoTable(document, {
    head: [headers],
    body: rows.map((row) => row.values),
    startY: tableStart,
    margin: {
      top: tableStart,
      bottom: 20,
      left: margin,
      right: margin,
    },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: 'Roboto',
      fontStyle: 'normal',
      fontSize: headers.length > 6 ? 8 : 9,
      cellPadding: 2.8,
      overflow: 'linebreak',
      valign: 'middle',
      textColor: [30, 35, 42],
      lineColor: [222, 225, 230],
      lineWidth: 0.15,
    },
    headStyles: {
      font: 'Roboto',
      fontStyle: 'bold',
      fillColor: [185, 28, 40],
      textColor: [255, 255, 255],
      lineColor: [185, 28, 40],
      lineWidth: 0.15,
    },
    bodyStyles: {
      font: 'Roboto',
      fontStyle: 'normal',
      fillColor: [255, 255, 255],
    },
    alternateRowStyles: {
      font: 'Roboto',
      fontStyle: 'normal',
      fillColor: [245, 246, 248],
    },
    columnStyles,
    didParseCell: (hook) => {
      if (hook.section === 'body' && rows[hook.row.index]?.holiday) {
        hook.cell.styles.textColor = [185, 28, 40];
        hook.cell.styles.fillColor = [255, 245, 245];
      }
    },
    willDrawPage: drawHeader,
  });

  const pages = document.getNumberOfPages();

  for (let page = 1; page <= pages; page += 1) {
    document.setPage(page);
    document.setDrawColor(210, 214, 220);
    document.setLineWidth(0.2);
    document.line(margin, height - 15, width - margin, height - 15);

    document.setFont('Roboto', 'normal');
    document.setFontSize(7);
    document.setTextColor(110, 115, 125);
    document.text('System MDP Karlikowo', margin, height - 10);

    document.text(`Strona ${page} z ${pages}`, width - margin, height - 10, {
      align: 'right',
    });
  }

  if (!isAllowed()) {
    throw new Error(
      'Dostęp do kalendarza uległ zmianie podczas generowania dokumentu.'
    );
  }

  document.save(getExportFilename(scope, 'pdf'));
}

export function CalendarExport({ h, onClose }: CalendarExportProps) {
  const scopeLabel = getCalendarScopeLabel(h.scope);

  const scopeDescription = getCalendarScopeDescription(h.scope);

  const [options, setOptions] = useState<ExportOptions>({
    format: 'pdf',
    range: 'current',
    dateFrom: calendarDateKey(h.range.start),
    dateTo: calendarDateKey(h.range.end),
    title:
      h.scope === 'personal'
        ? 'Mój kalendarz – MDP Karlikowo'
        : 'Kalendarz jednostki – MDP Karlikowo',
    includeDescription: false,
    includeLocation: true,
    includeHolidays: h.filters.showHolidays,
    includeAudience: true,
    respectFilters: true,
  });

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(false);

  const exportingRef = useRef(false);

  const accessAllowed =
    h.ready &&
    h.canView &&
    Boolean(h.userId) &&
    !h.loading &&
    !h.error &&
    (h.scope === 'personal' || h.canViewUnit);

  const accessKey = [h.userId, h.accountType ?? '', h.scope].join(':');

  const accessRef = useRef({
    key: accessKey,
    allowed: accessAllowed,
    events: h.events,
  });

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    accessRef.current = {
      key: accessKey,
      allowed: accessAllowed,
      events: h.events,
    };
  }, [accessKey, accessAllowed, h.events]);

  function update(values: Partial<ExportOptions>) {
    if (busy) return;

    setOptions((previous) => ({
      ...previous,
      ...values,
    }));

    setError(null);
  }

  const dateError =
    options.range === 'custom' &&
    (!validDate(options.dateFrom) ||
      !validDate(options.dateTo) ||
      options.dateFrom > options.dateTo);

  const titleError =
    options.title.trim().length === 0 || options.title.trim().length > 100;

  const accessibleEvents = useMemo(() => {
    if (!accessAllowed) {
      return [];
    }

    const currentUser = {
      id: h.userId,
      accountType: h.accountType ?? '',
    };

    const filteredIds = new Set(h.filteredEvents.map((event) => event.id));

    return h.events.filter((event) => {
      if (event.publicationStatus !== 'published') {
        return false;
      }

      const visible =
        h.scope === 'personal'
          ? isEventVisibleInPersonalCalendar(event, currentUser)
          : h.canViewUnit && isEventVisibleInUnitCalendar(event);

      if (!visible) {
        return false;
      }

      return !options.respectFilters || filteredIds.has(event.id);
    });
  }, [
    accessAllowed,
    h.userId,
    h.accountType,
    h.scope,
    h.canViewUnit,
    h.events,
    h.filteredEvents,
    options.respectFilters,
  ]);

  const data = useMemo<ExportData>(() => {
    if (dateError || !accessAllowed) {
      return {
        events: [],
        holidays: [],
        period: '',
      };
    }

    let range = h.range;

    if (options.range === 'custom') {
      range = {
        start: parseCalendarDate(options.dateFrom),
        end: parseCalendarDate(options.dateTo),
      };
    }

    if (options.range === 'all' && accessibleEvents.length > 0) {
      const start = accessibleEvents.map((event) => event.startDate).sort()[0];

      const end = accessibleEvents
        .map((event) => event.endDate)
        .sort()
        .slice(-1)[0];

      range = {
        start: parseCalendarDate(start),
        end: parseCalendarDate(end),
      };
    }

    const events = sortCalendarEvents(
      options.range === 'all'
        ? accessibleEvents
        : accessibleEvents.filter((event) =>
            isEventInCalendarRange(event, range)
          )
    );

    const holidays = options.includeHolidays ? getCalendarHolidays(range) : [];

    return {
      events,
      holidays,
      period: `${range.start.toLocaleDateString(
        'pl-PL'
      )} – ${range.end.toLocaleDateString('pl-PL')}`,
    };
  }, [
    dateError,
    accessAllowed,
    options.range,
    options.dateFrom,
    options.dateTo,
    options.includeHolidays,
    accessibleEvents,
    h.range,
  ]);

  const total = data.events.length + data.holidays.length;

  const canExport =
    accessAllowed && !busy && !dateError && !titleError && total > 0;

  async function handleExport() {
    if (!canExport || exportingRef.current) {
      return;
    }

    const initialAccessKey = accessKey;

    const initialEvents = data.events;

    const isAllowed = () => {
      if (
        !mountedRef.current ||
        !accessRef.current.allowed ||
        accessRef.current.key !== initialAccessKey
      ) {
        return false;
      }

      const latestEvents = new Map(
        accessRef.current.events.map((event) => [event.id, event])
      );

      return initialEvents.every((event) => {
        const latest = latestEvents.get(event.id);

        if (!latest || latest.publicationStatus !== 'published') {
          return false;
        }

        const unchanged =
          latest.updatedAt?.seconds === event.updatedAt?.seconds &&
          latest.updatedAt?.nanoseconds === event.updatedAt?.nanoseconds;

        if (!unchanged) {
          return false;
        }

        return h.scope === 'personal'
          ? isEventVisibleInPersonalCalendar(latest, {
              id: h.userId,
              accountType: h.accountType ?? '',
            })
          : isEventVisibleInUnitCalendar(latest);
      });
    };

    exportingRef.current = true;

    setBusy(true);
    setError(null);

    try {
      if (!isAllowed()) {
        throw new Error('Dane kalendarza uległy zmianie. Spróbuj ponownie.');
      }

      if (options.format === 'pdf') {
        await exportPDF(data, options, h.scope, scopeLabel, isAllowed);
      } else {
        exportICS(data, options, h.scope, isAllowed);
      }

      if (mountedRef.current) {
        onClose();
      }
    } catch (value) {
      if (mountedRef.current) {
        setError(
          value instanceof Error
            ? value.message
            : 'Nie udało się wyeksportować kalendarza.'
        );
      }
    } finally {
      exportingRef.current = false;

      if (mountedRef.current) {
        setBusy(false);
      }
    }
  }

  function handleClose() {
    if (!exportingRef.current) {
      onClose();
    }
  }

  return (
    <Dialog
      title="Eksport kalendarza"
      tone="neutral"
      size="lg"
      showIcon={false}
      showFooter={false}
      closeDisabled={busy}
      className="calendar-export-dialog"
      onClose={handleClose}
    >
      <div className="calendar-export" aria-busy={busy}>
        <div className="calendar-export-info">
          <Info size={17} />

          <div>
            <strong>{scopeLabel}</strong>

            <p>{scopeDescription}</p>

            <p>
              Eksport obejmuje wyłącznie opublikowane wydarzenia dostępne w tym
              zakresie kalendarza.
            </p>
          </div>
        </div>

        <div className="calendar-export-section">
          <h3>Format pliku</h3>

          <div className="calendar-export-formats">
            <button
              type="button"
              disabled={busy || !accessAllowed}
              aria-pressed={options.format === 'pdf'}
              className={`calendar-export-format ${
                options.format === 'pdf' ? 'is-active' : ''
              }`}
              onClick={() =>
                update({
                  format: 'pdf',
                })
              }
            >
              <span className="calendar-export-format-icon is-red">
                <FileText size={24} />
              </span>
              <span className="calendar-export-format-text">
                <strong>Dokument PDF</strong>
                <span>Harmonogram do wydruku i udostępnienia</span>
                <small>.pdf</small>
              </span>
              <span className="calendar-export-format-check" aria-hidden="true">
                {options.format === 'pdf' && <Check size={13} />}
              </span>
            </button>

            <button
              type="button"
              disabled={busy || !accessAllowed}
              aria-pressed={options.format === 'ics'}
              className={`calendar-export-format ${
                options.format === 'ics' ? 'is-active' : ''
              }`}
              onClick={() =>
                update({
                  format: 'ics',
                })
              }
            >
              <span className="calendar-export-format-icon is-blue">
                <CalendarDays size={24} />
              </span>
              <span className="calendar-export-format-text">
                <strong>Kalendarz ICS</strong>
                <span>Google Calendar, Outlook, Apple Calendar</span>
                <small>.ics</small>
              </span>
              <span className="calendar-export-format-check" aria-hidden="true">
                {options.format === 'ics' && <Check size={13} />}
              </span>
            </button>
          </div>
        </div>

        <div className="calendar-export-section">
          <h3>Zakres dat</h3>

          <div className="calendar-export-ranges">
            {(
              [
                ['current', 'Aktualnie wyświetlany okres'],
                ['all', 'Wszystkie dostępne wydarzenia'],
                ['custom', 'Własny zakres dat'],
              ] as const
            ).map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="calendar-export-range"
                  value={value}
                  checked={options.range === value}
                  disabled={busy || !accessAllowed}
                  onChange={() =>
                    update({
                      range: value,
                    })
                  }
                />

                {label}
              </label>
            ))}
          </div>

          {options.range === 'custom' && (
            <div className="calendar-export-dates">
              <fieldset
                className="calendar-export-date"
                disabled={busy || !accessAllowed}
                aria-invalid={dateError}
              >
                <legend>Data od</legend>
                <DatePicker
                  value={
                    validDate(options.dateFrom)
                      ? parseCalendarDate(options.dateFrom)
                      : null
                  }
                  onChange={(date) => {
                    if (
                      busy ||
                      !accessAllowed ||
                      !date ||
                      Number.isNaN(date.getTime())
                    )
                      return;
                    const value = calendarDateKey(date);
                    update({ dateFrom: value });
                  }}
                />
              </fieldset>

              <fieldset
                className="calendar-export-date"
                disabled={busy || !accessAllowed}
                aria-invalid={dateError}
              >
                <legend>Data do</legend>
                <DatePicker
                  value={
                    validDate(options.dateTo)
                      ? parseCalendarDate(options.dateTo)
                      : null
                  }
                  onChange={(date) => {
                    if (
                      busy ||
                      !accessAllowed ||
                      !date ||
                      Number.isNaN(date.getTime())
                    )
                      return;
                    const value = calendarDateKey(date);
                    update({ dateTo: value });
                  }}
                />
              </fieldset>
            </div>
          )}

          {dateError && (
            <div className="calendar-export-error" role="alert">
              Wprowadź prawidłowy zakres dat.
            </div>
          )}
        </div>

        <div className="calendar-export-section">
          <h3>Ustawienia eksportu</h3>

          <label className="calendar-export-title">
            <span>Tytuł kalendarza</span>

            <input
              type="text"
              className="form-input"
              maxLength={100}
              value={options.title}
              disabled={busy || !accessAllowed}
              aria-invalid={titleError}
              onChange={(event) =>
                update({
                  title: event.target.value,
                })
              }
            />
          </label>

          {titleError && (
            <div className="calendar-export-error">
              Wprowadź tytuł kalendarza o długości od 1 do 100 znaków.
            </div>
          )}

          <div className="calendar-export-options">
            {(
              [
                ['includeLocation', 'Uwzględnij lokalizację'],
                ['includeDescription', 'Uwzględnij opis wydarzeń'],
                ['includeAudience', 'Uwzględnij grupy odbiorców'],
                ['includeHolidays', 'Uwzględnij polskie święta'],
                ['respectFilters', 'Uwzględnij aktualne filtry'],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={options[key]}
                  disabled={busy || !accessAllowed}
                  onChange={(event) =>
                    update({
                      [key]: event.target.checked,
                    })
                  }
                />

                {label}
              </label>
            ))}
          </div>
        </div>

        <div className="calendar-export-summary" aria-live="polite">
          <div>
            <span>Wydarzenia</span>

            <strong>{data.events.length}</strong>
          </div>

          <div>
            <span>Święta</span>

            <strong>{data.holidays.length}</strong>
          </div>

          <div>
            <span>Łącznie</span>

            <strong>{total}</strong>
          </div>
        </div>

        {data.period && (
          <div className="calendar-export-info">
            <CalendarDays size={17} />

            <p>
              Eksportowany okres: <strong>{data.period}</strong>
            </p>
          </div>
        )}

        {!dateError && accessAllowed && total === 0 && (
          <div className="calendar-export-info">
            <Info size={17} />

            <p>
              Brak wydarzeń i świąt spełniających wybrane kryteria. Zmień zakres
              dat lub ustawienia eksportu.
            </p>
          </div>
        )}

        <div className="calendar-export-info">
          <Info size={17} />

          <div>
            <p>
              {options.format === 'ics'
                ? 'Pobrany plik można zaimportować do Google Calendar, Outlooka lub Apple Calendar. Późniejsze zmiany wydarzeń nie będą synchronizowane automatycznie.'
                : 'Dokument PDF będzie zawierał logo jednostki, wybrany harmonogram, zakres kalendarza, datę wygenerowania i numerację stron.'}
            </p>

            <p>
              Eksport nie zawiera imiennej listy odbiorców, identyfikatorów ich
              kont ani danych dotyczących obecności.
            </p>

            <p>
              Wyłączenie aktualnych filtrów nie zmienia uprawnień do wydarzeń.
            </p>

            <p>
              Pobrany plik jest niezależną kopią danych. Udostępniaj go
              wyłącznie uprawnionym osobom.
            </p>
          </div>
        </div>

        {!accessAllowed && (
          <div className="calendar-export-error" role="alert">
            Eksport jest obecnie niedostępny. Sprawdź dostęp do kalendarza.
          </div>
        )}

        {error && (
          <div className="calendar-export-error" role="alert">
            {error}
          </div>
        )}

        <div className="calendar-export-footer">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={handleClose}
          >
            Anuluj
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={!canExport}
            onClick={() => void handleExport()}
          >
            {busy ? (
              <Loader2 size={17} className="calendar-export-spinner" />
            ) : (
              <Download size={17} />
            )}

            {busy
              ? 'Generowanie...'
              : options.format === 'pdf'
              ? 'Pobierz PDF'
              : 'Pobierz ICS'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default CalendarExport;

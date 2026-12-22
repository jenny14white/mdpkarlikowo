import {
  getEventAudience,
  getEventAudienceLabel,
  isEventVisibleInPersonalCalendar,
  isEventVisibleInUnitCalendar,
  type EventRecord,
  type EventType,
  type EventAudience,
  type EventAudienceUser,
} from './event';

export type CalendarView = 'month' | 'week' | 'day' | 'agenda';

export type CalendarScope = 'personal' | 'all';

export interface CalendarFilters {
  search: string;
  type: EventType | 'all';
  showHolidays: boolean;
}

export interface CalendarHoliday {
  id: string;
  name: string;
  date: string;
}

export interface CalendarRange {
  start: Date;
  end: Date;
}

export interface CalendarCell {
  date: Date;
  key: string;
  currentMonth: boolean;
  today: boolean;
  events: EventRecord[];
  holidays: CalendarHoliday[];
}

export interface CalendarScopeDefinition {
  value: CalendarScope;
  label: string;
  description: string;
}

export interface CalendarEventAudience {
  audience: EventAudience;
  label: string;
  wholeUnit: boolean;
  personalCalendar: boolean;
  unitCalendar: boolean;
  isAuthor: boolean;
  isDirectRecipient: boolean;
  isGroupRecipient: boolean;
  isRecipient: boolean;
}

export const CALENDAR_VIEWS = [
  { value: 'month', label: 'Miesiąc' },
  { value: 'week', label: 'Tydzień' },
  { value: 'day', label: 'Dzień' },
  { value: 'agenda', label: 'Lista' },
] as const;

export const CALENDAR_SCOPES: CalendarScopeDefinition[] = [
  {
    value: 'personal',
    label: 'Mój kalendarz',
    description:
      'Opublikowane wydarzenia utworzone przez Ciebie lub skierowane do Ciebie, Twojej grupy albo całej jednostki.',
  },
  {
    value: 'all',
    label: 'Kalendarz jednostki',
    description: 'Opublikowane wydarzenia skierowane do całej jednostki.',
  },
];

export const CALENDAR_SCOPE_LABELS: Record<CalendarScope, string> = {
  personal: 'Mój kalendarz',
  all: 'Kalendarz jednostki',
};

export const CALENDAR_SCOPE_DESCRIPTIONS: Record<CalendarScope, string> = {
  personal:
    'Wydarzenia utworzone przez Ciebie oraz wydarzenia skierowane do Ciebie, Twojej grupy lub całej jednostki.',
  all: 'Wyłącznie wydarzenia opublikowane dla całej jednostki.',
};

export const CALENDAR_WEEKDAYS = [
  'Poniedziałek',
  'Wtorek',
  'Środa',
  'Czwartek',
  'Piątek',
  'Sobota',
  'Niedziela',
];

export const CALENDAR_WEEKDAYS_SHORT = [
  'PN',
  'WT',
  'ŚR',
  'CZ',
  'PT',
  'SO',
  'ND',
];

export const DEFAULT_CALENDAR_FILTERS: CalendarFilters = {
  search: '',
  type: 'all',
  showHolidays: true,
};

export function isCalendarView(value: unknown): value is CalendarView {
  return (
    value === 'month' ||
    value === 'week' ||
    value === 'day' ||
    value === 'agenda'
  );
}

export function isCalendarScope(value: unknown): value is CalendarScope {
  return value === 'personal' || value === 'all';
}

export function getCalendarScopeLabel(scope: CalendarScope): string {
  return CALENDAR_SCOPE_LABELS[scope];
}

export function getCalendarScopeDescription(scope: CalendarScope): string {
  return CALENDAR_SCOPE_DESCRIPTIONS[scope];
}

export function calendarDateKey(date: Date): string {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, '0');

  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function parseCalendarDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(NaN);
  }

  const [year, month, day] = value.split('-').map(Number);

  const date = new Date(0);

  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return new Date(NaN);
  }

  return date;
}

export function calendarStartOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addCalendarDays(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

export function calendarStartOfWeek(date: Date): Date {
  const offset = (date.getDay() + 6) % 7;

  return addCalendarDays(date, -offset);
}

export function calendarStartOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function calendarEndOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

export function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isCalendarWeekend(date: Date): boolean {
  return date.getDay() === 0 || date.getDay() === 6;
}

export function getCalendarRange(
  date: Date,
  view: CalendarView
): CalendarRange {
  if (view === 'day') {
    const day = calendarStartOfDay(date);

    return {
      start: day,
      end: day,
    };
  }

  if (view === 'week') {
    const start = calendarStartOfWeek(date);

    return {
      start,
      end: addCalendarDays(start, 6),
    };
  }

  return {
    start: calendarStartOfMonth(date),
    end: calendarEndOfMonth(date),
  };
}

export function getCalendarMonthRange(date: Date): CalendarRange {
  const start = calendarStartOfWeek(calendarStartOfMonth(date));

  const lastDay = calendarEndOfMonth(date);

  const end = addCalendarDays(calendarStartOfWeek(lastDay), 6);

  return {
    start,
    end,
  };
}

export function getCalendarDates(range: CalendarRange): Date[] {
  if (
    Number.isNaN(range.start.getTime()) ||
    Number.isNaN(range.end.getTime())
  ) {
    return [];
  }

  const dates: Date[] = [];

  let current = calendarStartOfDay(range.start);

  const end = calendarStartOfDay(range.end);

  while (current.getTime() <= end.getTime()) {
    dates.push(current);

    current = addCalendarDays(current, 1);
  }

  return dates;
}

export function moveCalendarDate(
  date: Date,
  view: CalendarView,
  direction: number
): Date {
  if (!Number.isFinite(direction)) {
    return calendarStartOfDay(date);
  }

  const amount = Math.trunc(direction);

  if (view === 'day') {
    return addCalendarDays(date, amount);
  }

  if (view === 'week') {
    return addCalendarDays(date, amount * 7);
  }

  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function formatCalendarMonth(date: Date): string {
  const value = date.toLocaleDateString('pl-PL', {
    month: 'long',
    year: 'numeric',
  });

  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatCalendarFullDate(date: Date): string {
  const value = date.toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatCalendarShortDate(date: Date): string {
  return date.toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatCalendarTitle(date: Date, view: CalendarView): string {
  if (view === 'day') {
    return formatCalendarFullDate(date);
  }

  if (view === 'week') {
    const { start, end } = getCalendarRange(date, view);

    if (start.getFullYear() !== end.getFullYear()) {
      return `${formatCalendarShortDate(
        start
      )} ${start.getFullYear()} – ${formatCalendarShortDate(
        end
      )} ${end.getFullYear()}`;
    }

    return `${formatCalendarShortDate(start)} – ${formatCalendarShortDate(
      end
    )} ${end.getFullYear()}`;
  }

  return formatCalendarMonth(date);
}

export function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);

  const h = (19 * a + b - d - g + 15) % 30;

  const i = Math.floor(c / 4);
  const k = c % 4;

  const l = (32 + 2 * e + 2 * i - h - k) % 7;

  const m = Math.floor((a + 11 * h + 22 * l) / 451);

  const month = Math.floor((h + l - 7 * m + 114) / 31);

  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(year, month - 1, day);
}

export function getPolishHolidays(year: number): CalendarHoliday[] {
  const holidays: CalendarHoliday[] = [];

  function add(date: Date, name: string) {
    const key = calendarDateKey(date);

    holidays.push({
      id: `${key}-${name}`,
      name,
      date: key,
    });
  }

  add(new Date(year, 0, 1), 'Nowy Rok');

  if (year >= 2011) {
    add(new Date(year, 0, 6), 'Święto Trzech Króli');
  }

  add(new Date(year, 4, 1), 'Święto Pracy');

  add(new Date(year, 4, 3), 'Święto Konstytucji 3 Maja');

  add(new Date(year, 7, 15), 'Wniebowzięcie NMP');

  add(new Date(year, 10, 1), 'Wszystkich Świętych');

  add(new Date(year, 10, 11), 'Narodowe Święto Niepodległości');

  if (year >= 2025) {
    add(new Date(year, 11, 24), 'Wigilia Bożego Narodzenia');
  }

  add(new Date(year, 11, 25), 'Boże Narodzenie');

  add(new Date(year, 11, 26), 'Drugi dzień Bożego Narodzenia');

  const easter = getEasterSunday(year);

  add(easter, 'Wielkanoc');

  add(addCalendarDays(easter, 1), 'Poniedziałek Wielkanocny');

  add(addCalendarDays(easter, 49), 'Zielone Świątki');

  add(addCalendarDays(easter, 60), 'Boże Ciało');

  return holidays.sort((a, b) => a.date.localeCompare(b.date));
}

export function getCalendarHolidays(range: CalendarRange): CalendarHoliday[] {
  if (
    Number.isNaN(range.start.getTime()) ||
    Number.isNaN(range.end.getTime()) ||
    range.start.getTime() > range.end.getTime()
  ) {
    return [];
  }

  const start = calendarDateKey(range.start);

  const end = calendarDateKey(range.end);

  const holidays: CalendarHoliday[] = [];

  for (
    let year = range.start.getFullYear();
    year <= range.end.getFullYear();
    year += 1
  ) {
    holidays.push(...getPolishHolidays(year));
  }

  return holidays.filter(
    (holiday) => holiday.date >= start && holiday.date <= end
  );
}

export function isCalendarEventPublished(event: EventRecord): boolean {
  return event.publicationStatus === 'published';
}

export function getCalendarEventAudience(
  event: EventRecord,
  user?: EventAudienceUser | null
): CalendarEventAudience {
  const audience = getEventAudience(event);

  const isAuthor = Boolean(user?.id && event.createdBy === user.id);

  const isDirectRecipient = Boolean(
    user?.id && audience.userIds.includes(user.id)
  );

  const isGroupRecipient = Boolean(
    user?.id &&
      audience.accountTypes.some(
        (accountType) => accountType === user.accountType
      )
  );

  const isRecipient = Boolean(
    user?.id && (audience.wholeUnit || isDirectRecipient || isGroupRecipient)
  );

  const personalCalendar =
    user && user.id ? isEventVisibleInPersonalCalendar(event, user) : false;

  const unitCalendar = isEventVisibleInUnitCalendar(event);

  return {
    audience,
    label: getEventAudienceLabel(audience),
    wholeUnit: audience.wholeUnit,
    personalCalendar,
    unitCalendar,
    isAuthor,
    isDirectRecipient,
    isGroupRecipient,
    isRecipient,
  };
}

export function isCalendarEventVisible(
  event: EventRecord,
  scope: CalendarScope,
  user?: EventAudienceUser | null
): boolean {
  if (!isCalendarEventPublished(event)) {
    return false;
  }

  if (scope === 'all') {
    return isEventVisibleInUnitCalendar(event);
  }

  if (scope !== 'personal' || !user?.id) {
    return false;
  }

  return isEventVisibleInPersonalCalendar(event, user);
}

export function filterCalendarEventsByScope(
  events: EventRecord[],
  scope: CalendarScope,
  user?: EventAudienceUser | null
): EventRecord[] {
  return sortCalendarEvents(
    events.filter((event) => isCalendarEventVisible(event, scope, user))
  );
}

export function isEventOnCalendarDate(event: EventRecord, date: Date): boolean {
  if (!isCalendarEventPublished(event) || Number.isNaN(date.getTime())) {
    return false;
  }

  const key = calendarDateKey(date);

  return event.startDate <= key && event.endDate >= key;
}

export function isEventInCalendarRange(
  event: EventRecord,
  range: CalendarRange
): boolean {
  if (
    !isCalendarEventPublished(event) ||
    Number.isNaN(range.start.getTime()) ||
    Number.isNaN(range.end.getTime()) ||
    range.start.getTime() > range.end.getTime()
  ) {
    return false;
  }

  return (
    event.startDate <= calendarDateKey(range.end) &&
    event.endDate >= calendarDateKey(range.start)
  );
}

export function isMultiDayCalendarEvent(event: EventRecord): boolean {
  return event.startDate !== event.endDate;
}

export function getCalendarEventTime(event: EventRecord): string {
  if (event.allDay) {
    return 'Cały dzień';
  }

  if (event.startTime && event.endTime) {
    return `${event.startTime}–${event.endTime}`;
  }

  return event.startTime || event.endTime || 'Nie określono godzin';
}

export function filterCalendarEvents(
  events: EventRecord[],
  filters: CalendarFilters
): EventRecord[] {
  const search = filters.search.trim().toLocaleLowerCase('pl-PL');

  return events.filter((event) => {
    if (!isCalendarEventPublished(event)) {
      return false;
    }

    if (filters.type !== 'all' && event.type !== filters.type) {
      return false;
    }

    if (!search) {
      return true;
    }

    const audience = getEventAudience(event);

    const audienceLabel = getEventAudienceLabel(audience);

    const value = [
      event.name,
      event.location,
      event.description,
      event.createdByName,
      audienceLabel,
    ]
      .join(' ')
      .toLocaleLowerCase('pl-PL');

    return value.includes(search);
  });
}

export function sortCalendarEvents(events: EventRecord[]): EventRecord[] {
  return [...events].sort((a, b) => {
    return (
      a.startDate.localeCompare(b.startDate) ||
      Number(b.allDay) - Number(a.allDay) ||
      (a.startTime ?? '').localeCompare(b.startTime ?? '') ||
      a.name.localeCompare(b.name, 'pl') ||
      a.id.localeCompare(b.id)
    );
  });
}

export function createCalendarCells(
  dates: Date[],
  events: EventRecord[],
  holidays: CalendarHoliday[],
  referenceDate: Date,
  today = new Date()
): CalendarCell[] {
  const publishedEvents = sortCalendarEvents(
    events.filter(isCalendarEventPublished)
  );

  const holidaysByDate = new Map<string, CalendarHoliday[]>();

  holidays.forEach((holiday) => {
    const items = holidaysByDate.get(holiday.date) ?? [];

    items.push(holiday);

    holidaysByDate.set(holiday.date, items);
  });

  return dates
    .filter((date) => !Number.isNaN(date.getTime()))
    .map((date) => {
      const key = calendarDateKey(date);

      return {
        date,
        key,
        currentMonth:
          date.getMonth() === referenceDate.getMonth() &&
          date.getFullYear() === referenceDate.getFullYear(),
        today: isSameCalendarDay(date, today),
        events: publishedEvents.filter((event) =>
          isEventOnCalendarDate(event, date)
        ),
        holidays: holidaysByDate.get(key) ?? [],
      };
    });
}

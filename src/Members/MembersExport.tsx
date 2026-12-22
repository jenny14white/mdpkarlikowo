import { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Printer,
  FileText,
  FileSpreadsheet,
  ClipboardList,
  Settings2,
  Columns3,
  X,
  Check,
  Info,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { getMemberDetails } from '../../services/membersService';
import type { Member, MemberDetailsData } from '../../types/member';
import { USER_ACCOUNT_TYPE_LABELS, USER_STATUS_LABELS } from '../../types/user';
import { Dropdown } from '../../components/Dropdown';
import './MembersExport.css';

const FORMAT_OPTIONS = [
  {
    value: 'pdf',
    label: 'Dokument PDF',
    description: 'Gotowy dokument do zapisania',
    extension: '.pdf',
    icon: FileText,
    tone: 'red',
  },
  {
    value: 'print',
    label: 'Wydruk',
    description: 'Dokument do wydrukowania',
    extension: 'Drukarka',
    icon: Printer,
    tone: 'blue',
  },
  {
    value: 'xlsx',
    label: 'Arkusz Excel',
    description: 'Edytowalny arkusz kalkulacyjny',
    extension: '.xlsx',
    icon: FileSpreadsheet,
    tone: 'green',
  },
  {
    value: 'csv',
    label: 'Plik CSV',
    description: 'Uniwersalny format danych',
    extension: '.csv',
    icon: ClipboardList,
    tone: 'orange',
  },
] as const;

type ExportFormat = 'csv' | 'xlsx' | 'pdf' | 'print';
type Orientation = 'auto' | 'portrait' | 'landscape';

type ExportField =
  | 'firstName'
  | 'lastName'
  | 'accountType'
  | 'status'
  | 'birthDate'
  | 'guardianPhone'
  | 'phoneNumber'
  | 'email'
  | 'address';

interface ExportColumn {
  id: ExportField;
  label: string;
  sensitive: boolean;
}

interface MembersExportProps {
  members: Member[];
  allMembers?: Member[];
  canSensitive?: boolean;
}

const BASE = import.meta.env.BASE_URL;
const LOGO_PATH = `${BASE}images/logo-print.jpg`;
const FONT_REGULAR = `${BASE}fonts/Roboto-Regular.ttf`;

const COLUMNS: ExportColumn[] = [
  {
    id: 'firstName',
    label: 'Imię',
    sensitive: false,
  },
  {
    id: 'lastName',
    label: 'Nazwisko',
    sensitive: false,
  },
  {
    id: 'accountType',
    label: 'Typ użytkownika',
    sensitive: false,
  },
  {
    id: 'status',
    label: 'Status',
    sensitive: false,
  },
  {
    id: 'birthDate',
    label: 'Data urodzenia',
    sensitive: true,
  },
  {
    id: 'guardianPhone',
    label: 'Nr telefonu opiekuna',
    sensitive: true,
  },
  {
    id: 'phoneNumber',
    label: 'Nr telefonu członka',
    sensitive: true,
  },
  {
    id: 'email',
    label: 'Adres e-mail',
    sensitive: true,
  },
  {
    id: 'address',
    label: 'Adres zamieszkania',
    sensitive: true,
  },
];

const DEFAULT_FIELDS: ExportField[] = [
  'firstName',
  'lastName',
  'accountType',
  'status',
];

function formatDate(value?: string | null): string {
  if (!value) return '—';

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
}

function formatPhone(value?: string | null): string {
  if (!value) return '—';

  const digits = value.replace(/\D/g, '');

  if (digits.length === 11 && digits.startsWith('48')) {
    return `+48 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }

  if (digits.length === 9) {
    return `+48 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }

  return value;
}

function getFieldValue(
  member: Member,
  field: ExportField,
  details?: MemberDetailsData
): string {
  switch (field) {
    case 'firstName':
      return member.firstName || '—';

    case 'lastName':
      return member.lastName || '—';

    case 'accountType':
      return USER_ACCOUNT_TYPE_LABELS[member.accountType] || '—';

    case 'status':
      return USER_STATUS_LABELS[member.status] || '—';

    case 'birthDate':
      return formatDate(details?.birthDate);

    case 'guardianPhone':
      return member.accountType === 'mdp'
        ? formatPhone(details?.guardianPhone)
        : '—';

    case 'phoneNumber':
      return formatPhone(member.phoneNumber);

    case 'email':
      return member.email || '—';

    case 'address':
      return details?.address || '—';

    default:
      return '—';
  }
}

function getFileDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');

  return (
    [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join(
      '-'
    ) +
    '_' +
    [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join(
      '-'
    )
  );
}

async function loadFont(path: string): Promise<string> {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Nie udało się wczytać czcionki: ${path}`);
  }

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (
    bytes.length < 4 ||
    !(
      (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0) ||
      (bytes[0] === 116 &&
        bytes[1] === 114 &&
        bytes[2] === 117 &&
        bytes[3] === 101)
    )
  ) {
    throw new Error(`Nieprawidłowy plik czcionki TTF: ${path}`);
  }

  let binary = '';

  for (let index = 0; index < bytes.length; index += 8192) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  }

  return btoa(binary);
}

async function loadLogo(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () => {
      reject(new Error('Nie udało się wczytać logo MDP Karlikowo.'));
    };

    image.src = LOGO_PATH;
  });
}

function prepareLogo(image: HTMLImageElement): string {
  const canvas = document.createElement('canvas');

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Nie udało się przygotować logo.');
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);

  return canvas.toDataURL('image/png');
}

export function MembersExport({
  members,
  allMembers,
  canSensitive = false,
}: MembersExportProps) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [orientation, setOrientation] = useState<Orientation>('auto');
  const [scope, setScope] = useState('filtered');
  const [selected, setSelected] = useState<ExportField[]>(DEFAULT_FIELDS);
  const [title, setTitle] = useState('Lista członków');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const dialogId = useId();
  const running = useRef(false);

  const availableColumns = COLUMNS.filter(
    (column) => !column.sensitive || canSensitive
  );

  const selectedColumns = availableColumns.filter((column) =>
    selected.includes(column.id)
  );

  const exportMembers = scope === 'all' && allMembers ? allMembers : members;

  const isDocument = format === 'pdf' || format === 'print';

  const resolvedOrientation =
    orientation === 'auto'
      ? selectedColumns.length > 5 ||
        selectedColumns.some(
          (column) => column.id === 'address' || column.id === 'email'
        )
        ? 'landscape'
        : 'portrait'
      : orientation;

  const toggleField = (field: ExportField) => {
    if (running.current) return;

    setSelected((previous) =>
      previous.includes(field)
        ? previous.filter((item) => item !== field)
        : [...previous, field]
    );
  };

  const selectAll = () => {
    setSelected(availableColumns.map((column) => column.id));
  };

  const openDialog = (nextFormat: ExportFormat) => {
    setFormat(nextFormat);
    setSuccess('');
    setError('');
    setOpen(true);
  };

  const closeDialog = () => {
    if (running.current) return;

    setOpen(false);
    setError('');
  };

  const run = async () => {
    if (running.current) return;

    if (!selectedColumns.length) {
      setError('Wybierz przynajmniej jedną kolumnę.');
      return;
    }

    if (!exportMembers.length) {
      setError('Brak członków do wyeksportowania.');
      return;
    }

    if (isDocument && !title.trim()) {
      setError('Wprowadź tytuł dokumentu.');
      return;
    }

    running.current = true;
    setBusy(true);
    setError('');
    setSuccess('');

    let printWindow: Window | null = null;

    try {
      if (format === 'print') {
        printWindow = window.open('', '_blank');

        if (!printWindow) {
          throw new Error('Przeglądarka zablokowała okno wydruku.');
        }

        printWindow.opener = null;
        printWindow.document.title = 'Przygotowywanie wydruku';

        printWindow.document.body.textContent = 'Przygotowywanie dokumentu...';
      }

      const now = new Date();

      const date = now.toLocaleDateString('pl-PL');

      const time = now.toLocaleTimeString('pl-PL', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      const filename = `czlonkowie_${getFileDate(now)}`;

      const needsDetails = selectedColumns.some(
        (column) =>
          column.id === 'birthDate' ||
          column.id === 'guardianPhone' ||
          column.id === 'address'
      );

      const detailsMap = new Map<string, MemberDetailsData>();

      if (needsDetails) {
        if (!canSensitive) {
          throw new Error('Brak uprawnień do eksportowania danych prywatnych.');
        }

        const batchSize = 10;

        for (let index = 0; index < exportMembers.length; index += batchSize) {
          const batch = exportMembers.slice(index, index + batchSize);

          await Promise.all(
            batch.map(async (member) => {
              const details = await getMemberDetails(member.id);

              detailsMap.set(member.id, details);
            })
          );
        }
      }

      const headers = ['Lp.', ...selectedColumns.map((column) => column.label)];

      const rows = exportMembers.map((member, index) => [
        String(index + 1),
        ...selectedColumns.map((column) =>
          getFieldValue(member, column.id, detailsMap.get(member.id))
        ),
      ]);

      if (format === 'csv') {
        const csv = [headers, ...rows]
          .map((row) =>
            row
              .map((value) => {
                const safeValue = /^[\s]*[=+\-@]|^[\t\r\n]/.test(value)
                  ? "'" + value
                  : value;

                return '"' + safeValue.replace(/"/g, '""') + '"';
              })
              .join(';')
          )
          .join('\r\n');

        const { saveAs } = await import('file-saver');

        saveAs(
          new Blob(['\ufeff', csv], {
            type: 'text/csv;charset=utf-8',
          }),
          `${filename}.csv`
        );
      } else if (format === 'xlsx') {
        const { Workbook } = await import('exceljs');
        const { saveAs } = await import('file-saver');

        const workbook = new Workbook();

        workbook.creator = 'MDP Karlikowo';
        workbook.created = now;

        const worksheet = workbook.addWorksheet('Członkowie', {
          views: [
            {
              state: 'frozen',
              ySplit: 1,
            },
          ],
        });

        worksheet.addRow(headers);

        rows.forEach((row) => {
          worksheet.addRow(row);
        });

        const header = worksheet.getRow(1);

        header.height = 30;

        header.eachCell((cell) => {
          cell.font = {
            name: 'Calibri',
            bold: true,
            size: 11,
            color: { argb: 'FFFFFFFF' },
          };

          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFB91C28' },
          };

          cell.alignment = {
            vertical: 'middle',
            horizontal: 'left',
            wrapText: true,
          };
        });

        worksheet.columns.forEach((column, index) => {
          const maxLength = rows.reduce(
            (maximum, row) => Math.max(maximum, row[index].length),
            headers[index].length
          );

          column.width =
            index === 0 ? 7 : Math.min(Math.max(maxLength + 4, 16), 50);
        });

        worksheet.eachRow((row, index) => {
          if (index === 1) return;

          let lines = 1;

          row.eachCell((cell, columnIndex) => {
            const width = worksheet.getColumn(columnIndex).width || 16;

            lines = Math.max(
              lines,
              Math.ceil(
                String(cell.value ?? '').length / Math.max(width - 3, 1)
              )
            );

            cell.font = {
              name: 'Calibri',
              size: 11,
            };

            cell.alignment = {
              vertical: 'middle',
              wrapText: true,
            };

            cell.border = {
              bottom: {
                style: 'thin',
                color: { argb: 'FFE5E7EB' },
              },
            };

            if (index % 2 === 0) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFF3F4F6' },
              };
            }
          });

          row.height = Math.min(Math.max(24, lines * 16), 400);
        });

        worksheet.autoFilter = {
          from: {
            row: 1,
            column: 1,
          },
          to: {
            row: rows.length + 1,
            column: headers.length,
          },
        };

        worksheet.pageSetup = {
          paperSize: 9,
          orientation: resolvedOrientation,
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
          printTitlesRow: '1:1',
        };

        const buffer = await workbook.xlsx.writeBuffer();

        saveAs(
          new Blob([buffer as ArrayBuffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
          `${filename}.xlsx`
        );
      } else {
        const { jsPDF } = await import('jspdf');

        const { default: autoTable } = await import('jspdf-autotable');

        const [regularFont, logo] = await Promise.all([
          loadFont(FONT_REGULAR),
          loadLogo(),
        ]);

        const logoData = prepareLogo(logo);

        const pdf = new jsPDF({
          orientation: resolvedOrientation,
          unit: 'mm',
          format: 'a4',
          compress: true,
        });

        pdf.addFileToVFS('Roboto-Regular.ttf', regularFont);

        pdf.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');

        pdf.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');

        pdf.setFont('Roboto', 'normal');

        pdf.setProperties({
          title: title.trim(),
          subject: 'Ewidencja członków MDP i OSP',
          author: 'MDP Karlikowo',
          creator: 'System MDP Karlikowo',
        });

        const pageWidth = pdf.internal.pageSize.getWidth();

        const pageHeight = pdf.internal.pageSize.getHeight();

        const margin = 14;

        const logoScale = Math.min(
          27 / logo.naturalWidth,
          27 / logo.naturalHeight
        );

        const logoWidth = logo.naturalWidth * logoScale;

        const logoHeight = logo.naturalHeight * logoScale;

        const documentTitle = title.trim().toLocaleUpperCase('pl-PL');

        pdf.setFont('Roboto', 'bold');
        pdf.setFontSize(18);

        const titleLines = pdf.splitTextToSize(
          documentTitle,
          pageWidth - margin * 2
        ) as string[];

        const titleExtra = Math.max(0, titleLines.length - 1) * 7;

        const tableStart = 68 + titleExtra;

        const drawHeader = () => {
          pdf.setFillColor(255, 255, 255);

          pdf.rect(0, 0, pageWidth, tableStart, 'F');

          pdf.addImage(logoData, 'PNG', margin, 9, logoWidth, logoHeight);

          const organizationX = margin + logoWidth + 5;

          pdf.setFont('Roboto', 'bold');
          pdf.setFontSize(14);
          pdf.setTextColor(185, 28, 40);

          pdf.text('MDP KARLIKOWO', organizationX, 17);

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(85, 92, 102);

          pdf.text('Ochotnicza Straż Pożarna', organizationX, 23);

          pdf.text('w Karlikowie', organizationX, 27);

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(100, 105, 115);

          pdf.text('DATA WYDRUKU', pageWidth - margin, 14, { align: 'right' });

          pdf.setFont('Roboto', 'bold');
          pdf.setFontSize(10);
          pdf.setTextColor(30, 35, 42);

          pdf.text(date, pageWidth - margin, 20, { align: 'right' });

          pdf.setFont('Roboto', 'normal');

          pdf.text(time, pageWidth - margin, 25, { align: 'right' });

          pdf.setDrawColor(185, 28, 40);
          pdf.setLineWidth(0.8);

          pdf.line(margin, 38, pageWidth - margin, 38);

          pdf.setFont('Roboto', 'bold');
          pdf.setFontSize(18);
          pdf.setTextColor(25, 30, 38);

          pdf.text(titleLines, pageWidth / 2, 48, {
            align: 'center',
            lineHeightFactor: 1.1,
          });

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(9);
          pdf.setTextColor(100, 105, 115);

          pdf.text(
            'Ewidencja członków MDP i OSP',
            pageWidth / 2,
            54 + titleExtra,
            { align: 'center' }
          );

          pdf.setFontSize(8);
          pdf.setTextColor(55, 60, 68);

          pdf.text(
            scope === 'all' && allMembers
              ? 'Zakres: wszyscy członkowie'
              : 'Zakres: aktualne filtry',
            margin,
            63 + titleExtra
          );

          pdf.text(
            `Liczba członków: ${exportMembers.length}`,
            pageWidth - margin,
            63 + titleExtra,
            { align: 'right' }
          );
        };

        autoTable(pdf, {
          head: [headers],
          body: rows,
          startY: tableStart,
          theme: 'grid',

          margin: {
            top: tableStart,
            left: margin,
            right: margin,
            bottom: 20,
          },

          styles: {
            font: 'Roboto',
            fontStyle: 'normal',
            fontSize: selectedColumns.length > 7 ? 7 : 9,
            cellPadding: selectedColumns.length > 7 ? 2 : 2.8,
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
            fillColor: [255, 255, 255],
          },

          alternateRowStyles: {
            fillColor: [245, 246, 248],
          },

          columnStyles: {
            0: {
              cellWidth: 9,
              halign: 'center',
            },
          },

          showHead: 'everyPage',
          rowPageBreak: 'avoid',

          willDrawPage: () => {
            drawHeader();
          },
        });

        const pageCount = pdf.getNumberOfPages();

        for (let page = 1; page <= pageCount; page++) {
          pdf.setPage(page);

          pdf.setDrawColor(210, 214, 220);
          pdf.setLineWidth(0.2);

          pdf.line(
            margin,
            pageHeight - 15,
            pageWidth - margin,
            pageHeight - 15
          );

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(7);
          pdf.setTextColor(110, 115, 125);

          pdf.text('System MDP Karlikowo', margin, pageHeight - 10);

          pdf.text(
            `Strona ${page} z ${pageCount}`,
            pageWidth - margin,
            pageHeight - 10,
            { align: 'right' }
          );
        }

        if (format === 'print') {
          if (!printWindow || printWindow.closed) {
            throw new Error('Okno wydruku zostało zamknięte.');
          }

          pdf.autoPrint();

          const url = String(pdf.output('bloburl'));

          printWindow.location.replace(url);

          window.setTimeout(() => {
            URL.revokeObjectURL(url);
          }, 600000);
        } else {
          pdf.save(`${filename}.pdf`);
        }
      }

      setSuccess(
        format === 'print'
          ? 'Otwarto dokument do wydruku.'
          : 'Przygotowano plik do pobrania.'
      );
    } catch (cause) {
      console.error('[MembersExport] Błąd eksportu', cause);
      if (printWindow && !printWindow.closed) {
        printWindow.close();
      }

      setError(
        cause instanceof Error
          ? `${cause.name}: ${cause.message}`
          : String(cause || 'Nie udało się wygenerować dokumentu.')
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="members-export">
      <button
        type="button"
        className="btn btn-secondary"
        disabled={busy || !(members.length || allMembers?.length)}
        onClick={() => openDialog('print')}
      >
        <Printer size={16} />
        Drukuj
      </button>

      <button
        type="button"
        className="btn btn-secondary"
        disabled={busy || !(members.length || allMembers?.length)}
        onClick={() => openDialog('pdf')}
      >
        <Download size={16} />
        Eksportuj
      </button>

      {open &&
        createPortal(
          <div
            className="members-export-overlay"
            onClick={(event) => {
              if (event.target === event.currentTarget) closeDialog();
            }}
          >
            <div
              className="members-export-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby={dialogId}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  closeDialog();
                }
              }}
            >
              <header className="members-export-header">
                <div className="members-export-header-icon">
                  <Download size={25} />
                </div>
                <div className="members-export-heading">
                  <h2 id={dialogId}>Eksport listy członków</h2>
                  <p>Przygotuj dokument lub arkusz z listą członków.</p>
                </div>
                <button
                  type="button"
                  className="members-export-close"
                  onClick={closeDialog}
                  disabled={busy}
                  aria-label="Zamknij eksport"
                  autoFocus
                >
                  <X size={21} />
                </button>
              </header>
              <div className="members-export-content">
                <fieldset
                  className="members-export-fieldset"
                  disabled={busy}
                  onChange={() => {
                    setSuccess('');
                    setError('');
                  }}
                >
                  <section className="members-export-section">
                    <h3>
                      <FileText size={18} /> Format dokumentu
                    </h3>
                    <div className="members-export-formats">
                      {FORMAT_OPTIONS.map((item) => {
                        const Icon = item.icon;
                        const active = format === item.value;
                        return (
                          <button
                            type="button"
                            key={item.value}
                            className={`members-export-format${
                              active ? ' is-selected' : ''
                            }`}
                            aria-pressed={active}
                            onClick={() => {
                              setFormat(item.value as ExportFormat);
                              setSuccess('');
                              setError('');
                            }}
                          >
                            <span
                              className={`members-export-format-icon is-${item.tone}`}
                            >
                              <Icon size={24} />
                            </span>
                            <span className="members-export-format-text">
                              <strong>{item.label}</strong>
                              <span>{item.description}</span>
                              <small>{item.extension}</small>
                            </span>
                            <span className="members-export-format-check">
                              {active && <Check size={14} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  <section className="members-export-section">
                    <h3>
                      <Settings2 size={18} /> Ustawienia dokumentu
                    </h3>
                    <Dropdown
                      label="Zakres danych"
                      value={scope}
                      disabled={busy}
                      options={[
                        { value: 'filtered', label: 'Aktualne filtry' },
                        ...(allMembers
                          ? [{ value: 'all', label: 'Wszyscy członkowie' }]
                          : []),
                      ]}
                      onChange={(value) => {
                        setScope(value);
                        setSuccess('');
                        setError('');
                      }}
                    />
                    {isDocument && (
                      <>
                        <label className="members-export-field">
                          <span>Tytuł dokumentu</span>
                          <input
                            value={title}
                            maxLength={60}
                            onChange={(event) => setTitle(event.target.value)}
                          />
                        </label>
                        <Dropdown
                          label="Orientacja dokumentu A4"
                          value={orientation}
                          disabled={busy}
                          options={[
                            { value: 'auto', label: 'Automatyczna' },
                            { value: 'portrait', label: 'Pionowa' },
                            { value: 'landscape', label: 'Pozioma' },
                          ]}
                          onChange={(value) => {
                            setOrientation(value as Orientation);
                            setSuccess('');
                            setError('');
                          }}
                        />
                      </>
                    )}
                  </section>
                  <section className="members-export-section">
                    <h3>
                      <Columns3 size={18} /> Kolumny dokumentu
                    </h3>
                    <div className="members-export-section-header">
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            selectAll();
                            setSuccess('');
                          }}
                        >
                          Zaznacz wszystkie
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected([]);
                            setSuccess('');
                          }}
                        >
                          Odznacz wszystkie
                        </button>
                      </div>
                    </div>
                    <div className="members-export-options">
                      {COLUMNS.map((column) => (
                        <label
                          key={column.id}
                          className="members-export-option"
                        >
                          <input
                            type="checkbox"
                            checked={selectedColumns.some(
                              (item) => item.id === column.id
                            )}
                            disabled={column.sensitive && !canSensitive}
                            onChange={() => toggleField(column.id)}
                          />
                          <span>{column.label}</span>
                        </label>
                      ))}
                    </div>
                    {!canSensitive && (
                      <p className="members-export-help">
                        Eksport dodatkowych danych osobowych wymaga odpowiednich
                        uprawnień.
                      </p>
                    )}
                  </section>
                </fieldset>
                <div className="members-export-preview">
                  <div className="members-export-preview-icon">
                    <ClipboardList size={22} />
                  </div>
                  <div>
                    <strong>
                      {isDocument
                        ? title.trim() || 'Lista członków'
                        : 'Lista członków'}
                    </strong>
                    <span>
                      {scope === 'all' && allMembers
                        ? 'Wszyscy członkowie'
                        : 'Aktualne filtry'}
                    </span>
                    <span>
                      {exportMembers.length} członków ·{' '}
                      {selectedColumns.length + 1} kolumn ·{' '}
                      {format === 'print' ? 'Wydruk' : format.toUpperCase()}
                      {isDocument
                        ? ` · ${
                            resolvedOrientation === 'portrait'
                              ? 'Pionowa'
                              : 'Pozioma'
                          }`
                        : ''}
                    </span>
                  </div>
                </div>
                {selectedColumns.some((column) => column.sensitive) && (
                  <div className="members-export-information">
                    <Info size={18} />
                    <div>
                      <strong>Dane osobowe</strong>
                      <p>
                        Dokument będzie zawierał dane osobowe. Przechowuj go w
                        bezpiecznym miejscu i nie udostępniaj osobom
                        nieuprawnionym.
                      </p>
                    </div>
                  </div>
                )}
                {success && (
                  <div
                    className="members-export-message is-success"
                    role="status"
                  >
                    <Check size={18} />
                    <span>{success}</span>
                  </div>
                )}
              </div>
              {error && (
                <div className="members-export-message is-danger" role="alert">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}
              <footer className="members-export-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeDialog}
                  disabled={busy}
                >
                  Zamknij
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={
                    busy ||
                    !selectedColumns.length ||
                    !exportMembers.length ||
                    (isDocument && !title.trim())
                  }
                  onClick={() => void run()}
                >
                  {busy ? (
                    <Loader2 size={18} className="members-export-spin" />
                  ) : format === 'print' ? (
                    <Printer size={18} />
                  ) : (
                    <Download size={18} />
                  )}
                  {busy
                    ? 'Generowanie...'
                    : format === 'print'
                    ? 'Drukuj dokument'
                    : 'Pobierz dokument'}
                </button>
              </footer>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default MembersExport;

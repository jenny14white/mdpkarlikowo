import { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Printer,
  FileText,
  X,
  Check,
  Info,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
  ClipboardList,
  Settings2,
  Columns3,
  ListPlus,
} from 'lucide-react';
import { USER_ACCOUNT_TYPE_LABELS } from '../../types/user';
import {
  ATTENDANCE_EXPORT_COLUMNS,
  ATTENDANCE_STATUS_LABELS,
  DEFAULT_ATTENDANCE_EXPORT_OPTIONS,
  formatAttendanceDate,
  type AttendanceList,
  type AttendanceExportOptions,
  type AttendanceExportField,
  type AttendanceExportFormat,
  type AttendanceOrientation,
} from '../../types/attendance';
import './AttendanceExport.css';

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

const BASE = import.meta.env.BASE_URL;
const LOGO_PATH = `${BASE}images/logo-print.jpg`;
const FONT_REGULAR = `${BASE}fonts/Roboto-Regular.ttf`;

interface AttendanceExportProps {
  list: AttendanceList;
  compact?: boolean;
}

async function loadAsset(path: string, label: string): Promise<Blob> {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Nie udało się wczytać: ${label}.`);
  }

  const blob = await response.blob();

  if (blob.size === 0) {
    throw new Error(`Plik jest pusty: ${label}.`);
  }

  return blob;
}

async function loadFont(path: string): Promise<string> {
  const blob = await loadAsset(path, 'Roboto-Regular.ttf');
  const buffer = new Uint8Array(await blob.arrayBuffer());

  if (
    buffer.length < 12 ||
    buffer[0] !== 0 ||
    buffer[1] !== 1 ||
    buffer[2] !== 0 ||
    buffer[3] !== 0
  ) {
    throw new Error(
      'Nieprawidłowy plik Roboto-Regular.ttf. Sprawdź czcionkę w folderze public/fonts.'
    );
  }

  let binary = '';

  for (let index = 0; index < buffer.length; index += 8192) {
    binary += String.fromCharCode(...buffer.subarray(index, index + 8192));
  }

  return btoa(binary);
}

async function loadLogo(): Promise<{
  data: string;
  width: number;
  height: number;
}> {
  const blob = await loadAsset(LOGO_PATH, 'logo MDP Karlikowo');
  const url = URL.createObjectURL(blob);

  try {
    const image = new Image();

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();

      image.onerror = () =>
        reject(new Error('Nie udało się wczytać logo MDP Karlikowo.'));

      image.src = url;
    });

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error('Nieprawidłowy rozmiar logo.');
    }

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

    return {
      data: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function escapeCsv(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

  return `"${safe.replace(/"/g, '""')}"`;
}

export function AttendanceExport({
  list,
  compact = false,
}: AttendanceExportProps) {
  const dialogId = useId();
  const [success, setSuccess] = useState('');
  const [open, setOpen] = useState(false);

  const [options, setOptions] = useState<AttendanceExportOptions>({
    ...DEFAULT_ATTENDANCE_EXPORT_OPTIONS,
    fields: [...DEFAULT_ATTENDANCE_EXPORT_OPTIONS.fields],
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const running = useRef(false);

  const update = (values: Partial<AttendanceExportOptions>) => {
    setSuccess('');
    setError('');
    setOptions((previous) => ({
      ...previous,
      ...values,
    }));
  };

  const show = (format: AttendanceExportFormat) => {
    setError('');
    update({ format, title: `Lista obecności – ${list.name}`.slice(0, 60) });
    setOpen(true);
  };

  const close = () => {
    if (!running.current) {
      setOpen(false);
    }
  };

  const toggleField = (field: AttendanceExportField) => {
    setSuccess('');
    setError('');
    setOptions((previous) => ({
      ...previous,
      fields: previous.fields.includes(field)
        ? previous.fields.filter((value) => value !== field)
        : [...previous.fields, field],
    }));
  };

  const run = async () => {
    if (running.current || !options.fields.length) return;

    running.current = true;
    setBusy(true);
    setError('');
    setSuccess('');

    let printWindow: Window | null = null;

    try {
      if (options.format === 'print') {
        printWindow = window.open('', '_blank');

        if (!printWindow) {
          throw new Error('Przeglądarka zablokowała okno wydruku.');
        }

        printWindow.opener = null;

        printWindow.document.title = 'Przygotowywanie wydruku';

        printWindow.document.body.textContent =
          'Przygotowywanie listy obecności...';
      }

      const columns = ATTENDANCE_EXPORT_COLUMNS.filter((column) =>
        options.fields.includes(column.id)
      );

      const headers = ['Lp.', ...columns.map((column) => column.label)];

      const rows = list.entries.map((entry, index) => {
        const values: Record<AttendanceExportField, string> = {
          firstName: entry.firstName,
          lastName: entry.lastName,
          accountType: USER_ACCOUNT_TYPE_LABELS[entry.accountType],
          status: ATTENDANCE_STATUS_LABELS[entry.status],
          notes: entry.notes || '—',
        };

        return [
          String(index + 1),
          ...columns.map((column) => values[column.id]),
        ];
      });

      const filename = `lista-obecnosci-${list.date}-${list.id.slice(0, 8)}`;

      const now = new Date();

      const title = options.title.trim() || 'Lista obecności';

      const metadata: string[][] = [
        ['Nazwa listy', list.name],
        ['Data obecności', formatAttendanceDate(list.date)],
        ['Data eksportu', now.toLocaleString('pl-PL')],
      ];

      if (options.includeAuthor) {
        metadata.push(['Autor', list.createdByName]);
      }

      if (options.includeEvent) {
        metadata.push(['Wydarzenie', list.eventName || 'Brak wydarzenia']);
      }

      if (options.includeDescription && list.description) {
        metadata.push(['Opis', list.description]);
      }

      const summary = [
        `Obecni: ${list.statistics.present}`,
        `Nieobecni: ${list.statistics.absent}`,
        `Usprawiedliwieni: ${list.statistics.excused}`,
        `Razem: ${list.statistics.total}`,
      ];

      if (options.format === 'csv') {
        const { saveAs } = await import('file-saver');

        const data = [
          [title],
          ...metadata,
          [],
          headers,
          ...rows,
          ...(options.includeStatistics ? [[], summary] : []),
        ];

        const csv = data
          .map((row) => row.map(escapeCsv).join(';'))
          .join('\r\n');

        saveAs(
          new Blob(['\ufeff', csv], {
            type: 'text/csv;charset=utf-8',
          }),
          `${filename}.csv`
        );
      } else if (options.format === 'xlsx') {
        const { Workbook } = await import('exceljs');
        const { saveAs } = await import('file-saver');

        const workbook = new Workbook();

        const sheet = workbook.addWorksheet('Lista obecności');

        sheet.addRow([title]);

        sheet.mergeCells(1, 1, 1, Math.max(headers.length, 2));

        sheet.getCell('A1').font = {
          name: 'Calibri',
          size: 18,
          bold: true,
          color: { argb: 'FFB91C28' },
        };

        sheet.getRow(1).height = 30;

        metadata.forEach((row) => sheet.addRow(row));

        sheet.addRow([]);

        const header = sheet.addRow(headers);

        header.eachCell((cell) => {
          cell.font = {
            bold: true,
            color: { argb: 'FFFFFFFF' },
          };

          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFB91C28' },
          };

          cell.alignment = {
            vertical: 'middle',
            wrapText: true,
          };
        });

        rows.forEach((row, index) => {
          const item = sheet.addRow(row);

          item.eachCell((cell) => {
            cell.alignment = {
              vertical: 'top',
              wrapText: true,
            };

            if (index % 2 !== 0) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFF2F3F5' },
              };
            }
          });
        });

        sheet.columns.forEach((column, index) => {
          column.width = index === 0 ? 8 : 26;
        });

        const notesIndex = columns.findIndex((column) => column.id === 'notes');

        if (notesIndex >= 0) {
          sheet.getColumn(notesIndex + 2).width = 45;
        }

        sheet.views = [
          {
            state: 'frozen',
            ySplit: header.number,
          },
        ];

        if (options.includeStatistics) {
          sheet.addRow([]);

          sheet.addRow(['Podsumowanie']).font = {
            bold: true,
          };

          summary.forEach((value) => sheet.addRow([value]));
        }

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

        const [regular, logo] = await Promise.all([
          loadFont(FONT_REGULAR),
          loadLogo(),
        ]);

        const orientation =
          options.orientation === 'auto'
            ? columns.length >= 5
              ? 'landscape'
              : 'portrait'
            : options.orientation;

        const pdf = new jsPDF({
          orientation,
          unit: 'mm',
          format: 'a4',
          putOnlyUsedFonts: true,
          compress: true,
        });

        pdf.addFileToVFS('Roboto-Regular.ttf', regular);

        pdf.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');

        pdf.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');

        pdf.setFont('Roboto', 'normal');

        const width = pdf.internal.pageSize.getWidth();
        const height = pdf.internal.pageSize.getHeight();

        const margin = 14;

        const logoScale = Math.min(28 / logo.width, 23 / logo.height);

        const logoWidth = logo.width * logoScale;
        const logoHeight = logo.height * logoScale;

        const drawHeader = () => {
          pdf.addImage(logo.data, 'PNG', margin, 9, logoWidth, logoHeight);

          pdf.setTextColor(25, 32, 42);
          pdf.setFont('Roboto', 'bold');
          pdf.setFontSize(15);

          const titleLines = pdf
            .splitTextToSize(title.toLocaleUpperCase('pl-PL'), width - 110)
            .slice(0, 2);

          pdf.text(titleLines, width / 2, 16, {
            align: 'center',
          });

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(100, 100, 100);

          pdf.text('DATA WYDRUKU', width - margin, 12, {
            align: 'right',
          });

          pdf.text(now.toLocaleDateString('pl-PL'), width - margin, 17, {
            align: 'right',
          });

          pdf.text(now.toLocaleTimeString('pl-PL'), width - margin, 22, {
            align: 'right',
          });

          pdf.setDrawColor(185, 28, 40);
          pdf.setLineWidth(0.7);

          pdf.line(margin, 35, width - margin, 35);
        };

        let y = 42;

        drawHeader();

        pdf.setFont('Roboto', 'bold');
        pdf.setFontSize(13);
        pdf.setTextColor(25, 32, 42);

        const nameLines = pdf.splitTextToSize(list.name, width - margin * 2);

        pdf.text(nameLines, margin, y);

        y += nameLines.length * 5 + 4;

        pdf.setFont('Roboto', 'normal');
        pdf.setFontSize(9);

        const details = [`Data obecności: ${formatAttendanceDate(list.date)}`];

        if (options.includeAuthor) {
          details.push(`Autor: ${list.createdByName}`);
        }

        if (options.includeEvent) {
          details.push(`Wydarzenie: ${list.eventName || 'Brak wydarzenia'}`);
        }

        if (options.includeDescription && list.description) {
          details.push(`Opis: ${list.description}`);
        }

        details.forEach((value) => {
          const lines = pdf.splitTextToSize(value, width - margin * 2);

          lines.forEach((line: string) => {
            if (y > height - 22) {
              pdf.addPage();
              drawHeader();

              pdf.setFont('Roboto', 'normal');
              pdf.setFontSize(9);
              pdf.setTextColor(25, 32, 42);

              y = 43;
            }

            pdf.text(line, margin, y);

            y += 4.5;
          });

          y += 2;
        });

        if (y > height - 45) {
          pdf.addPage();
          drawHeader();
          y = 43;
        }

        const firstTablePage = pdf.getNumberOfPages();

        let tableEnd = y;

        autoTable(pdf, {
          startY: y + 3,

          margin: {
            top: 43,
            bottom: 20,
            left: margin,
            right: margin,
          },

          head: [headers],
          body: rows,
          theme: 'grid',
          showHead: 'everyPage',
          rowPageBreak: 'avoid',

          styles: {
            font: 'Roboto',
            fontStyle: 'normal',
            fontSize: 9,
            cellPadding: 3,
            overflow: 'linebreak',
            lineColor: [220, 223, 227],
            lineWidth: 0.15,
            textColor: [30, 35, 40],
          },

          headStyles: {
            font: 'Roboto',
            fontStyle: 'bold',
            fillColor: [185, 28, 40],
            textColor: [255, 255, 255],
          },

          alternateRowStyles: {
            fillColor: [245, 246, 248],
          },

          columnStyles: {
            0: {
              cellWidth: 10,
              halign: 'center',
            },
          },

          didDrawPage: (data) => {
            if (pdf.getNumberOfPages() > firstTablePage) {
              drawHeader();
            }

            tableEnd = data.cursor?.y ?? 43;
          },
        });

        y = tableEnd + 10;

        if (options.includeStatistics) {
          if (y + 22 > height - 20) {
            pdf.addPage();
            drawHeader();
            y = 43;
          }

          pdf.setFillColor(245, 246, 248);

          pdf.roundedRect(margin, y, width - margin * 2, 22, 2, 2, 'F');

          pdf.setFont('Roboto', 'bold');
          pdf.setFontSize(9);
          pdf.setTextColor(25, 32, 42);

          pdf.text('PODSUMOWANIE OBECNOŚCI', margin + 4, y + 7);

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(9);

          pdf.text(`${summary[0]}    |    ${summary[1]}`, margin + 4, y + 13);

          pdf.text(`${summary[2]}    |    ${summary[3]}`, margin + 4, y + 18);

          y += 32;
        }

        if (options.includeSignature) {
          if (y + 28 > height - 20) {
            pdf.addPage();
            drawHeader();
            y = 43;
          }

          pdf.setDrawColor(130, 130, 130);
          pdf.setLineWidth(0.2);

          pdf.line(width - margin - 65, y + 17, width - margin, y + 17);

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(90, 90, 90);

          pdf.text('Podpis osoby prowadzącej', width - margin - 32.5, y + 23, {
            align: 'center',
          });
        }

        const pageCount = pdf.getNumberOfPages();

        for (let page = 1; page <= pageCount; page++) {
          pdf.setPage(page);

          pdf.setDrawColor(210, 210, 210);
          pdf.setLineWidth(0.2);

          pdf.line(margin, height - 15, width - margin, height - 15);

          pdf.setFont('Roboto', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(110, 110, 110);

          pdf.text('System MDP Karlikowo', margin, height - 10);

          pdf.text(
            `Strona ${page} z ${pageCount}`,
            width - margin,
            height - 10,
            {
              align: 'right',
            }
          );
        }

        if (options.format === 'print' && printWindow) {
          if (printWindow.closed) {
            throw new Error('Okno wydruku zostało zamknięte.');
          }

          pdf.autoPrint();

          const url = pdf.output('bloburl');

          printWindow.location.replace(String(url));

          window.setTimeout(() => {
            URL.revokeObjectURL(String(url));
          }, 300000);
        } else {
          pdf.save(`${filename}.pdf`);
        }
      }

      setSuccess(
        options.format === 'print'
          ? 'Otwarto dokument do wydruku.'
          : 'Przygotowano plik do pobrania.'
      );
    } catch (reason) {
      printWindow?.close();

      setError(
        reason instanceof Error
          ? reason.message
          : 'Nie udało się wyeksportować listy.'
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="attendance-export">
      {!compact && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => show('print')}
        >
          <Printer size={16} />
          Drukuj
        </button>
      )}

      <button
        type="button"
        className={`btn btn-secondary ${compact ? 'btn-sm' : ''}`}
        title="Eksportuj listę"
        aria-label="Eksportuj listę"
        onClick={() => show('pdf')}
      >
        <Download size={16} />

        {!compact && 'Eksportuj'}
      </button>

      {open &&
        createPortal(
          <div
            className="attendance-export-overlay"
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <div
              className="attendance-export-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby={dialogId}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  close();
                }
              }}
            >
              <header className="attendance-export-header">
                <div className="attendance-export-header-icon">
                  <Download size={25} />
                </div>
                <div className="attendance-export-heading">
                  <h2 id={dialogId}>Eksport listy obecności</h2>
                  <p>Przygotuj dokument lub arkusz z listą obecności.</p>
                </div>
                <button
                  type="button"
                  className="attendance-export-close"
                  onClick={close}
                  disabled={busy}
                  aria-label="Zamknij eksport"
                  autoFocus
                >
                  <X size={21} />
                </button>
              </header>
              <div className="attendance-export-content">
                <fieldset
                  className="attendance-export-fieldset"
                  disabled={busy}
                >
                  <section className="attendance-export-section">
                    <h3>
                      <FileText size={18} /> Format dokumentu
                    </h3>
                    <div className="attendance-export-formats">
                      {FORMAT_OPTIONS.map((format) => {
                        const Icon = format.icon;
                        const selected = options.format === format.value;
                        return (
                          <button
                            type="button"
                            key={format.value}
                            className={`attendance-export-format${
                              selected ? ' is-selected' : ''
                            }`}
                            aria-pressed={selected}
                            onClick={() =>
                              update({
                                format: format.value as AttendanceExportFormat,
                              })
                            }
                          >
                            <span
                              className={`attendance-export-format-icon is-${format.tone}`}
                            >
                              <Icon size={24} />
                            </span>
                            <span className="attendance-export-format-text">
                              <strong>{format.label}</strong>
                              <span>{format.description}</span>
                              <small>{format.extension}</small>
                            </span>
                            <span className="attendance-export-format-check">
                              {selected && <Check size={14} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  <section className="attendance-export-section">
                    <h3>
                      <ClipboardList size={18} /> Ustawienia dokumentu
                    </h3>
                    <label className="attendance-export-field">
                      <span>Tytuł dokumentu</span>
                      <input
                        value={options.title}
                        maxLength={60}
                        onChange={(event) =>
                          update({ title: event.target.value })
                        }
                      />
                    </label>
                    {(options.format === 'pdf' ||
                      options.format === 'print') && (
                      <label className="attendance-export-field">
                        <span>Orientacja dokumentu</span>
                        <select
                          value={options.orientation}
                          onChange={(event) =>
                            update({
                              orientation: event.target
                                .value as AttendanceOrientation,
                            })
                          }
                        >
                          <option value="auto">Automatyczna</option>
                          <option value="portrait">Pionowa</option>
                          <option value="landscape">Pozioma</option>
                        </select>
                      </label>
                    )}
                  </section>
                  <section className="attendance-export-section">
                    <h3>
                      <Settings2 size={18} /> Zawartość dokumentu
                    </h3>
                    <div className="attendance-export-options-grid">
                      <div className="attendance-export-option-group">
                        <div className="attendance-export-section-header">
                          <strong>
                            <Columns3 size={16} /> Kolumny dokumentu
                          </strong>
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                update({
                                  fields: ATTENDANCE_EXPORT_COLUMNS.map(
                                    (column) => column.id
                                  ),
                                })
                              }
                            >
                              Zaznacz wszystkie
                            </button>
                            <button
                              type="button"
                              onClick={() => update({ fields: [] })}
                            >
                              Odznacz
                            </button>
                          </div>
                        </div>
                        {ATTENDANCE_EXPORT_COLUMNS.map((column) => (
                          <label
                            key={column.id}
                            className="attendance-export-option"
                          >
                            <input
                              type="checkbox"
                              checked={options.fields.includes(column.id)}
                              onChange={() => toggleField(column.id)}
                            />
                            <span>{column.label}</span>
                          </label>
                        ))}
                      </div>
                      <div className="attendance-export-option-group">
                        <div className="attendance-export-section-header">
                          <strong>
                            <ListPlus size={16} /> Dodatkowe informacje
                          </strong>
                        </div>
                        {(
                          [
                            ['includeAuthor', 'Autor listy'],
                            ['includeEvent', 'Wydarzenie'],
                            ['includeDescription', 'Opis'],
                            ['includeStatistics', 'Podsumowanie'],
                            ['includeSignature', 'Miejsce na podpis'],
                          ] as const
                        )
                          .filter(
                            ([key]) =>
                              key !== 'includeSignature' ||
                              options.format === 'pdf' ||
                              options.format === 'print'
                          )
                          .map(([key, label]) => (
                            <label
                              key={key}
                              className="attendance-export-option"
                            >
                              <input
                                type="checkbox"
                                checked={options[key]}
                                onChange={(event) =>
                                  update({ [key]: event.target.checked })
                                }
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                      </div>
                    </div>
                  </section>
                </fieldset>
                <div className="attendance-export-preview">
                  <div className="attendance-export-preview-icon">
                    <FileText size={22} />
                  </div>
                  <div>
                    <strong>{options.title.trim() || 'Lista obecności'}</strong>
                    <span>
                      {list.name} · {formatAttendanceDate(list.date)}
                    </span>
                    <span>
                      {list.entries.length} uczestników ·{' '}
                      {options.fields.length + 1} kolumn ·{' '}
                      {options.format === 'print'
                        ? 'Wydruk'
                        : options.format.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="attendance-export-information">
                  <Info size={18} />
                  <div>
                    <strong>Informacje o eksporcie</strong>
                    <p>
                      Eksport obejmuje całą zapisaną listę obecności. Dokument
                      może zawierać dane osobowe członków.
                    </p>
                  </div>
                </div>
                {error && (
                  <div
                    className="attendance-export-message is-danger"
                    role="alert"
                  >
                    <AlertCircle size={18} />
                    <span>{error}</span>
                  </div>
                )}
                {success && (
                  <div
                    className="attendance-export-message is-success"
                    role="status"
                  >
                    <Check size={18} />
                    <span>{success}</span>
                  </div>
                )}
              </div>
              <footer className="attendance-export-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={close}
                  disabled={busy}
                >
                  Zamknij
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || !options.fields.length}
                  onClick={() => void run()}
                >
                  {busy ? (
                    <Loader2 size={18} className="attendance-export-spin" />
                  ) : options.format === 'print' ? (
                    <Printer size={18} />
                  ) : (
                    <Download size={18} />
                  )}
                  {busy
                    ? 'Przygotowywanie...'
                    : options.format === 'print'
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

export default AttendanceExport;

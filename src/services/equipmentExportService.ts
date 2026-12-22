import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

import {
  formatEquipmentDate,
  getEquipmentDate,
  type EquipmentExportOptions,
} from '../types/equipment';
export type ExportCell = string | number;

export interface ExportData {
  warehouse?: boolean;
  title: string;
  fileTitle: string;
  subtitle: string;
  headers: string[];
  rows: ExportCell[][];
}

let pdfFontsPromise: Promise<{
  regular: string;
  bold: string;
}> | null = null;

export function createFileName(title: string, extension: string) {
  const name = title
    .trim()
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

  return `${name || 'wyposazenie'}-${getEquipmentDate()}.${extension}`;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);

  let binary = '';

  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }

  return btoa(binary);
}

async function loadFont(path: string) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Nie udało się wczytać czcionki: ${path}`);
  }

  const buffer = await response.arrayBuffer();

  if (buffer.byteLength < 1000) {
    throw new Error(`Plik czcionki jest nieprawidłowy: ${path}`);
  }

  const header = new Uint8Array(buffer, 0, 4);

  const valid =
    header[0] === 0 && header[1] === 1 && header[2] === 0 && header[3] === 0;

  if (!valid) {
    throw new Error(`Plik nie jest prawidłową czcionką TTF: ${path}`);
  }

  return arrayBufferToBase64(buffer);
}

async function loadPdfFonts() {
  if (!pdfFontsPromise) {
    pdfFontsPromise = Promise.all([
      loadFont(`${import.meta.env.BASE_URL}fonts/Roboto-Regular.ttf`),
      loadFont(`${import.meta.env.BASE_URL}fonts/Roboto-Bold.ttf`).catch(
        () => '',
      ),
    ])
      .then(([regular, bold]) => ({
        regular,
        bold: bold || regular,
      }))
      .catch((error) => {
        pdfFontsPromise = null;
        throw error;
      });
  }

  return pdfFontsPromise;
}

function escapeCsv(value: ExportCell) {
  let text = String(value ?? '');

  if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function exportCsv(data: ExportData) {
  const content = [data.headers, ...data.rows]
    .map((row) => row.map(escapeCsv).join(';'))
    .join('\r\n');

  const blob = new Blob(['\uFEFF', content], {
    type: 'text/csv;charset=utf-8;',
  });

  saveAs(blob, createFileName(data.fileTitle, 'csv'));
}

export async function exportExcel(
  data: ExportData,
  options: Pick<EquipmentExportOptions, 'includeSignature'>,
) {
  const workbook = new ExcelJS.Workbook();

  workbook.creator = 'MDP Karlikowo';
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet(
    data.warehouse ? 'Magazyn' : 'Wyposażenie',
    {
      views: [
        {
          state: 'frozen',
          ySplit: 5,
        },
      ],
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    },
  );

  const columnCount = Math.max(data.headers.length, 1);

  worksheet.mergeCells(1, 1, 1, columnCount);

  const titleCell = worksheet.getCell(1, 1);

  titleCell.value = data.title;

  titleCell.font = {
    name: 'Calibri',
    size: 19,
    bold: true,
    color: {
      argb: 'FFFFFFFF',
    },
  };

  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: {
      argb: 'FF991B1B',
    },
  };

  titleCell.alignment = {
    vertical: 'middle',
    horizontal: 'left',
    indent: 1,
  };

  worksheet.getRow(1).height = 36;

  worksheet.mergeCells(2, 1, 2, columnCount);

  worksheet.getCell(2, 1).value = data.subtitle;

  worksheet.getCell(2, 1).font = {
    size: 12,
    bold: true,
    color: {
      argb: 'FF374151',
    },
  };

  worksheet.getRow(2).height = 24;

  worksheet.mergeCells(3, 1, 3, columnCount);

  worksheet.getCell(3, 1).value =
    `MDP Karlikowo | Data sporządzenia: ${formatEquipmentDate(
      getEquipmentDate(),
    )}`;

  worksheet.getCell(3, 1).font = {
    size: 10,
    color: {
      argb: 'FF6B7280',
    },
  };

  worksheet.getRow(3).height = 22;

  const headerRow = worksheet.getRow(5);

  headerRow.values = data.headers;
  headerRow.height = 32;

  headerRow.eachCell((cell) => {
    cell.font = {
      bold: true,
      size: 11,
      color: {
        argb: 'FFFFFFFF',
      },
    };

    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: 'FF1F2937',
      },
    };

    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    };

    cell.border = {
      bottom: {
        style: 'thin',
        color: {
          argb: 'FF374151',
        },
      },
    };
  });

  data.rows.forEach((values, index) => {
    const row = worksheet.addRow(values);

    row.height = 24;

    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = {
        name: 'Calibri',
        size: 11,
        color: {
          argb: 'FF111827',
        },
      };

      cell.alignment = {
        vertical: 'middle',
        wrapText: true,
      };

      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {
          argb: index % 2 === 0 ? 'FFFFFFFF' : 'FFF3F4F6',
        },
      };

      cell.border = {
        bottom: {
          style: 'hair',
          color: {
            argb: 'FFD1D5DB',
          },
        },
      };

      if (typeof cell.value === 'number' && cell.value < 0) {
        cell.font = {
          bold: true,
          color: {
            argb: 'FFDC2626',
          },
        };
      }
    });
  });

  data.headers.forEach((header, index) => {
    let width = header.length + 4;

    data.rows.forEach((row) => {
      width = Math.max(width, String(row[index] ?? '').length + 2);
    });

    worksheet.getColumn(index + 1).width = Math.min(45, Math.max(12, width));
  });

  if (data.warehouse) {
    const logo = await loadLogo();
    const image = workbook.addImage({ base64: logo.data, extension: 'png' });
    // ExcelJS accepts native drawing offsets in EMUs (9,525 per pixel).
    // Two-cell anchors keep the image visible in readers that reject editAs on one-cell drawings.
    const point = (px: number) =>
      ({
        nativeCol: 0,
        nativeRow: 0,
        nativeColOff: px * 9525,
        nativeRowOff: px * 9525,
      }) as ExcelJS.Anchor;
    worksheet.addImage(image, {
      tl: point(6),
      br: point(58),
      editAs: 'oneCell',
    });
    titleCell.alignment = {
      horizontal: 'left',
      vertical: 'middle',
      indent: 4,
      wrapText: true,
    };
    titleCell.font = { ...titleCell.font, size: 15 };
    worksheet.getRow(1).height = data.title.length > 32 ? 68 : 48;
    const name = worksheet.getColumn(
      data.headers.indexOf('Nazwa wyposażenia') + 1,
    );
    name.width = Math.max(42, name.width ?? 0);
    worksheet.getCell(2, 1).alignment = { vertical: 'middle', wrapText: true };
    worksheet.getRow(2).height = 18 + 16 * Math.ceil(data.subtitle.length / 50);
    worksheet.pageSetup.printTitlesRow = '1:5';
    data.rows.forEach((row, i) => {
      worksheet.getRow(i + 6).height = Math.max(
        24,
        ...row.map(
          (v, j) =>
            18 *
            Math.ceil(
              String(v).length /
                Math.max(8, (worksheet.getColumn(j + 1).width ?? 12) - 5),
            ),
        ),
      );
    });
  }
  if (data.rows.length > 0) {
    worksheet.autoFilter = {
      from: {
        row: 5,
        column: 1,
      },
      to: {
        row: 5 + data.rows.length,
        column: columnCount,
      },
    };
  }

  if (options.includeSignature) {
    worksheet.addRow([]);
    worksheet.addRow([]);

    const by = worksheet.addRow([
      'Sporządził: ................................',
    ]);
    if (data.warehouse)
      worksheet.mergeCells(by.number, 1, by.number, columnCount);

    worksheet.addRow([]);

    const sign = worksheet.addRow(['Podpis: ................................']);
    if (data.warehouse)
      worksheet.mergeCells(sign.number, 1, sign.number, columnCount);
  }

  const buffer = await workbook.xlsx.writeBuffer();

  const blob = new Blob([new Uint8Array(buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  saveAs(blob, createFileName(data.fileTitle, 'xlsx'));
}

export const LOGO_PATH = `${import.meta.env.BASE_URL}images/logo-print.jpg`;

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

export async function createPdf(
  data: ExportData,
  options: Pick<EquipmentExportOptions, 'includeSignature'>,
) {
  const [fonts, logo] = await Promise.all([loadPdfFonts(), loadLogo()]);

  const landscape = data.headers.length > 6;

  const doc = new jsPDF({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: data.headers.length > 13 ? 'a3' : 'a4',
    compress: true,
  });

  doc.addFileToVFS('Roboto-Regular.ttf', fonts.regular);

  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');

  doc.addFileToVFS('Roboto-Bold.ttf', fonts.bold);

  doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');

  doc.setProperties({
    title: data.title,
    subject: data.subtitle,
    author: 'MDP Karlikowo',
    creator: 'System MDP Karlikowo',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 12;

  const contentWidth = pageWidth - margin * 2;

  const now = new Date();
  const scale = Math.min(28 / logo.width, 23 / logo.height);
  const drawHeader = () => {
    doc.addImage(
      logo.data,
      'PNG',
      margin,
      9,
      logo.width * scale,
      logo.height * scale,
    );
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(data.warehouse ? 13 : 15);
    doc.setTextColor(25, 32, 42);
    const lines = doc
      .splitTextToSize(data.title.toLocaleUpperCase('pl-PL'), pageWidth - 110)
      .slice(0, data.warehouse ? 3 : 2);
    doc.text(lines, pageWidth / 2, 16, { align: 'center' });
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text('DATA WYDRUKU', pageWidth - margin, 12, { align: 'right' });
    doc.text(now.toLocaleDateString('pl-PL'), pageWidth - margin, 17, {
      align: 'right',
    });
    doc.text(now.toLocaleTimeString('pl-PL'), pageWidth - margin, 22, {
      align: 'right',
    });
    doc.setDrawColor(185, 28, 40);
    doc.setLineWidth(0.7);
    doc.line(margin, 35, pageWidth - margin, 35);
  };
  let position = 43;

  doc.setFont('Roboto', 'normal');

  doc.setFontSize(10);

  doc.setTextColor(75, 85, 99);

  const subtitleLines = doc.splitTextToSize(data.subtitle, contentWidth);

  doc.text(subtitleLines, margin, position);

  position += subtitleLines.length * 5 + 2;

  doc.setFontSize(9);

  doc.text(
    `Data sporządzenia: ${formatEquipmentDate(getEquipmentDate())}`,
    margin,
    position,
  );

  position += 8;

  autoTable(doc, {
    startY: position,
    head: [data.headers],
    body: data.rows,
    theme: 'grid',
    margin: {
      top: 43,
      right: margin,
      bottom: 20,
      left: margin,
    },
    styles: {
      font: 'Roboto',
      fontStyle: 'normal',
      fontSize: data.headers.length > 10 ? 7 : 9,
      cellPadding: 2.5,
      overflow: 'linebreak',
      valign: 'middle',
      textColor: [31, 41, 55],
      lineColor: [209, 213, 219],
      lineWidth: 0.1,
    },
    headStyles: {
      font: 'Roboto',
      fontStyle: 'bold',
      fillColor: [185, 28, 40],
      textColor: [255, 255, 255],
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [243, 244, 246],
    },
    rowPageBreak: 'avoid',
    showHead: 'everyPage',
    didParseCell: (cellData) => {
      if (
        cellData.section === 'body' &&
        typeof cellData.cell.raw === 'number' &&
        cellData.cell.raw < 0
      ) {
        cellData.cell.styles.textColor = [185, 28, 28];

        cellData.cell.styles.fontStyle = 'bold';
      }
    },
  });

  const tableDocument = doc as jsPDF & {
    lastAutoTable?: {
      finalY: number;
    };
  };

  position = (tableDocument.lastAutoTable?.finalY || position) + 10;

  const ensureSpace = (requiredHeight: number) => {
    if (position + requiredHeight > pageHeight - 22) {
      doc.addPage();
      position = 43;
    }
  };

  if (options.includeSignature) {
    ensureSpace(40);

    position += 15;

    const signatureWidth = Math.min(65, contentWidth / 2 - 10);

    const rightX = pageWidth - margin - signatureWidth;

    doc.setDrawColor(107, 114, 128);

    doc.setLineWidth(0.2);

    doc.line(margin, position, margin + signatureWidth, position);

    doc.line(rightX, position, rightX + signatureWidth, position);

    doc.setFontSize(9);

    doc.setTextColor(75, 85, 99);

    doc.text(
      'Podpis osoby sporządzającej',
      margin + signatureWidth / 2,
      position + 5,
      {
        align: 'center',
      },
    );

    doc.text(
      'Podpis osoby odbierającej',
      rightX + signatureWidth / 2,
      position + 5,
      {
        align: 'center',
      },
    );
  }

  const pageCount = doc.getNumberOfPages();

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    drawHeader();

    doc.setDrawColor(209, 213, 219);

    doc.setLineWidth(0.2);

    doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);

    doc.setFont('Roboto', 'normal');

    doc.setFontSize(8);

    doc.setTextColor(107, 114, 128);

    doc.text(
      data.warehouse
        ? 'MDP Karlikowo — Magazyn wyposażenia'
        : 'MDP Karlikowo — Ewidencja wyposażenia',
      margin,
      pageHeight - 9,
    );

    doc.text(
      `Strona ${page} z ${pageCount}`,
      pageWidth - margin,
      pageHeight - 9,
      {
        align: 'right',
      },
    );
  }

  return doc;
}

export async function printDocument(
  data: ExportData,
  options: Pick<EquipmentExportOptions, 'includeSignature'>,
) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('Przeglądarka zablokowała okno wydruku.');
  printWindow.opener = null;
  printWindow.document.body.textContent = 'Przygotowywanie wydruku...';
  try {
    const pdf = await createPdf(data, options);
    if (printWindow.closed) throw new Error('Okno wydruku zostało zamknięte.');
    pdf.autoPrint();
    const url = String(pdf.output('bloburl'));
    printWindow.location.replace(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 300000);
  } catch (error) {
    printWindow.close();
    throw error;
  }
}

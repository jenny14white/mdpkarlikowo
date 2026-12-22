import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import {
  formatSurveyDate,
  formatSurveyPercent,
  SURVEY_QUESTION_LABELS,
  type SurveyRecord,
  type SurveyResponse,
  type SurveyResultsData,
  type SurveyExportOptions,
  type SurveyQuestionResult,
} from '../types/survey';
import { auth } from '../lib/firebase';

export interface SurveyExportData {
  survey: SurveyRecord;
  results: SurveyResultsData;
  responses?: SurveyResponse[];
}

const ORGANIZATION = 'MDP Karlikowo';
const RED = '#C73535';

function safeFileName(value: string): string {
  return (
    value
      .normalize('NFC')
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
      .trim()
      .slice(0, 100) || 'ankieta'
  );
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = name;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10000);
}

function validateData(data: SurveyExportData) {
  if (
    data.results.surveyId !== data.survey.id ||
    data.results.surveyVersion !== data.survey.version ||
    data.results.privacy !== data.survey.settings.privacy
  ) {
    throw new Error('Wyniki nie odpowiadają wybranej ankiecie.');
  }

  if (
    data.responses?.some(
      (response) =>
        response.surveyId !== data.survey.id ||
        response.surveyVersion !== data.survey.version ||
        response.privacy !== data.survey.settings.privacy
    )
  ) {
    throw new Error('Nieprawidłowe odpowiedzi ankiety.');
  }
}

function getStatisticsRows(data: SurveyExportData) {
  const s = data.results.statistics;

  return [
    ['Uprawnieni odbiorcy', String(s.recipientCount)],
    ['Unikalni uczestnicy', String(s.participantCount)],
    ['Przesłane formularze', String(s.responseCount)],
    ['Oczekujący uczestnicy', String(s.pendingCount)],
    ['Frekwencja', formatSurveyPercent(s.participationPercent)],
    ['Średnia liczba wypełnień', s.averageSubmissions.toLocaleString('pl-PL')],
  ];
}

function formatAnswer(
  survey: SurveyRecord,
  response: SurveyResponse,
  questionId: string
): string {
  const question = survey.questions.find((item) => item.id === questionId);

  const value = response.answers.find(
    (answer) => answer.questionId === questionId
  )?.value;

  if (!question || value === null || value === undefined) {
    return '—';
  }

  if (Array.isArray(value)) {
    return value
      .map(
        (id) => question.options.find((option) => option.id === id)?.label ?? id
      )
      .join(', ');
  }

  if (question.type === 'single') {
    return (
      question.options.find((option) => option.id === value)?.label ??
      String(value)
    );
  }

  return String(value);
}

function getIndividualRows(data: SurveyExportData) {
  if (data.survey.settings.privacy === 'anonymous') {
    return [];
  }

  return (data.responses ?? [])
    .filter((response) => response.privacy === 'named')
    .map((response) => [
      response.respondentName,
      formatSurveyDate(response.submittedAt),
      ...data.survey.questions.map((question) =>
        formatAnswer(data.survey, response, question.id)
      ),
    ]);
}

async function registerPdfFonts(doc: jsPDF) {
  const fonts = [
    {
      url: '/fonts/Roboto-Regular.ttf',
      name: 'Roboto-Regular.ttf',
      style: 'normal',
    },
    {
      url: '/fonts/Roboto-Bold.ttf',
      name: 'Roboto-Bold.ttf',
      style: 'bold',
    },
  ];

  for (const font of fonts) {
    const response = await fetch(font.url);

    if (!response.ok) {
      throw new Error('Brak czcionek wymaganych do eksportu PDF.');
    }

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    let binary = '';

    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }

    doc.addFileToVFS(font.name, btoa(binary));

    doc.addFont(font.name, 'Roboto', font.style);
  }

  doc.setFont('Roboto', 'normal');
}

function ensurePdfSpace(doc: jsPDF, y: number, height: number): number {
  if (y + height > doc.internal.pageSize.getHeight() - 18) {
    doc.addPage();
    return 18;
  }

  return y;
}

function drawPdfChart(
  doc: jsPDF,
  question: SurveyQuestionResult,
  startY: number
): number {
  let y = startY;

  for (const option of question.options) {
    y = ensurePdfSpace(doc, y, 22);

    doc.setFontSize(9);
    doc.setTextColor(45, 45, 45);

    const label = doc.splitTextToSize(option.label, 145);

    y = ensurePdfSpace(doc, y, label.length * 4 + 14);

    doc.text(label, 15, y);

    y += label.length * 4;

    doc.setFillColor(232, 234, 237);
    doc.roundedRect(15, y, 150, 5, 1, 1, 'F');

    const width = 150 * (Math.min(100, Math.max(0, option.percent)) / 100);

    if (width > 0) {
      doc.setFillColor(199, 53, 53);
      doc.rect(15, y, width, 5, 'F');
    }

    doc.text(formatSurveyPercent(option.percent), 195, y + 4, {
      align: 'right',
    });

    y += 12;
  }

  return y;
}

export async function exportSurveyPdf(
  data: SurveyExportData,
  options: SurveyExportOptions
): Promise<void> {
  validateData(data);

  const { survey, results } = data;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  await registerPdfFonts(doc);

  doc.setProperties({
    title: survey.title,
    author: ORGANIZATION,
    subject: 'Raport wyników ankiety',
    creator: 'System MDP Karlikowo',
  });

  doc.setFillColor(30, 32, 38);
  doc.rect(0, 0, 210, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(16);
  doc.text(ORGANIZATION, 15, 12);

  doc.setFont('Roboto', 'normal');
  doc.setFontSize(10);
  doc.text('Raport wyników ankiety', 15, 20);

  doc.setTextColor(30, 30, 30);
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(17);

  const title = doc.splitTextToSize(survey.title, 180);

  doc.text(title, 15, 39);

  let y = 39 + title.length * 7;

  doc.setFont('Roboto', 'normal');
  doc.setFontSize(10);

  const metadata = [
    `Tryb: ${
      survey.settings.privacy === 'anonymous' ? 'Anonimowa' : 'Imienna'
    }`,
    `Wypełnianie: ${
      survey.settings.submissionMode === 'single'
        ? 'Jednokrotne'
        : 'Wielokrotne'
    }`,
    `Rozpoczęcie: ${formatSurveyDate(survey.startsAt)}`,
    `Zakończenie: ${formatSurveyDate(survey.endsAt)}`,
    `Wygenerowano: ${formatSurveyDate(results.generatedAt)}`,
  ];

  for (const line of metadata) {
    y = ensurePdfSpace(doc, y, 8);
    doc.text(line, 15, y);
    y += 6;
  }

  if (survey.description) {
    const description = doc.splitTextToSize(survey.description, 180);

    for (const line of description) {
      y = ensurePdfSpace(doc, y, 7);
      doc.text(line, 15, y);
      y += 5;
    }
  }

  if (options.includeStatistics) {
    autoTable(doc, {
      startY: y + 4,
      head: [['Statystyka', 'Wartość']],
      body: getStatisticsRows(data),
      theme: 'grid',
      styles: {
        font: 'Roboto',
        fontSize: 10,
        cellPadding: 3,
      },
      headStyles: {
        fillColor: [35, 38, 45],
        textColor: 255,
      },
      margin: { left: 15, right: 15 },
      didDrawPage: (table) => {
        y = table.cursor?.y ?? y;
      },
    });

    y += 10;
  }

  for (const [index, question] of results.questions.entries()) {
    y = ensurePdfSpace(doc, y, 35);

    doc.setFont('Roboto', 'bold');
    doc.setFontSize(12);

    const questionTitle = doc.splitTextToSize(
      `${index + 1}. ${question.title}`,
      180
    );

    for (const line of questionTitle) {
      y = ensurePdfSpace(doc, y, 8);
      doc.text(line, 15, y);
      y += 6;
    }

    doc.setFont('Roboto', 'normal');
    doc.setFontSize(9);

    doc.text(
      `Odpowiedzi: ${question.answeredCount} | Pominięto: ${question.skippedCount}`,
      15,
      y
    );

    y += 7;

    if (question.options.length) {
      autoTable(doc, {
        startY: y,
        head: [['Odpowiedź', 'Liczba', 'Procent']],
        body: question.options.map((option) => [
          option.label,
          String(option.count),
          formatSurveyPercent(option.percent),
        ]),
        theme: 'grid',
        styles: {
          font: 'Roboto',
          fontSize: 9,
          cellPadding: 3,
        },
        headStyles: {
          fillColor: [35, 38, 45],
        },
        margin: { left: 15, right: 15 },
        didDrawPage: (table) => {
          y = table.cursor?.y ?? y;
        },
      });

      y += 8;

      if (options.includeCharts) {
        y = drawPdfChart(doc, question, y);
      }
    }

    if (question.average !== null) {
      y = ensurePdfSpace(doc, y, 8);

      doc.text(
        `Średnia ocena: ${question.average.toLocaleString('pl-PL')}`,
        15,
        y
      );

      y += 7;
    }

    if (options.includeTextAnswers && question.textAnswers.length) {
      autoTable(doc, {
        startY: y,
        head: [['Odpowiedzi tekstowe']],
        body: question.textAnswers.map((answer) => [answer]),
        styles: {
          font: 'Roboto',
          fontSize: 9,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [35, 38, 45],
        },
        margin: { left: 15, right: 15 },
        didDrawPage: (table) => {
          y = table.cursor?.y ?? y;
        },
      });

      y += 8;
    }

    y += 8;
  }

  if (
    options.includeIndividualResponses &&
    survey.settings.privacy === 'named'
  ) {
    for (const response of data.responses ?? []) {
      if (response.privacy !== 'named') continue;

      y = ensurePdfSpace(doc, y, 35);

      doc.setFont('Roboto', 'bold');
      doc.setFontSize(12);

      const nameLines = doc.splitTextToSize(response.respondentName, 180);

      for (const line of nameLines) {
        y = ensurePdfSpace(doc, y, 8);
        doc.text(line, 15, y);
        y += 6;
      }

      doc.setFont('Roboto', 'normal');
      doc.setFontSize(9);

      doc.text(formatSurveyDate(response.submittedAt), 15, y);

      autoTable(doc, {
        startY: y + 5,
        head: [['Pytanie', 'Odpowiedź']],
        body: survey.questions.map((question) => [
          question.title,
          formatAnswer(survey, response, question.id),
        ]),
        styles: {
          font: 'Roboto',
          fontSize: 9,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [35, 38, 45],
        },
        margin: { left: 15, right: 15 },
        didDrawPage: (table) => {
          y = table.cursor?.y ?? y;
        },
      });

      y += 10;
    }
  }

  const pages = doc.getNumberOfPages();

  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(130, 130, 130);

    doc.text(ORGANIZATION, 15, 288);

    doc.text(`${page} / ${pages}`, 195, 288, { align: 'right' });
  }

  doc.save(`Wyniki_${safeFileName(survey.title)}.pdf`);
}

function styleWorksheet(sheet: ExcelJS.Worksheet) {
  sheet.views = [
    {
      state: 'frozen',
      ySplit: 1,
    },
  ];

  sheet.getRow(1).font = {
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };

  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF23262D' },
  };

  sheet.getRow(1).height = 25;

  sheet.eachRow((row, index) => {
    row.alignment = {
      vertical: 'middle',
      wrapText: true,
    };

    if (index > 1 && index % 2 === 0) {
      row.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF2F3F5' },
        };
      });
    }
  });

  sheet.columns.forEach((column) => {
    column.width = 28;
  });
}

export async function exportSurveyExcel(
  data: SurveyExportData,
  options: SurveyExportOptions
): Promise<void> {
  validateData(data);

  const { survey, results } = data;

  const workbook = new ExcelJS.Workbook();

  workbook.creator = ORGANIZATION;
  workbook.created = new Date();

  const info = workbook.addWorksheet('Informacje');

  info.addRow(['Informacja', 'Wartość']);
  info.addRow(['Jednostka', ORGANIZATION]);
  info.addRow(['Ankieta', survey.title]);
  info.addRow(['Opis', survey.description]);
  info.addRow([
    'Prywatność',
    survey.settings.privacy === 'anonymous' ? 'Anonimowa' : 'Imienna',
  ]);
  info.addRow(['Rozpoczęcie', formatSurveyDate(survey.startsAt)]);
  info.addRow(['Zakończenie', formatSurveyDate(survey.endsAt)]);
  info.addRow(['Wygenerowano', formatSurveyDate(results.generatedAt)]);

  styleWorksheet(info);
  info.getColumn(2).width = 65;

  if (options.includeStatistics) {
    const stats = workbook.addWorksheet('Statystyki');

    stats.addRow(['Statystyka', 'Wartość']);

    const s = results.statistics;

    stats.addRows([
      ['Uprawnieni odbiorcy', s.recipientCount],
      ['Unikalni uczestnicy', s.participantCount],
      ['Przesłane formularze', s.responseCount],
      ['Oczekujący uczestnicy', s.pendingCount],
      ['Frekwencja', s.participationPercent / 100],
      ['Średnia liczba wypełnień', s.averageSubmissions],
    ]);

    styleWorksheet(stats);

    stats.getColumn(1).width = 35;
    stats.getCell('B6').numFmt = '0.0%';
  }

  const questions = workbook.addWorksheet('Wyniki pytań');

  questions.addRow([
    'Pytanie',
    'Rodzaj',
    'Odpowiedź',
    'Liczba',
    'Procent',
    'Odpowiedziano',
    'Pominięto',
    'Średnia',
  ]);

  for (const question of results.questions) {
    if (!question.options.length) {
      questions.addRow([
        question.title,
        SURVEY_QUESTION_LABELS[question.type],
        '',
        null,
        null,
        question.answeredCount,
        question.skippedCount,
        question.average,
      ]);
    }

    for (const option of question.options) {
      questions.addRow([
        question.title,
        SURVEY_QUESTION_LABELS[question.type],
        option.label,
        option.count,
        option.percent / 100,
        question.answeredCount,
        question.skippedCount,
        question.average,
      ]);
    }
  }

  styleWorksheet(questions);

  questions.getColumn(1).width = 50;
  questions.getColumn(3).width = 35;
  questions.getColumn(5).numFmt = '0.0%';

  questions.autoFilter = {
    from: 'A1',
    to: 'H1',
  };

  if (options.includeCharts && questions.rowCount > 1) {
    questions.addConditionalFormatting({
      ref: `E2:E${questions.rowCount}`,
      rules: [
        {
          type: 'dataBar',
          cfvo: [
            { type: 'num', value: 0 },
            { type: 'num', value: 1 },
          ],
          color: {
            argb: 'FF' + RED.slice(1),
          },
          showValue: true,
        },
      ],
    });
  }

  if (options.includeTextAnswers) {
    const text = workbook.addWorksheet('Odpowiedzi tekstowe');

    text.addRow(['Pytanie', 'Odpowiedź']);

    for (const question of results.questions) {
      for (const answer of question.textAnswers) {
        text.addRow([question.title, answer]);
      }
    }

    styleWorksheet(text);
    text.getColumn(1).width = 50;
    text.getColumn(2).width = 80;
  }

  if (
    options.includeIndividualResponses &&
    survey.settings.privacy === 'named'
  ) {
    const individual = workbook.addWorksheet('Odpowiedzi indywidualne');

    individual.addRow([
      'Imię i nazwisko',
      'Data przesłania',
      ...survey.questions.map((question) => question.title),
    ]);

    individual.addRows(getIndividualRows(data));

    styleWorksheet(individual);

    individual.columns.forEach((column) => {
      column.width = 35;
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();

  downloadBlob(
    new Blob([new Uint8Array(buffer)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `Wyniki_${safeFileName(survey.title)}.xlsx`
  );
}

async function authorizeExport(
  data: SurveyExportData,
  options: SurveyExportOptions
): Promise<SurveyExportData> {
  const user = auth?.currentUser;
  const endpoint = import.meta.env.VITE_YOUTH_API_URL;

  if (!user || !user.emailVerified || !endpoint) {
    throw new Error('Brak aktywnej sesji lub konfiguracji.');
  }

  const token = await user.getIdToken();

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      module: 'surveys',
      action: 'authorizeExport',
      surveyId: data.survey.id,
      surveyVersion: data.survey.version,
      options,
    }),
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  });

  const body = await response.json().catch(() => null);

  if (
    auth?.currentUser?.uid !== user.uid ||
    !response.ok ||
    body?.ok !== true ||
    body?.data?.authorized !== true
  ) {
    throw new Error('Brak uprawnień do eksportu wyników.');
  }

  return data;
}

export async function exportSurvey(
  data: SurveyExportData,
  options: SurveyExportOptions
): Promise<void> {
  validateData(data);

  const safeOptions: SurveyExportOptions = {
    ...options,
    includeIndividualResponses:
      data.survey.settings.privacy === 'named' &&
      options.includeIndividualResponses,
  };

  const authorized = await authorizeExport(data, safeOptions);

  if (safeOptions.format === 'pdf') {
    await exportSurveyPdf(authorized, safeOptions);
    return;
  }

  if (safeOptions.format === 'xlsx') {
    await exportSurveyExcel(authorized, safeOptions);
    return;
  }

  throw new Error('Nieobsługiwany format eksportu.');
}

export const surveyExportService = {
  exportSurvey,
};

export default surveyExportService;

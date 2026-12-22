import type { Timestamp } from 'firebase/firestore';
import {
  defaultAnnouncementAudience,
  normalizeAnnouncementAudience,
  isAnnouncementId,
  type AnnouncementAudience,
  type AnnouncementViewer,
  matchesAnnouncementAudience,
} from './announcement';

export const SURVEYS_COLLECTION = 'youthSurveys';
export const SURVEY_RESPONSES_COLLECTION = 'responses';
export const SURVEY_PARTICIPATION_COLLECTION = 'participation';

export const SURVEY_LIMITS = {
  title: 180,
  description: 5000,
  questions: 50,
  questionTitle: 500,
  questionDescription: 1000,
  options: 30,
  optionLabel: 300,
  shortAnswer: 500,
  longAnswer: 5000,
  maxSubmissions: 100,
  pageSize: 30,
} as const;

export const SURVEY_PERMISSIONS = {
  view: 'youth.surveys.view',
  respond: 'youth.surveys.respond',
  create: 'youth.surveys.create',
  edit: 'youth.surveys.edit',
  publish: 'youth.surveys.publish',
  close: 'youth.surveys.close',
  archive: 'youth.surveys.archive',
  delete: 'youth.surveys.delete',
  results: 'youth.surveys.results',
  resultsDetails: 'youth.surveys.resultsDetails',
  export: 'youth.surveys.export',
  exportPdf: 'youth.surveys.exportPdf',
  exportExcel: 'youth.surveys.exportExcel',
} as const;

export const SURVEY_QUESTION_LABELS = {
  single: 'Jednokrotny wybór',
  multiple: 'Wielokrotny wybór',
  short: 'Krótka odpowiedź',
  long: 'Długa odpowiedź',
  date: 'Data',
  scale: 'Skala ocen',
} as const;

export const SURVEY_STATUS_LABELS = {
  draft: 'Szkic',
  scheduled: 'Zaplanowana',
  active: 'Aktywna',
  closed: 'Zamknięta',
  archived: 'Archiwalna',
} as const;

export const SURVEY_PRIVACY_LABELS = {
  named: 'Imienna',
  anonymous: 'Anonimowa',
} as const;

export const SURVEY_SUBMISSION_LABELS = {
  single: 'Jednokrotne wypełnienie',
  multiple: 'Wielokrotne wypełnienie',
} as const;

export type SurveyQuestionType = keyof typeof SURVEY_QUESTION_LABELS;

export type SurveyPrivacy = keyof typeof SURVEY_PRIVACY_LABELS;

export type SurveySubmissionMode = keyof typeof SURVEY_SUBMISSION_LABELS;

export type SurveyStatus = 'draft' | 'published' | 'closed' | 'archived';

export type SurveyDisplayStatus = keyof typeof SURVEY_STATUS_LABELS;

export type SurveyChartType = 'bar' | 'pie' | 'table';

export interface SurveyOption {
  id: string;
  label: string;
}

export interface SurveyQuestion {
  id: string;
  type: SurveyQuestionType;
  title: string;
  description: string;
  required: boolean;
  options: SurveyOption[];
  scaleMin: number;
  scaleMax: number;
  scaleMinLabel: string;
  scaleMaxLabel: string;
}

export interface SurveySettings {
  privacy: SurveyPrivacy;
  submissionMode: SurveySubmissionMode;
  maxSubmissions: number | null;
  allowEditResponse: boolean;
  showResultsToParticipants: boolean;
  pinned: boolean;
  confirmationMessage: string;
}

export interface SurveyRecord {
  id: string;
  title: string;
  description: string;
  questions: SurveyQuestion[];
  settings: SurveySettings;
  audience: AnnouncementAudience;
  status: SurveyStatus;
  version: number;
  startsAt: Timestamp;
  endsAt: Timestamp | null;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: Timestamp | null;
  publishedAt: Timestamp | null;
  closedAt: Timestamp | null;
  closedBy: string | null;
  archivedAt: Timestamp | null;
  archivedBy: string | null;
}

export interface SurveyInput {
  title: string;
  description: string;
  questions: SurveyQuestion[];
  settings: SurveySettings;
  audience: AnnouncementAudience;
  startsAt: number;
  endsAt: number | null;
}

export type SurveyAnswerValue = string | string[] | number | null;

export interface SurveyAnswer {
  questionId: string;
  value: SurveyAnswerValue;
}

interface SurveyResponseBase {
  id: string;
  surveyId: string;
  surveyVersion: number;
  answers: SurveyAnswer[];
}

export interface NamedSurveyResponse extends SurveyResponseBase {
  privacy: 'named';
  respondentId: string;
  respondentName: string;
  submittedAt: Timestamp;
  updatedAt: Timestamp | null;
}

export interface AnonymousSurveyResponse extends SurveyResponseBase {
  privacy: 'anonymous';
}

export type SurveyResponse = NamedSurveyResponse | AnonymousSurveyResponse;

export interface SurveySubmissionInput {
  surveyId: string;
  surveyVersion: number;
  answers: SurveyAnswer[];
}

export interface SurveySubmissionReceipt {
  accepted: boolean;
  submissionCount: number;
  remainingSubmissions: number | null;
}

export interface SurveyParticipation {
  surveyId: string;
  submissionCount: number;
  remainingSubmissions: number | null;
  canSubmit: boolean;
}

export interface SurveyStatistics {
  recipientCount: number;
  participantCount: number;
  responseCount: number;
  pendingCount: number;
  participationPercent: number;
  averageSubmissions: number;
}

export interface SurveyOptionResult {
  optionId: string;
  label: string;
  count: number;
  percent: number;
}

export interface SurveyQuestionResult {
  questionId: string;
  title: string;
  type: SurveyQuestionType;
  answeredCount: number;
  skippedCount: number;
  options: SurveyOptionResult[];
  textAnswers: string[];
  average: number | null;
}

export interface SurveyResultsData {
  surveyId: string;
  surveyVersion: number;
  title: string;
  privacy: SurveyPrivacy;
  statistics: SurveyStatistics;
  questions: SurveyQuestionResult[];
  generatedAt: number;
}

export interface SurveyRespondentSummary {
  userId: string;
  displayName: string;
  submissionCount: number;
  lastSubmittedAt: number | null;
}

export interface SurveyExportOptions {
  format: 'pdf' | 'xlsx';
  includeCharts: boolean;
  includeStatistics: boolean;
  includeTextAnswers: boolean;
  includeIndividualResponses: boolean;
}

export function createSurveyOption(label = ''): SurveyOption {
  return {
    id: crypto.randomUUID(),
    label,
  };
}

export function createSurveyQuestion(
  type: SurveyQuestionType = 'single'
): SurveyQuestion {
  return {
    id: crypto.randomUUID(),
    type,
    title: '',
    description: '',
    required: true,
    options:
      type === 'single' || type === 'multiple'
        ? [createSurveyOption('Opcja 1'), createSurveyOption('Opcja 2')]
        : [],
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: '',
    scaleMaxLabel: '',
  };
}

export function defaultSurveySettings(): SurveySettings {
  return {
    privacy: 'named',
    submissionMode: 'single',
    maxSubmissions: 1,
    allowEditResponse: false,
    showResultsToParticipants: false,
    pinned: false,
    confirmationMessage: 'Dziękujemy za wypełnienie formularza.',
  };
}

export function createSurveyInput(): SurveyInput {
  return {
    title: '',
    description: '',
    questions: [createSurveyQuestion()],
    settings: defaultSurveySettings(),
    audience: defaultAnnouncementAudience(),
    startsAt: Date.now(),
    endsAt: null,
  };
}

export function isSurveyQuestionType(
  value: unknown
): value is SurveyQuestionType {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(SURVEY_QUESTION_LABELS, value)
  );
}

export function normalizeSurveySettings(value: SurveySettings): SurveySettings {
  if (
    !['named', 'anonymous'].includes(value.privacy) ||
    !['single', 'multiple'].includes(value.submissionMode)
  ) {
    throw new Error('Nieprawidłowe ustawienia ankiety.');
  }

  if (
    typeof value.allowEditResponse !== 'boolean' ||
    typeof value.showResultsToParticipants !== 'boolean' ||
    typeof value.pinned !== 'boolean'
  ) {
    throw new Error('Nieprawidłowe ustawienia formularza.');
  }

  let maxSubmissions = value.maxSubmissions;

  if (value.submissionMode === 'single') {
    maxSubmissions = 1;
  } else if (
    maxSubmissions !== null &&
    (!Number.isSafeInteger(maxSubmissions) ||
      maxSubmissions < 2 ||
      maxSubmissions > SURVEY_LIMITS.maxSubmissions)
  ) {
    throw new Error('Limit musi wynosić od 2 do 100 wypełnień.');
  }

  const confirmationMessage = value.confirmationMessage.trim();

  if (confirmationMessage.length > 1000) {
    throw new Error('Komunikat potwierdzenia jest za długi.');
  }

  return {
    privacy: value.privacy,
    submissionMode: value.submissionMode,
    maxSubmissions,
    allowEditResponse: value.privacy === 'named' && value.allowEditResponse,
    showResultsToParticipants: value.showResultsToParticipants,
    pinned: value.pinned,
    confirmationMessage,
  };
}

export function normalizeSurveyQuestion(
  question: SurveyQuestion
): SurveyQuestion {
  if (
    !isAnnouncementId(question.id) ||
    !isSurveyQuestionType(question.type) ||
    typeof question.required !== 'boolean'
  ) {
    throw new Error('Nieprawidłowe pytanie.');
  }

  const title = question.title.trim();
  const description = question.description.trim();

  if (!title || title.length > SURVEY_LIMITS.questionTitle) {
    throw new Error('Podaj prawidłową treść pytania.');
  }

  if (description.length > SURVEY_LIMITS.questionDescription) {
    throw new Error('Opis pytania jest za długi.');
  }

  let options: SurveyOption[] = [];

  if (question.type === 'single' || question.type === 'multiple') {
    if (
      !Array.isArray(question.options) ||
      question.options.length < 2 ||
      question.options.length > SURVEY_LIMITS.options
    ) {
      throw new Error('Pytanie wyboru musi zawierać od 2 do 30 opcji.');
    }

    options = question.options.map((option) => {
      const label = option.label.trim();

      if (
        !isAnnouncementId(option.id) ||
        !label ||
        label.length > SURVEY_LIMITS.optionLabel
      ) {
        throw new Error('Nieprawidłowa opcja odpowiedzi.');
      }

      return {
        id: option.id,
        label,
      };
    });

    if (new Set(options.map((option) => option.id)).size !== options.length) {
      throw new Error('Powielone identyfikatory odpowiedzi.');
    }

    if (
      new Set(options.map((option) => option.label.toLocaleLowerCase('pl-PL')))
        .size !== options.length
    ) {
      throw new Error('Opcje odpowiedzi nie mogą się powtarzać.');
    }
  }

  const scaleMin = question.type === 'scale' ? question.scaleMin : 1;

  const scaleMax = question.type === 'scale' ? question.scaleMax : 5;

  if (
    !Number.isSafeInteger(scaleMin) ||
    !Number.isSafeInteger(scaleMax) ||
    scaleMin < 0 ||
    scaleMax > 10 ||
    scaleMin >= scaleMax
  ) {
    throw new Error('Nieprawidłowy zakres skali ocen.');
  }

  const scaleMinLabel = question.scaleMinLabel.trim();
  const scaleMaxLabel = question.scaleMaxLabel.trim();

  if (scaleMinLabel.length > 100 || scaleMaxLabel.length > 100) {
    throw new Error('Etykiety skali są za długie.');
  }

  return {
    id: question.id,
    type: question.type,
    title,
    description,
    required: question.required,
    options,
    scaleMin,
    scaleMax,
    scaleMinLabel,
    scaleMaxLabel,
  };
}

export function normalizeSurveyInput(value: SurveyInput): SurveyInput {
  const title = value.title.trim();
  const description = value.description.trim();

  if (title.length < 2 || title.length > SURVEY_LIMITS.title) {
    throw new Error('Podaj tytuł ankiety.');
  }

  if (description.length > SURVEY_LIMITS.description) {
    throw new Error('Opis ankiety jest za długi.');
  }

  if (
    !Array.isArray(value.questions) ||
    !value.questions.length ||
    value.questions.length > SURVEY_LIMITS.questions
  ) {
    throw new Error('Ankieta musi zawierać od 1 do 50 pytań.');
  }

  const questions = value.questions.map(normalizeSurveyQuestion);

  if (
    new Set(questions.map((question) => question.id)).size !== questions.length
  ) {
    throw new Error('Powielone identyfikatory pytań.');
  }

  if (!Number.isSafeInteger(value.startsAt) || value.startsAt <= 0) {
    throw new Error('Podaj datę rozpoczęcia ankiety.');
  }

  if (
    value.endsAt !== null &&
    (!Number.isSafeInteger(value.endsAt) || value.endsAt <= value.startsAt)
  ) {
    throw new Error('Zakończenie musi być późniejsze od rozpoczęcia.');
  }

  return {
    title,
    description,
    questions,
    settings: normalizeSurveySettings(value.settings),
    audience: normalizeAnnouncementAudience(value.audience),
    startsAt: value.startsAt,
    endsAt: value.endsAt,
  };
}

export function getSurveyStatus(
  survey: SurveyRecord,
  now = Date.now()
): SurveyDisplayStatus {
  if (survey.status === 'archived') return 'archived';

  if (survey.status === 'draft') return 'draft';

  if (survey.status === 'closed') return 'closed';

  if (survey.startsAt.toMillis() > now) {
    return 'scheduled';
  }

  if (survey.endsAt && survey.endsAt.toMillis() <= now) {
    return 'closed';
  }

  return 'active';
}

export function canViewSurvey(
  survey: SurveyRecord,
  viewer: AnnouncementViewer,
  now = Date.now()
): boolean {
  const status = getSurveyStatus(survey, now);

  return (
    (status === 'active' || status === 'closed') &&
    matchesAnnouncementAudience(survey.audience, viewer)
  );
}

export function getRemainingSurveySubmissions(
  settings: SurveySettings,
  submitted: number
): number | null {
  const limit =
    settings.submissionMode === 'single' ? 1 : settings.maxSubmissions;

  if (limit === null) return null;

  return Math.max(0, limit - Math.max(0, submitted));
}

export function canSubmitSurvey(
  survey: SurveyRecord,
  viewer: AnnouncementViewer,
  submitted: number,
  now = Date.now()
): boolean {
  if (
    getSurveyStatus(survey, now) !== 'active' ||
    !matchesAnnouncementAudience(survey.audience, viewer)
  ) {
    return false;
  }

  const remaining = getRemainingSurveySubmissions(survey.settings, submitted);

  return remaining === null || remaining > 0;
}

export function isEmptySurveyAnswer(value: SurveyAnswerValue): boolean {
  return (
    value === null ||
    (typeof value === 'string' && !value.trim()) ||
    (Array.isArray(value) && value.length === 0)
  );
}

export function normalizeSurveyAnswer(
  question: SurveyQuestion,
  value: SurveyAnswerValue
): SurveyAnswerValue {
  if (isEmptySurveyAnswer(value)) {
    if (question.required) {
      throw new Error(`Pytanie „${question.title}” jest obowiązkowe.`);
    }

    return null;
  }

  switch (question.type) {
    case 'single': {
      if (
        typeof value !== 'string' ||
        !question.options.some((option) => option.id === value)
      ) {
        throw new Error('Wybierz jedną prawidłową odpowiedź.');
      }

      return value;
    }

    case 'multiple': {
      if (
        !Array.isArray(value) ||
        !value.every(
          (id) =>
            typeof id === 'string' &&
            question.options.some((option) => option.id === id)
        )
      ) {
        throw new Error('Nieprawidłowe odpowiedzi.');
      }

      return [...new Set(value)];
    }

    case 'short':
    case 'long': {
      const limit =
        question.type === 'short'
          ? SURVEY_LIMITS.shortAnswer
          : SURVEY_LIMITS.longAnswer;

      if (typeof value !== 'string' || value.trim().length > limit) {
        throw new Error(`Odpowiedź może zawierać maksymalnie ${limit} znaków.`);
      }

      return value.trim();
    }

    case 'date': {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error('Podaj prawidłową datę.');
      }

      const date = new Date(`${value}T00:00:00Z`);

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      ) {
        throw new Error('Podaj prawidłową datę.');
      }

      return value;
    }

    case 'scale': {
      if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value < question.scaleMin ||
        value > question.scaleMax
      ) {
        throw new Error('Wybierz ocenę z dostępnej skali.');
      }

      return value;
    }

    default:
      throw new Error('Nieobsługiwany rodzaj pytania.');
  }
}

export function normalizeSurveyAnswers(
  questions: SurveyQuestion[],
  answers: SurveyAnswer[]
): SurveyAnswer[] {
  if (!Array.isArray(answers)) {
    throw new Error('Nieprawidłowe odpowiedzi formularza.');
  }

  const answerMap = new Map<string, SurveyAnswerValue>();

  for (const answer of answers) {
    if (
      !questions.some((question) => question.id === answer.questionId) ||
      answerMap.has(answer.questionId)
    ) {
      throw new Error('Nieprawidłowy zestaw odpowiedzi.');
    }

    answerMap.set(answer.questionId, answer.value);
  }

  return questions.map((question) => ({
    questionId: question.id,
    value: normalizeSurveyAnswer(question, answerMap.get(question.id) ?? null),
  }));
}

export function surveyPercent(value: number, total: number): number {
  if (
    !Number.isFinite(value) ||
    !Number.isFinite(total) ||
    total <= 0 ||
    value < 0
  ) {
    return 0;
  }

  return Math.round((value / total) * 1000) / 10;
}

export function formatSurveyPercent(value: number): string {
  return (
    new Intl.NumberFormat('pl-PL', {
      maximumFractionDigits: 1,
    }).format(value) + '%'
  );
}

export function getSurveyStatistics(
  recipients: number,
  participants: number,
  responses: number
): SurveyStatistics {
  const recipientCount = Math.max(0, Math.floor(recipients));

  const participantCount = Math.max(0, Math.floor(participants));

  const responseCount = Math.max(0, Math.floor(responses));

  return {
    recipientCount,
    participantCount,
    responseCount,
    pendingCount: Math.max(0, recipientCount - participantCount),
    participationPercent: surveyPercent(participantCount, recipientCount),
    averageSubmissions: participantCount
      ? Math.round((responseCount / participantCount) * 10) / 10
      : 0,
  };
}

export function getSurveyQuestionResult(
  question: SurveyQuestion,
  responses: SurveyResponse[]
): SurveyQuestionResult {
  const answers = responses
    .map(
      (response) =>
        response.answers.find((answer) => answer.questionId === question.id)
          ?.value ?? null
    )
    .filter((value) => !isEmptySurveyAnswer(value));

  const answeredCount = answers.length;

  let options: SurveyOptionResult[] = [];
  let textAnswers: string[] = [];
  let average: number | null = null;

  if (question.type === 'single' || question.type === 'multiple') {
    options = question.options.map((option) => {
      const count = answers.filter((answer) =>
        Array.isArray(answer)
          ? answer.includes(option.id)
          : answer === option.id
      ).length;

      return {
        optionId: option.id,
        label: option.label,
        count,
        percent: surveyPercent(count, answeredCount),
      };
    });
  } else if (question.type === 'scale') {
    const numbers = answers.filter(
      (answer): answer is number => typeof answer === 'number'
    );

    options = Array.from(
      {
        length: question.scaleMax - question.scaleMin + 1,
      },
      (_, index) => {
        const value = question.scaleMin + index;

        const count = numbers.filter((answer) => answer === value).length;

        return {
          optionId: String(value),
          label: String(value),
          count,
          percent: surveyPercent(count, answeredCount),
        };
      }
    );

    average = numbers.length
      ? Math.round(
          (numbers.reduce((sum, value) => sum + value, 0) / numbers.length) *
            100
        ) / 100
      : null;
  } else {
    textAnswers = answers.filter(
      (answer): answer is string => typeof answer === 'string'
    );
  }

  return {
    questionId: question.id,
    title: question.title,
    type: question.type,
    answeredCount,
    skippedCount: responses.length - answeredCount,
    options,
    textAnswers,
    average,
  };
}

export function getSurveyChartTypes(
  question: SurveyQuestion
): SurveyChartType[] {
  if (question.type === 'single') {
    return ['bar', 'pie', 'table'];
  }

  if (question.type === 'multiple' || question.type === 'scale') {
    return ['bar', 'table'];
  }

  return ['table'];
}

export function sortSurveys(surveys: SurveyRecord[]): SurveyRecord[] {
  return [...surveys].sort((a, b) => {
    if (a.settings.pinned !== b.settings.pinned) {
      return a.settings.pinned ? -1 : 1;
    }

    return (
      b.startsAt.toMillis() - a.startsAt.toMillis() ||
      b.createdAt.toMillis() - a.createdAt.toMillis() ||
      a.id.localeCompare(b.id)
    );
  });
}

export function formatSurveyDate(value: Timestamp | number | null): string {
  if (value === null) return '—';

  const date = new Date(typeof value === 'number' ? value : value.toMillis());

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

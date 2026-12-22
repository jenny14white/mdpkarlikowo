import { Timestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import { isAnnouncementId } from '../types/announcement';
import {
  normalizeSurveyInput,
  normalizeSurveyAnswers,
  sortSurveys,
  type SurveyRecord,
  type SurveyInput,
  type SurveyAnswer,
  type SurveyResponse,
  type SurveyParticipation,
  type SurveySubmissionReceipt,
  type SurveyResultsData,
  type SurveyRespondentSummary,
} from '../types/survey';

export type SurveyRecordWithPreview = SurveyRecord & {
  previewOnly?: boolean;
};

export type SurveyParticipationWithPreview = SurveyParticipation & {
  applicable?: boolean;
  previewOnly?: boolean;
};

export function isSurveyPreview(survey: SurveyRecord): boolean {
  return (survey as SurveyRecordWithPreview).previewOnly === true;
}

export type SurveyFilter =
  | 'all'
  | 'active'
  | 'upcoming'
  | 'closed'
  | 'draft'
  | 'archived';

export interface SurveyListOptions {
  filter?: SurveyFilter;
  cursor?: string | null;
  manage?: boolean;
}

export interface SurveyPage {
  items: SurveyRecordWithPreview[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface SurveyResponsePage {
  items: SurveyResponse[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface SurveyRespondentPage {
  items: SurveyRespondentSummary[];
  nextCursor: string | null;
  hasMore: boolean;
}

type DateFields =
  | 'startsAt'
  | 'endsAt'
  | 'createdAt'
  | 'updatedAt'
  | 'publishedAt'
  | 'closedAt'
  | 'archivedAt';

type SurveyDto = Omit<SurveyRecordWithPreview, DateFields> & {
  startsAt: number;
  endsAt: number | null;
  createdAt: number;
  updatedAt: number | null;
  publishedAt: number | null;
  closedAt: number | null;
  archivedAt: number | null;
};

interface PageDto<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

type ResponseDto = {
  id: string;
  surveyId: string;
  surveyVersion: number;
  answers: SurveyAnswer[];
  privacy: 'named' | 'anonymous';
  respondentId?: string;
  respondentName?: string;
  submittedAt?: number;
  updatedAt?: number | null;
};

export class SurveysServiceError extends Error {
  readonly code: string;
  readonly operation?: string;

  constructor(code: string, message: string, operation?: string) {
    super(message);
    this.name = 'SurveysServiceError';
    this.code = code;
    this.operation = operation;
  }
}

function requireId(value: unknown): string {
  if (!isAnnouncementId(value)) {
    throw new SurveysServiceError(
      'invalid-id',
      'Nieprawidłowy identyfikator ankiety.'
    );
  }

  return value;
}

function validateCursor(cursor: string | null): string | null {
  if (cursor === null) return null;

  if (typeof cursor !== 'string' || !cursor.length || cursor.length > 4096) {
    throw new Error('Nieprawidłowa paginacja.');
  }

  return cursor;
}

function getEndpoint(): string {
  const raw =
    import.meta.env.VITE_YOUTH_API_URL?.trim() ||
    'https://jrcfqbewgzioizexadqv.supabase.co/functions/v1/youth';

  if (!raw) {
    throw new SurveysServiceError(
      'not-configured',
      'Moduł ankiet nie został skonfigurowany.'
    );
  }

  const url = new URL(raw);

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('Nieprawidłowy adres modułu MDP.');
  }

  return url.toString();
}

function assertSession(uid: string) {
  if (auth?.currentUser?.uid !== uid || !auth.currentUser.emailVerified) {
    throw new SurveysServiceError(
      'unauthenticated',
      'Sesja użytkownika została zmieniona.'
    );
  }
}

async function request<T>(
  action: string,
  values: Record<string, unknown> = {},
  signal?: AbortSignal
): Promise<T> {
  const user = auth?.currentUser;

  if (!user || !user.emailVerified) {
    throw new SurveysServiceError(
      'unauthenticated',
      'Zaloguj się na zweryfikowane konto.'
    );
  }

  const endpoint = getEndpoint();
  const token = await user.getIdToken();

  assertSession(user.uid);

  if (signal?.aborted) {
    throw new DOMException('Operacja anulowana.', 'AbortError');
  }

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...values,
        module: 'surveys',
        action,
      }),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal,
    });
  } catch (error) {
    if (
      signal?.aborted ||
      (error instanceof Error && error.name === 'AbortError')
    ) {
      throw error;
    }

    throw new SurveysServiceError(
      'unavailable',
      'Brak połączenia z modułem ankiet.'
    );
  }

  const body = await response.json().catch(() => null);

  assertSession(user.uid);

  if (signal?.aborted) {
    throw new DOMException('Operacja anulowana.', 'AbortError');
  }

  if (!response.ok || !body || body.ok !== true || !('data' in body)) {
    const messages: Record<number, string> = {
      400: 'Nieprawidłowe dane ankiety.',
      401: 'Sesja wygasła.',
      403: 'Brak uprawnień do tej operacji.',
      404: 'Nie znaleziono ankiety.',
      409: 'Ankieta została zmieniona lub osiągnięto limit odpowiedzi.',
      429: 'Przekroczono limit operacji.',
    };

    console.warn('Ankiety: operacja odrzucona', {
      action,
      status: response.status,
      code: typeof body?.error?.code === 'string' ? body.error.code : 'unknown',
    });

    throw new SurveysServiceError(
      typeof body?.error?.code === 'string'
        ? body.error.code
        : `http-${response.status}`,
      typeof body?.error?.message === 'string'
        ? body.error.message
        : messages[response.status] ?? 'Nie udało się wykonać operacji.',
      action
    );
  }

  return body.data as T;
}

function timestamp(value: number): Timestamp {
  if (!Number.isSafeInteger(value) || value <= 0 || value > 253402300799999) {
    throw new Error('Nieprawidłowa data ankiety.');
  }

  return Timestamp.fromMillis(value);
}

function nullableTimestamp(value: number | null): Timestamp | null {
  return value === null ? null : timestamp(value);
}

function parseSurvey(value: SurveyDto): SurveyRecordWithPreview {
  if (
    !value ||
    !isAnnouncementId(value.id) ||
    !isAnnouncementId(value.createdBy) ||
    typeof value.createdByName !== 'string' ||
    !Number.isSafeInteger(value.version) ||
    value.version < 1 ||
    (value.previewOnly !== undefined &&
      typeof value.previewOnly !== 'boolean') ||
    !['draft', 'published', 'closed', 'archived'].includes(value.status)
  ) {
    throw new Error('Nieprawidłowe dane ankiety.');
  }

  const normalized = normalizeSurveyInput({
    title: value.title,
    description: value.description,
    questions: value.questions,
    settings: value.settings,
    audience: value.audience,
    startsAt: value.startsAt,
    endsAt: value.endsAt,
  });

  return {
    id: value.id,
    previewOnly: value.previewOnly === true,
    title: normalized.title,
    description: normalized.description,
    questions: normalized.questions,
    settings: normalized.settings,
    audience: normalized.audience,
    status: value.status,
    version: value.version,
    startsAt: timestamp(value.startsAt),
    endsAt: nullableTimestamp(value.endsAt),
    createdBy: value.createdBy,
    createdByName: value.createdByName,
    createdAt: timestamp(value.createdAt),
    updatedBy: value.updatedBy ?? null,
    updatedByName: value.updatedByName ?? null,
    updatedAt: nullableTimestamp(value.updatedAt),
    publishedAt: nullableTimestamp(value.publishedAt),
    closedAt: nullableTimestamp(value.closedAt),
    closedBy: value.closedBy ?? null,
    archivedAt: nullableTimestamp(value.archivedAt),
    archivedBy: value.archivedBy ?? null,
  };
}

function parseSurveyResponse(
  value: ResponseDto,
  survey: SurveyRecord
): SurveyResponse {
  if (
    !value ||
    !isAnnouncementId(value.id) ||
    value.surveyId !== survey.id ||
    value.surveyVersion !== survey.version ||
    value.privacy !== survey.settings.privacy
  ) {
    throw new Error('Nieprawidłowa odpowiedź ankiety.');
  }

  const base = {
    id: value.id,
    surveyId: value.surveyId,
    surveyVersion: value.surveyVersion,
    answers: normalizeSurveyAnswers(survey.questions, value.answers),
  };

  if (value.privacy === 'anonymous') {
    return {
      ...base,
      privacy: 'anonymous',
    };
  }

  if (
    !isAnnouncementId(value.respondentId) ||
    typeof value.respondentName !== 'string' ||
    typeof value.submittedAt !== 'number'
  ) {
    throw new Error('Nieprawidłowe dane respondenta.');
  }

  return {
    ...base,
    privacy: 'named',
    respondentId: value.respondentId,
    respondentName: value.respondentName,
    submittedAt: timestamp(value.submittedAt),
    updatedAt: nullableTimestamp(value.updatedAt ?? null),
  };
}

function parsePage<T, R>(
  value: PageDto<T>,
  parser: (item: T) => R
): PageDto<R> {
  if (
    !value ||
    !Array.isArray(value.items) ||
    typeof value.hasMore !== 'boolean'
  ) {
    throw new Error('Nieprawidłowa lista danych.');
  }

  const nextCursor = validateCursor(value.nextCursor);

  if (value.hasMore && nextCursor === null) {
    throw new Error('Nieprawidłowa paginacja serwera.');
  }

  return {
    items: value.items.map(parser),
    nextCursor,
    hasMore: value.hasMore,
  };
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function getSurveysErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Nie udało się wykonać operacji.';
}

export async function listSurveys(
  options: SurveyListOptions = {},
  signal?: AbortSignal
): Promise<SurveyPage> {
  const filter = options.filter ?? 'all';

  if (
    !['all', 'active', 'upcoming', 'closed', 'draft', 'archived'].includes(
      filter
    )
  ) {
    throw new Error('Nieprawidłowy filtr ankiet.');
  }

  const result = await request<PageDto<SurveyDto>>(
    'list',
    {
      filter,
      cursor: validateCursor(options.cursor ?? null),
      manage: options.manage === true,
    },
    signal
  );

  const page = parsePage(result, parseSurvey);

  return {
    ...page,
    items: sortSurveys(page.items) as SurveyRecordWithPreview[],
  };
}

export async function getSurvey(
  id: string,
  signal?: AbortSignal
): Promise<SurveyRecord> {
  return parseSurvey(
    await request<SurveyDto>('get', { id: requireId(id) }, signal)
  );
}

export async function createSurvey(input: SurveyInput): Promise<SurveyRecord> {
  return parseSurvey(
    await request<SurveyDto>('create', {
      input: normalizeSurveyInput(input),
    })
  );
}

export async function updateSurvey(
  id: string,
  input: SurveyInput,
  version: number
): Promise<SurveyRecord> {
  if (!Number.isSafeInteger(version) || version < 1) {
    throw new Error('Nieprawidłowa wersja ankiety.');
  }

  return parseSurvey(
    await request<SurveyDto>('update', {
      id: requireId(id),
      version,
      input: normalizeSurveyInput(input),
    })
  );
}

export async function publishSurvey(id: string): Promise<SurveyRecord> {
  return parseSurvey(
    await request<SurveyDto>('publish', {
      id: requireId(id),
    })
  );
}

export async function closeSurvey(id: string): Promise<SurveyRecord> {
  return parseSurvey(
    await request<SurveyDto>('close', {
      id: requireId(id),
    })
  );
}

export async function archiveSurvey(id: string): Promise<SurveyRecord> {
  return parseSurvey(
    await request<SurveyDto>('archive', {
      id: requireId(id),
    })
  );
}

export async function deleteSurvey(id: string): Promise<void> {
  await request<unknown>('delete', {
    id: requireId(id),
  });
}

export async function setSurveyPinned(
  id: string,
  pinned: boolean
): Promise<SurveyRecord> {
  if (typeof pinned !== 'boolean') {
    throw new Error('Nieprawidłowy status przypięcia.');
  }

  return parseSurvey(
    await request<SurveyDto>('setPinned', {
      id: requireId(id),
      pinned,
    })
  );
}

export async function getSurveyParticipation(
  id: string,
  signal?: AbortSignal
): Promise<SurveyParticipationWithPreview> {
  const surveyId = requireId(id);

  const result = await request<SurveyParticipationWithPreview>(
    'participation',
    { id: surveyId },
    signal
  );

  if (
    !result ||
    result.surveyId !== surveyId ||
    !isCount(result.submissionCount) ||
    (result.remainingSubmissions !== null &&
      !isCount(result.remainingSubmissions)) ||
    typeof result.canSubmit !== 'boolean' ||
    (result.applicable !== undefined &&
      typeof result.applicable !== 'boolean') ||
    (result.previewOnly !== undefined &&
      typeof result.previewOnly !== 'boolean') ||
    (result.previewOnly === true && result.canSubmit)
  ) {
    throw new Error('Nieprawidłowy status uczestnictwa.');
  }

  return {
    surveyId,
    submissionCount: result.submissionCount,
    remainingSubmissions: result.remainingSubmissions,
    applicable: result.applicable ?? true,
    previewOnly: result.previewOnly === true,
    canSubmit: result.canSubmit,
  };
}

export async function submitSurvey(
  survey: SurveyRecord,
  answers: SurveyAnswer[],
  submissionId: string = crypto.randomUUID()
): Promise<SurveySubmissionReceipt> {
  if (isSurveyPreview(survey)) {
    throw new SurveysServiceError(
      'preview-only',
      'To jest podgląd ankiety. Nie można wysłać odpowiedzi.'
    );
  }

  const result = await request<SurveySubmissionReceipt>('submit', {
    surveyId: requireId(survey.id),
    surveyVersion: survey.version,
    submissionId: requireId(submissionId),
    answers: normalizeSurveyAnswers(survey.questions, answers),
  });

  if (
    !result ||
    result.accepted !== true ||
    !isCount(result.submissionCount) ||
    (result.remainingSubmissions !== null &&
      !isCount(result.remainingSubmissions))
  ) {
    throw new Error('Nieprawidłowe potwierdzenie formularza.');
  }

  return {
    accepted: true,
    submissionCount: result.submissionCount,
    remainingSubmissions: result.remainingSubmissions,
  };
}

export async function updateSurveyResponse(
  survey: SurveyRecord,
  responseId: string,
  answers: SurveyAnswer[]
): Promise<SurveyResponse> {
  if (
    isSurveyPreview(survey) ||
    survey.settings.privacy !== 'named' ||
    !survey.settings.allowEditResponse
  ) {
    throw new Error('Edycja odpowiedzi jest niedostępna.');
  }

  const result = await request<ResponseDto>('updateResponse', {
    surveyId: requireId(survey.id),
    surveyVersion: survey.version,
    responseId: requireId(responseId),
    answers: normalizeSurveyAnswers(survey.questions, answers),
  });

  return parseSurveyResponse(result, survey);
}

export async function getOwnSurveyResponses(
  survey: SurveyRecord,
  cursor: string | null = null,
  signal?: AbortSignal
): Promise<SurveyResponsePage> {
  if (survey.settings.privacy === 'anonymous') {
    throw new Error('Historia anonimowych odpowiedzi jest niedostępna.');
  }

  const result = await request<PageDto<ResponseDto>>(
    'ownResponses',
    {
      surveyId: requireId(survey.id),
      cursor: validateCursor(cursor),
    },
    signal
  );

  return parsePage(result, (item) => parseSurveyResponse(item, survey));
}

export async function getSurveyResults(
  survey: SurveyRecord,
  signal?: AbortSignal
): Promise<SurveyResultsData> {
  const result = await request<SurveyResultsData>(
    'results',
    { surveyId: requireId(survey.id) },
    signal
  );

  if (
    !result ||
    result.surveyId !== survey.id ||
    result.surveyVersion !== survey.version ||
    result.privacy !== survey.settings.privacy ||
    !result.statistics ||
    !Array.isArray(result.questions)
  ) {
    throw new Error('Nieprawidłowe wyniki ankiety.');
  }

  const stats = result.statistics;

  if (
    ![
      stats.recipientCount,
      stats.participantCount,
      stats.responseCount,
      stats.pendingCount,
    ].every(isCount) ||
    !Number.isFinite(stats.participationPercent) ||
    stats.participationPercent < 0 ||
    stats.participationPercent > 100 ||
    !Number.isFinite(stats.averageSubmissions) ||
    stats.averageSubmissions < 0
  ) {
    throw new Error('Nieprawidłowe statystyki ankiety.');
  }

  return {
    surveyId: result.surveyId,
    surveyVersion: result.surveyVersion,
    title: survey.title,
    privacy: result.privacy,
    statistics: {
      recipientCount: stats.recipientCount,
      participantCount: stats.participantCount,
      responseCount: stats.responseCount,
      pendingCount: stats.pendingCount,
      participationPercent: stats.participationPercent,
      averageSubmissions: stats.averageSubmissions,
    },
    questions: result.questions.map((question) => ({
      questionId: question.questionId,
      title: question.title,
      type: question.type,
      answeredCount: question.answeredCount,
      skippedCount: question.skippedCount,
      options: question.options.map((option) => ({
        optionId: option.optionId,
        label: option.label,
        count: option.count,
        percent: option.percent,
      })),
      textAnswers: [...question.textAnswers],
      average: question.average,
    })),
    generatedAt: result.generatedAt,
  };
}

export async function getSurveyResponses(
  survey: SurveyRecord,
  cursor: string | null = null,
  signal?: AbortSignal
): Promise<SurveyResponsePage> {
  if (survey.settings.privacy === 'anonymous') {
    throw new Error(
      'Dostęp do pojedynczych odpowiedzi anonimowych jest niedostępny.'
    );
  }

  const result = await request<PageDto<ResponseDto>>(
    'responses',
    {
      surveyId: requireId(survey.id),
      cursor: validateCursor(cursor),
    },
    signal
  );

  return parsePage(result, (item) => parseSurveyResponse(item, survey));
}

export async function getSurveyRespondents(
  survey: SurveyRecord,
  cursor: string | null = null,
  signal?: AbortSignal
): Promise<SurveyRespondentPage> {
  if (survey.settings.privacy === 'anonymous') {
    throw new Error('Dane respondentów anonimowej ankiety są niedostępne.');
  }

  const result = await request<PageDto<SurveyRespondentSummary>>(
    'respondents',
    {
      surveyId: requireId(survey.id),
      cursor: validateCursor(cursor),
    },
    signal
  );

  return parsePage(result, (item) => {
    if (
      !isAnnouncementId(item.userId) ||
      typeof item.displayName !== 'string' ||
      !isCount(item.submissionCount)
    ) {
      throw new Error('Nieprawidłowe dane respondenta.');
    }

    return {
      userId: item.userId,
      displayName: item.displayName,
      submissionCount: item.submissionCount,
      lastSubmittedAt: item.lastSubmittedAt,
    };
  });
}

export const surveysService = {
  listSurveys,
  getSurvey,
  createSurvey,
  updateSurvey,
  publishSurvey,
  closeSurvey,
  archiveSurvey,
  deleteSurvey,
  setSurveyPinned,
  getSurveyParticipation,
  submitSurvey,
  updateSurveyResponse,
  getOwnSurveyResponses,
  getSurveyResults,
  getSurveyResponses,
  getSurveyRespondents,
  getSurveysErrorMessage,
  isSurveyPreview,
};

export default surveysService;

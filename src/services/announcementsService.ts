import { Timestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import {
  isAnnouncementId,
  normalizeAnnouncementInput,
  sortAnnouncements,
  type AnnouncementRecord,
  type AnnouncementInput,
  type AnnouncementAudienceOptions,
  type AnnouncementConfirmation,
  type AnnouncementStatistics,
  type AnnouncementFilter,
} from '../types/announcement';

type ApiResponse<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code?: string;
        message?: string;
      };
    };

type AnnouncementDto = Omit<
  AnnouncementRecord,
  | 'visibleFrom'
  | 'visibleUntil'
  | 'deadline'
  | 'createdAt'
  | 'updatedAt'
  | 'publishedAt'
  | 'archivedAt'
> & {
  visibleFrom: number;
  visibleUntil: number | null;
  deadline: number | null;
  createdAt: number;
  updatedAt: number | null;
  publishedAt: number | null;
  archivedAt: number | null;
};

type ConfirmationDto = Omit<AnnouncementConfirmation, 'confirmedAt'> & {
  confirmedAt: number;
};

export interface AnnouncementListOptions {
  filter?: AnnouncementFilter;
  cursor?: string | null;
  manage?: boolean;
}

export interface AnnouncementPage {
  items: AnnouncementRecord[];
  nextCursor: string | null;
  hasMore: boolean;
}

interface AnnouncementPageDto {
  items: AnnouncementDto[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface AnnouncementConfirmationPage {
  items: AnnouncementConfirmation[];
  nextCursor: string | null;
  hasMore: boolean;
  statistics: AnnouncementStatistics;
}

interface ConfirmationPageDto {
  items: ConfirmationDto[];
  nextCursor: string | null;
  hasMore: boolean;
  statistics: AnnouncementStatistics;
}

export interface AnnouncementConfirmationState {
  applicable?: boolean;
  confirmed: boolean;
  confirmedAt: Timestamp | null;
}

export class AnnouncementsServiceError extends Error {
  readonly code: string;
  readonly operation?: string;

  constructor(code: string, message: string, operation?: string) {
    super(message);
    this.name = 'AnnouncementsServiceError';
    this.code = code;
    this.operation = operation;
  }
}

function getEndpoint(): string {
  const raw =
    import.meta.env.VITE_YOUTH_API_URL?.trim() ||
    'https://jrcfqbewgzioizexadqv.supabase.co/functions/v1/youth';

  if (!raw) {
    throw new AnnouncementsServiceError(
      'not-configured',
      'Moduł MDP nie został jeszcze skonfigurowany.'
    );
  }

  try {
    const url = new URL(raw);

    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error();
    }

    return url.toString();
  } catch {
    throw new AnnouncementsServiceError(
      'not-configured',
      'Nieprawidłowy adres modułu MDP.'
    );
  }
}

function requireId(value: unknown): string {
  if (!isAnnouncementId(value)) {
    throw new AnnouncementsServiceError(
      'invalid-id',
      'Nieprawidłowy identyfikator ogłoszenia.'
    );
  }

  return value;
}

function assertSession(uid: string): void {
  if (auth?.currentUser?.uid !== uid || !auth.currentUser.emailVerified) {
    throw new AnnouncementsServiceError(
      'unauthenticated',
      'Sesja użytkownika została zmieniona.'
    );
  }
}

async function requireSession() {
  const user = auth?.currentUser;

  if (!user || !user.emailVerified) {
    throw new AnnouncementsServiceError(
      'unauthenticated',
      'Zaloguj się na zweryfikowane konto.'
    );
  }

  const token = await user.getIdToken();

  assertSession(user.uid);

  return {
    uid: user.uid,
    token,
  };
}

function statusError(status: number): AnnouncementsServiceError {
  switch (status) {
    case 400:
      return new AnnouncementsServiceError(
        'invalid-argument',
        'Nieprawidłowe dane ogłoszenia.'
      );

    case 401:
      return new AnnouncementsServiceError(
        'unauthenticated',
        'Sesja wygasła. Zaloguj się ponownie.'
      );

    case 403:
      return new AnnouncementsServiceError(
        'permission-denied',
        'Nie masz uprawnień do tej operacji.'
      );

    case 404:
      return new AnnouncementsServiceError(
        'not-found',
        'Nie znaleziono ogłoszenia.'
      );

    case 409:
      return new AnnouncementsServiceError(
        'conflict',
        'Dane zostały zmienione. Odśwież ogłoszenia.'
      );

    case 429:
      return new AnnouncementsServiceError(
        'resource-exhausted',
        'Przekroczono limit operacji. Spróbuj później.'
      );

    default:
      return new AnnouncementsServiceError(
        'unavailable',
        'Nie udało się wykonać operacji.'
      );
  }
}

function parseResponse<T>(body: unknown, status: number): T {
  if (body && typeof body === 'object' && 'ok' in body) {
    const response = body as ApiResponse<T>;

    if (
      response.ok === true &&
      status >= 200 &&
      status < 300 &&
      'data' in response
    ) {
      return response.data;
    }

    if (response.ok === false && response.error) {
      const code =
        typeof response.error.code === 'string'
          ? response.error.code
          : 'unknown';

      const message =
        typeof response.error.message === 'string'
          ? response.error.message.trim()
          : '';

      throw new AnnouncementsServiceError(
        code,
        message || statusError(status).message
      );
    }
  }

  throw statusError(status);
}

export function getAnnouncementsErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') {
    return 'Operacja została anulowana.';
  }

  if (error instanceof Error) {
    return error.message || 'Nie udało się wykonać operacji.';
  }

  return 'Wystąpił nieoczekiwany błąd.';
}

async function request<T>(
  action: string,
  values: Record<string, unknown> = {},
  signal?: AbortSignal
): Promise<T> {
  const endpoint = getEndpoint();
  const { uid, token } = await requireSession();

  if (signal?.aborted) {
    throw new DOMException('Operacja została anulowana.', 'AbortError');
  }

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...values,
        module: 'announcements',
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
      throw new DOMException('Operacja została anulowana.', 'AbortError');
    }

    throw new AnnouncementsServiceError(
      'unavailable',
      'Brak połączenia z modułem ogłoszeń.'
    );
  }

  const body: unknown = await response.json().catch(() => null);

  assertSession(uid);

  if (signal?.aborted) {
    throw new DOMException('Operacja została anulowana.', 'AbortError');
  }

  try {
    return parseResponse<T>(body, response.status);
  } catch (cause) {
    if (cause instanceof AnnouncementsServiceError) {
      console.warn('Ogłoszenia: operacja odrzucona', {
        action,
        status: response.status,
        code: cause.code,
      });
      throw new AnnouncementsServiceError(cause.code, cause.message, action);
    }

    throw cause;
  }
}

function toTimestamp(value: number): Timestamp {
  if (!Number.isSafeInteger(value) || value <= 0 || value > 253402300799999) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowa data otrzymana z serwera.'
    );
  }

  return Timestamp.fromMillis(value);
}

function nullableTimestamp(value: number | null): Timestamp | null {
  return value === null ? null : toTimestamp(value);
}

function parseAnnouncement(value: AnnouncementDto): AnnouncementRecord {
  if (
    !value ||
    !isAnnouncementId(value.id) ||
    !isAnnouncementId(value.createdBy) ||
    typeof value.createdByName !== 'string' ||
    !['draft', 'published', 'archived'].includes(value.status)
  ) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowe dane ogłoszenia.'
    );
  }

  const normalized = normalizeAnnouncementInput({
    title: value.title,
    description: value.description,
    priority: value.priority,
    audience: value.audience,
    visibleFrom: value.visibleFrom,
    visibleUntil: value.visibleUntil,
    deadline: value.deadline,
    pinned: value.pinned,
    requiresConfirmation: value.requiresConfirmation,
  });

  return {
    id: value.id,
    title: normalized.title,
    description: normalized.description,
    priority: normalized.priority,
    audience: normalized.audience,
    status: value.status,
    pinned: normalized.pinned,
    requiresConfirmation: normalized.requiresConfirmation,
    createdBy: value.createdBy,
    createdByName: value.createdByName,
    updatedBy: value.updatedBy ?? null,
    updatedByName: value.updatedByName ?? null,
    archivedBy: value.archivedBy ?? null,
    visibleFrom: toTimestamp(value.visibleFrom),
    visibleUntil: nullableTimestamp(value.visibleUntil),
    deadline: nullableTimestamp(value.deadline),
    createdAt: toTimestamp(value.createdAt),
    updatedAt: nullableTimestamp(value.updatedAt),
    publishedAt: nullableTimestamp(value.publishedAt),
    archivedAt: nullableTimestamp(value.archivedAt),
  };
}

function parseConfirmation(value: ConfirmationDto): AnnouncementConfirmation {
  if (
    !value ||
    !isAnnouncementId(value.id) ||
    !isAnnouncementId(value.announcementId) ||
    !isAnnouncementId(value.userId) ||
    typeof value.userName !== 'string'
  ) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowe dane potwierdzenia.'
    );
  }

  return {
    id: value.id,
    announcementId: value.announcementId,
    userId: value.userId,
    userName: value.userName,
    confirmedAt: toTimestamp(value.confirmedAt),
  };
}

function validateCursor(cursor: string | null): string | null {
  if (cursor === null) return null;

  if (typeof cursor !== 'string' || !cursor.length || cursor.length > 4096) {
    throw new AnnouncementsServiceError(
      'invalid-cursor',
      'Nieprawidłowa paginacja ogłoszeń.'
    );
  }

  return cursor;
}

export async function listAnnouncements(
  options: AnnouncementListOptions = {},
  signal?: AbortSignal
): Promise<AnnouncementPage> {
  const filter = options.filter ?? 'all';

  if (!['all', 'active', 'upcoming', 'draft', 'archived'].includes(filter)) {
    throw new Error('Nieprawidłowy filtr ogłoszeń.');
  }

  const result = await request<AnnouncementPageDto>(
    'list',
    {
      filter,
      cursor: validateCursor(options.cursor ?? null),
      manage: options.manage === true,
    },
    signal
  );

  if (
    !result ||
    !Array.isArray(result.items) ||
    typeof result.hasMore !== 'boolean'
  ) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowa lista ogłoszeń.'
    );
  }

  return {
    items: sortAnnouncements(result.items.map(parseAnnouncement)),
    nextCursor: validateCursor(result.nextCursor),
    hasMore: result.hasMore,
  };
}

export async function getAnnouncement(
  id: string,
  signal?: AbortSignal
): Promise<AnnouncementRecord> {
  const result = await request<AnnouncementDto>(
    'get',
    { id: requireId(id) },
    signal
  );

  return parseAnnouncement(result);
}

export async function createAnnouncement(
  input: AnnouncementInput
): Promise<AnnouncementRecord> {
  const result = await request<AnnouncementDto>('create', {
    input: normalizeAnnouncementInput(input),
  });

  return parseAnnouncement(result);
}

export async function updateAnnouncement(
  id: string,
  input: AnnouncementInput
): Promise<AnnouncementRecord> {
  const result = await request<AnnouncementDto>('update', {
    id: requireId(id),
    input: normalizeAnnouncementInput(input),
  });

  return parseAnnouncement(result);
}

export async function publishAnnouncement(
  id: string
): Promise<AnnouncementRecord> {
  const result = await request<AnnouncementDto>('publish', {
    id: requireId(id),
  });

  return parseAnnouncement(result);
}

export async function archiveAnnouncement(
  id: string
): Promise<AnnouncementRecord> {
  const result = await request<AnnouncementDto>('archive', {
    id: requireId(id),
  });

  return parseAnnouncement(result);
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await request<unknown>('delete', {
    id: requireId(id),
  });
}

export async function setAnnouncementPinned(
  id: string,
  pinned: boolean
): Promise<AnnouncementRecord> {
  if (typeof pinned !== 'boolean') {
    throw new Error('Nieprawidłowy status przypięcia.');
  }

  const result = await request<AnnouncementDto>('setPinned', {
    id: requireId(id),
    pinned,
  });

  return parseAnnouncement(result);
}

export async function getAnnouncementAudienceOptions(
  signal?: AbortSignal
): Promise<AnnouncementAudienceOptions> {
  const result = await request<AnnouncementAudienceOptions>(
    'audienceOptions',
    {},
    signal
  );

  if (!result || !Array.isArray(result.users) || !Array.isArray(result.roles)) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowa lista odbiorców.'
    );
  }

  const users = result.users.filter(
    (user) =>
      user &&
      isAnnouncementId(user.id) &&
      typeof user.displayName === 'string' &&
      ['mdp', 'osp_management'].includes(user.accountType)
  );

  const roles = result.roles.filter(
    (role) => role && isAnnouncementId(role.id) && typeof role.name === 'string'
  );

  return {
    users: [...users].sort((a, b) =>
      a.displayName.localeCompare(b.displayName, 'pl', { sensitivity: 'base' })
    ),
    roles: [...roles].sort((a, b) =>
      a.name.localeCompare(b.name, 'pl', { sensitivity: 'base' })
    ),
  };
}

export async function confirmAnnouncement(
  id: string
): Promise<AnnouncementConfirmation> {
  const result = await request<ConfirmationDto>('confirm', {
    id: requireId(id),
  });

  return parseConfirmation(result);
}

export async function getAnnouncementConfirmation(
  id: string,
  signal?: AbortSignal
): Promise<AnnouncementConfirmationState> {
  const result = await request<{
    applicable?: boolean;
    confirmed: boolean;
    confirmedAt: number | null;
  }>('confirmationState', { id: requireId(id) }, signal);

  if (
    !result ||
    typeof result.confirmed !== 'boolean' ||
    (result.applicable !== undefined &&
      typeof result.applicable !== 'boolean') ||
    (result.confirmed && result.confirmedAt === null) ||
    (!result.confirmed && result.confirmedAt !== null)
  ) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowy status potwierdzenia.'
    );
  }

  return {
    applicable: result.applicable ?? true,
    confirmed: result.confirmed,
    confirmedAt: nullableTimestamp(result.confirmedAt),
  };
}

export async function getAnnouncementConfirmations(
  id: string,
  cursor: string | null = null,
  signal?: AbortSignal
): Promise<AnnouncementConfirmationPage> {
  const result = await request<ConfirmationPageDto>(
    'confirmations',
    {
      id: requireId(id),
      cursor: validateCursor(cursor),
    },
    signal
  );

  if (
    !result ||
    !Array.isArray(result.items) ||
    typeof result.hasMore !== 'boolean' ||
    !result.statistics
  ) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowa lista potwierdzeń.'
    );
  }

  const statistics = result.statistics;

  const counts = [
    statistics.recipientCount,
    statistics.confirmedCount,
    statistics.pendingCount,
  ];

  if (
    !counts.every((value) => Number.isSafeInteger(value) && value >= 0) ||
    !Number.isFinite(statistics.confirmationPercent) ||
    statistics.confirmationPercent < 0 ||
    statistics.confirmationPercent > 100 ||
    statistics.confirmedCount + statistics.pendingCount !==
      statistics.recipientCount
  ) {
    throw new AnnouncementsServiceError(
      'invalid-response',
      'Nieprawidłowe statystyki potwierdzeń.'
    );
  }

  return {
    items: result.items.map(parseConfirmation),
    nextCursor: validateCursor(result.nextCursor),
    hasMore: result.hasMore,
    statistics,
  };
}

export const announcementsService = {
  listAnnouncements,
  getAnnouncement,
  createAnnouncement,
  updateAnnouncement,
  publishAnnouncement,
  archiveAnnouncement,
  deleteAnnouncement,
  setAnnouncementPinned,
  getAnnouncementAudienceOptions,
  confirmAnnouncement,
  getAnnouncementConfirmation,
  getAnnouncementConfirmations,
  getAnnouncementsErrorMessage,
};

export default announcementsService;

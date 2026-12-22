import { Timestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';
import {
  isForumId,
  FORUM_REACTION_EMOJIS,
  isForumReactionEmoji,
  normalizeForumReactionTarget,
  normalizeForumReactionInput,
  type ForumReactionEmoji,
  type ForumReactionSummary,
  type ForumReactionTarget,
  type ForumReactionInput,
  type ForumReactionResult,
  type ForumReactionUser,
  requireForumId,
  isForumCategory,
  isForumStatus,
  normalizeForumThreadInput,
  normalizeForumAudience,
  isForumVisibility,
  type ForumAudience,
  type ForumAudienceOptions,
  normalizeForumReply,
  normalizeForumReport,
  sortForumThreads,
  sortForumReplies,
  type ForumAuthor,
  type ForumThread,
  type ForumReply,
  type ForumReport,
  type ForumThreadInput,
  type ForumReportInput,
  type ForumCategory,
  type ForumFilter,
  type ForumSort,
  type ForumReportStatus,
} from '../types/forum';

export interface ForumListOptions {
  filter?: ForumFilter;
  category?: ForumCategory | 'all';
  sort?: ForumSort;
  search?: string;
  cursor?: string | null;
}

export interface ForumPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

type ThreadDateFields =
  | 'createdAt'
  | 'updatedAt'
  | 'lastActivityAt'
  | 'lastReplyAt'
  | 'closedAt'
  | 'archivedAt';

type ThreadDto = Omit<ForumThread, ThreadDateFields> & {
  createdAt: number;
  updatedAt: number | null;
  lastActivityAt: number;
  lastReplyAt: number | null;
  closedAt: number | null;
  archivedAt: number | null;
};

type ReplyDto = Omit<ForumReply, 'createdAt' | 'updatedAt' | 'deletedAt'> & {
  createdAt: number;
  updatedAt: number | null;
  deletedAt: number | null;
};

type ReportDto = Omit<ForumReport, 'createdAt' | 'resolvedAt'> & {
  createdAt: number;
  resolvedAt: number | null;
};

export class ForumServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ForumServiceError';
    this.code = code;
  }
}

function getEndpoint(): string {
  const raw =
    import.meta.env.VITE_YOUTH_API_URL?.trim() ||
    'https://jrcfqbewgzioizexadqv.supabase.co/functions/v1/youth';

  if (!raw) {
    throw new ForumServiceError(
      'not-configured',
      'Moduł forum nie został skonfigurowany.'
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

function assertSession(uid: string): void {
  if (auth?.currentUser?.uid !== uid || !auth.currentUser.emailVerified) {
    throw new ForumServiceError(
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
    throw new ForumServiceError(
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
        module: 'forum',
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

    throw new ForumServiceError('unavailable', 'Brak połączenia z forum MDP.');
  }

  const body = await response.json().catch(() => null);

  assertSession(user.uid);

  if (signal?.aborted) {
    throw new DOMException('Operacja anulowana.', 'AbortError');
  }

  if (!response.ok || !body || body.ok !== true || !('data' in body)) {
    const messages: Record<number, string> = {
      400: 'Nieprawidłowe dane forum.',
      401: 'Sesja użytkownika wygasła.',
      403: 'Nie masz uprawnień do tej operacji.',
      404: 'Nie znaleziono wątku lub odpowiedzi.',
      409: 'Wątek został zmieniony lub zamknięty.',
      429: 'Zbyt wiele operacji. Spróbuj później.',
    };

    throw new ForumServiceError(
      typeof body?.error?.code === 'string'
        ? body.error.code
        : `http-${response.status}`,
      typeof body?.error?.message === 'string'
        ? body.error.message
        : messages[response.status] ?? 'Nie udało się wykonać operacji.'
    );
  }

  return body.data as T;
}

function timestamp(value: number): Timestamp {
  if (!Number.isSafeInteger(value) || value <= 0 || value > 253402300799999) {
    throw new Error('Nieprawidłowa data forum.');
  }

  return Timestamp.fromMillis(value);
}

function nullableTimestamp(value: number | null): Timestamp | null {
  return value === null ? null : timestamp(value);
}

function validateCursor(cursor: string | null): string | null {
  if (cursor === null) return null;

  if (typeof cursor !== 'string' || !cursor.length || cursor.length > 4096) {
    throw new Error('Nieprawidłowa paginacja forum.');
  }

  return cursor;
}

function parseAuthor(value: ForumAuthor): ForumAuthor {
  if (
    !value ||
    !isForumId(value.id) ||
    typeof value.firstName !== 'string' ||
    typeof value.lastName !== 'string' ||
    typeof value.displayName !== 'string' ||
    !['mdp', 'osp_management', 'administrator'].includes(value.accountType)
  ) {
    throw new Error('Nieprawidłowe dane autora.');
  }

  return {
    id: value.id,
    firstName: value.firstName,
    lastName: value.lastName,
    displayName: value.displayName,
    accountType: value.accountType,
  };
}

function parseReactionSummaries(value: unknown): ForumReactionSummary[] {
  if (!Array.isArray(value) || value.length > FORUM_REACTION_EMOJIS.length) {
    throw new ForumServiceError(
      'invalid-response',
      'Nieprawidłowe dane reakcji.'
    );
  }

  const seen = new Set<ForumReactionEmoji>();
  const reactions: ForumReactionSummary[] = [];

  for (const item of value) {
    if (
      !item ||
      typeof item !== 'object' ||
      !isForumReactionEmoji(item.emoji) ||
      seen.has(item.emoji) ||
      !Number.isSafeInteger(item.count) ||
      item.count < 1 ||
      typeof item.reactedByMe !== 'boolean'
    ) {
      throw new ForumServiceError(
        'invalid-response',
        'Nieprawidłowe dane reakcji.'
      );
    }

    seen.add(item.emoji);
    reactions.push({
      emoji: item.emoji,
      count: item.count,
      reactedByMe: item.reactedByMe,
    });
  }

  return reactions.sort(
    (a, b) =>
      FORUM_REACTION_EMOJIS.indexOf(a.emoji) -
      FORUM_REACTION_EMOJIS.indexOf(b.emoji)
  );
}

function parseReactionResult(
  value: ForumReactionResult,
  target: ForumReactionTarget
): ForumReactionResult {
  if (
    !value ||
    value.threadId !== target.threadId ||
    value.replyId !== target.replyId
  ) {
    throw new ForumServiceError(
      'invalid-response',
      'Reakcje dotyczą innego wątku lub odpowiedzi.'
    );
  }

  return {
    ...target,
    reactions: parseReactionSummaries(value.reactions),
  };
}

function parseReactionUser(value: ForumReactionUser): ForumReactionUser {
  if (
    !value ||
    !isForumId(value.id) ||
    typeof value.displayName !== 'string' ||
    !value.displayName.trim() ||
    value.displayName.length > 160
  ) {
    throw new ForumServiceError(
      'invalid-response',
      'Nieprawidłowe dane użytkownika reakcji.'
    );
  }

  return { id: value.id, displayName: value.displayName };
}

function parseThread(value: ThreadDto): ForumThread {
  if (
    !value ||
    !isForumId(value.id) ||
    !isForumStatus(value.status) ||
    !isForumCategory(value.category) ||
    typeof value.pinned !== 'boolean' ||
    typeof value.edited !== 'boolean' ||
    !Number.isSafeInteger(value.replyCount) ||
    value.replyCount < 0
  ) {
    throw new Error('Nieprawidłowe dane wątku.');
  }

  const audience =
    value.audience == null ? null : normalizeForumAudience(value.audience);
  const visibility = value.visibility ?? audience?.visibility ?? 'public';

  if (
    !isForumVisibility(visibility) ||
    (audience && audience.visibility !== visibility)
  ) {
    throw new Error('Nieprawidłowa widoczność dyskusji.');
  }

  const normalized = normalizeForumThreadInput({
    title: value.title,
    content: value.content,
    category: value.category,
  });

  return {
    id: value.id,
    title: normalized.title,
    content: normalized.content,
    category: normalized.category,
    status: value.status,
    visibility,
    audience,
    canManageAudience: value.canManageAudience === true,
    ...(value.reactions === undefined
      ? {}
      : { reactions: parseReactionSummaries(value.reactions) }),
    author: parseAuthor(value.author),
    pinned: value.pinned,
    replyCount: value.replyCount,
    createdAt: timestamp(value.createdAt),
    updatedAt: nullableTimestamp(value.updatedAt),
    lastActivityAt: timestamp(value.lastActivityAt),
    lastReplyAt: nullableTimestamp(value.lastReplyAt),
    lastReplyBy: value.lastReplyBy ? parseAuthor(value.lastReplyBy) : null,
    closedAt: nullableTimestamp(value.closedAt),
    closedBy: value.closedBy ?? null,
    archivedAt: nullableTimestamp(value.archivedAt),
    archivedBy: value.archivedBy ?? null,
    edited: value.edited,
  };
}

function parseReply(value: ReplyDto): ForumReply {
  if (
    !value ||
    !isForumId(value.id) ||
    !isForumId(value.threadId) ||
    typeof value.deleted !== 'boolean' ||
    typeof value.edited !== 'boolean'
  ) {
    throw new Error('Nieprawidłowe dane odpowiedzi.');
  }

  return {
    id: value.id,
    threadId: value.threadId,
    content: value.deleted ? '' : normalizeForumReply(value.content),
    ...(value.deleted
      ? { reactions: [] }
      : value.reactions === undefined
      ? {}
      : { reactions: parseReactionSummaries(value.reactions) }),
    author: parseAuthor(value.author),
    createdAt: timestamp(value.createdAt),
    updatedAt: nullableTimestamp(value.updatedAt),
    edited: value.edited,
    deleted: value.deleted,
    deletedAt: nullableTimestamp(value.deletedAt),
    deletedBy: value.deletedBy ?? null,
  };
}

function parseReport(value: ReportDto): ForumReport {
  if (
    !value ||
    !isForumId(value.id) ||
    !isForumId(value.reportedBy) ||
    typeof value.reportedByName !== 'string' ||
    !['pending', 'resolved', 'dismissed'].includes(value.status)
  ) {
    throw new Error('Nieprawidłowe dane zgłoszenia.');
  }

  const normalized = normalizeForumReport({
    threadId: value.threadId,
    replyId: value.replyId,
    reason: value.reason,
    reasonCategory: value.reasonCategory,
  });

  return {
    id: value.id,
    threadId: normalized.threadId,
    replyId: normalized.replyId,
    reason: normalized.reason,
    reasonCategory: normalized.reasonCategory,
    reportedBy: value.reportedBy,
    reportedByName: value.reportedByName,
    createdAt: timestamp(value.createdAt),
    status: value.status,
    resolvedAt: nullableTimestamp(value.resolvedAt),
    resolvedBy: value.resolvedBy ?? null,
    resolution: value.resolution ?? null,
  };
}

function parsePage<T, R>(
  value: ForumPage<T>,
  parser: (item: T) => R
): ForumPage<R> {
  if (
    !value ||
    !Array.isArray(value.items) ||
    typeof value.hasMore !== 'boolean'
  ) {
    throw new Error('Nieprawidłowa lista danych forum.');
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

export function getForumErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Nie udało się wykonać operacji na forum.';
}

export async function listForumThreads(
  options: ForumListOptions = {},
  signal?: AbortSignal
): Promise<ForumPage<ForumThread>> {
  const filter = options.filter ?? 'all';
  const category = options.category ?? 'all';
  const sort = options.sort ?? 'activity';
  const search = (options.search ?? '').trim();

  if (
    !['all', 'open', 'closed', 'archived', 'mine'].includes(filter) ||
    (category !== 'all' && !isForumCategory(category)) ||
    !['activity', 'newest', 'oldest', 'popular'].includes(sort) ||
    search.length > 200
  ) {
    throw new Error('Nieprawidłowe filtry forum.');
  }

  const result = await request<ForumPage<ThreadDto>>(
    'listThreads',
    {
      filter,
      category,
      sort,
      search,
      cursor: validateCursor(options.cursor ?? null),
    },
    signal
  );

  const page = parsePage(result, parseThread);

  return {
    ...page,
    items: sortForumThreads(page.items, sort),
  };
}

export async function getForumThread(
  threadId: string,
  signal?: AbortSignal
): Promise<ForumThread> {
  return parseThread(
    await request<ThreadDto>(
      'getThread',
      { threadId: requireForumId(threadId) },
      signal
    )
  );
}

export async function createForumThread(
  input: ForumThreadInput
): Promise<ForumThread> {
  const normalized = normalizeForumThreadInput(input);
  const privateThread =
    normalized.audience !== undefined &&
    normalized.audience.visibility !== 'public';

  const result = parseThread(
    await request<ThreadDto>(
      privateThread ? 'createPrivateThread' : 'createThread',
      { input: normalized }
    )
  );

  if (privateThread && result.visibility !== normalized.audience?.visibility) {
    throw new ForumServiceError(
      'invalid-response',
      'Serwer nie potwierdził ograniczonej widoczności. Skontaktuj się z administratorem.'
    );
  }

  return result;
}

export async function updateForumThread(
  threadId: string,
  input: ForumThreadInput
): Promise<ForumThread> {
  const normalized = normalizeForumThreadInput(input);
  const updateAudience = normalized.audience !== undefined;

  const result = parseThread(
    await request<ThreadDto>(
      updateAudience ? 'updateThreadWithAudience' : 'updateThread',
      { threadId: requireForumId(threadId), input: normalized }
    )
  );

  if (updateAudience && result.visibility !== normalized.audience?.visibility) {
    throw new ForumServiceError(
      'invalid-response',
      'Serwer nie potwierdził zmiany widoczności.'
    );
  }

  return result;
}

export async function setForumThreadAudience(
  threadId: string,
  value: ForumAudience
): Promise<ForumThread> {
  const audience = normalizeForumAudience(value);
  const result = parseThread(
    await request<ThreadDto>('setThreadAudience', {
      threadId: requireForumId(threadId),
      audience,
    })
  );

  if (result.visibility !== audience.visibility) {
    throw new ForumServiceError(
      'invalid-response',
      'Nie potwierdzono zmiany odbiorców.'
    );
  }

  return result;
}

export async function getForumAudienceOptions(
  signal?: AbortSignal
): Promise<ForumAudienceOptions> {
  const result = await request<ForumAudienceOptions>(
    'audienceOptions',
    {},
    signal
  );
  if (!result || !Array.isArray(result.users) || !Array.isArray(result.roles)) {
    throw new ForumServiceError(
      'invalid-response',
      'Nieprawidłowa lista odbiorców forum.'
    );
  }

  return {
    users: result.users
      .filter(
        (user) =>
          user &&
          isForumId(user.id) &&
          typeof user.displayName === 'string' &&
          ['mdp', 'osp_management'].includes(user.accountType)
      )
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'pl')),
    roles: result.roles
      .filter(
        (role) => role && isForumId(role.id) && typeof role.name === 'string'
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'pl')),
  };
}

export async function setForumThreadPinned(
  threadId: string,
  pinned: boolean
): Promise<ForumThread> {
  if (typeof pinned !== 'boolean') {
    throw new Error('Nieprawidłowy status przypięcia.');
  }

  return parseThread(
    await request<ThreadDto>('setThreadPinned', {
      threadId: requireForumId(threadId),
      pinned,
    })
  );
}

export async function closeForumThread(threadId: string): Promise<ForumThread> {
  return parseThread(
    await request<ThreadDto>('closeThread', {
      threadId: requireForumId(threadId),
    })
  );
}

export async function reopenForumThread(
  threadId: string
): Promise<ForumThread> {
  return parseThread(
    await request<ThreadDto>('reopenThread', {
      threadId: requireForumId(threadId),
    })
  );
}

export async function archiveForumThread(
  threadId: string
): Promise<ForumThread> {
  return parseThread(
    await request<ThreadDto>('archiveThread', {
      threadId: requireForumId(threadId),
    })
  );
}

export async function deleteForumThread(threadId: string): Promise<void> {
  await request<unknown>('deleteThread', {
    threadId: requireForumId(threadId),
  });
}

export async function listForumReplies(
  threadId: string,
  cursor: string | null = null,
  signal?: AbortSignal
): Promise<ForumPage<ForumReply>> {
  const id = requireForumId(threadId);

  const result = await request<ForumPage<ReplyDto>>(
    'listReplies',
    {
      threadId: id,
      cursor: validateCursor(cursor),
    },
    signal
  );

  const page = parsePage(result, (item) => {
    const reply = parseReply(item);

    if (reply.threadId !== id) {
      throw new Error('Odpowiedź należy do innego wątku.');
    }

    return reply;
  });

  return {
    ...page,
    items: sortForumReplies(page.items),
  };
}

export async function createForumReply(
  threadId: string,
  content: string,
  submissionId: string = crypto.randomUUID()
): Promise<ForumReply> {
  const id = requireForumId(threadId);

  const result = parseReply(
    await request<ReplyDto>('createReply', {
      threadId: id,
      content: normalizeForumReply(content),
      submissionId: requireForumId(submissionId),
    })
  );

  if (result.threadId !== id) {
    throw new Error('Nieprawidłowy wątek odpowiedzi.');
  }

  return result;
}

export async function updateForumReply(
  threadId: string,
  replyId: string,
  content: string
): Promise<ForumReply> {
  const id = requireForumId(threadId);
  const targetId = requireForumId(replyId);

  const result = parseReply(
    await request<ReplyDto>('updateReply', {
      threadId: id,
      replyId: targetId,
      content: normalizeForumReply(content),
    })
  );

  if (result.threadId !== id || result.id !== targetId) {
    throw new Error('Nieprawidłowa odpowiedź serwera.');
  }

  return result;
}

export async function deleteForumReply(
  threadId: string,
  replyId: string
): Promise<void> {
  await request<unknown>('deleteReply', {
    threadId: requireForumId(threadId),
    replyId: requireForumId(replyId),
  });
}

export async function reportForumContent(
  input: ForumReportInput
): Promise<ForumReport> {
  return parseReport(
    await request<ReportDto>('reportContent', {
      input: normalizeForumReport(input),
    })
  );
}

export async function getForumReactions(
  target: ForumReactionTarget,
  signal?: AbortSignal
): Promise<ForumReactionResult> {
  const normalized = normalizeForumReactionTarget(target);

  return parseReactionResult(
    await request<ForumReactionResult>(
      'getReactions',
      { ...normalized },
      signal
    ),
    normalized
  );
}

export async function setForumReaction(
  input: ForumReactionInput,
  signal?: AbortSignal
): Promise<ForumReactionResult> {
  const normalized = normalizeForumReactionInput(input);

  return parseReactionResult(
    await request<ForumReactionResult>(
      'setReaction',
      { ...normalized },
      signal
    ),
    normalized
  );
}

export async function listForumReactionUsers(
  target: ForumReactionTarget,
  emoji: ForumReactionEmoji,
  cursor: string | null = null,
  signal?: AbortSignal
): Promise<ForumPage<ForumReactionUser>> {
  const normalized = normalizeForumReactionTarget(target);

  if (!isForumReactionEmoji(emoji)) {
    throw new Error('Nieprawidłowa reakcja.');
  }

  const result = await request<
    ForumPage<ForumReactionUser> &
      ForumReactionTarget & { emoji: ForumReactionEmoji }
  >(
    'listReactionUsers',
    { ...normalized, emoji, cursor: validateCursor(cursor) },
    signal
  );

  if (
    !result ||
    result.threadId !== normalized.threadId ||
    result.replyId !== normalized.replyId ||
    result.emoji !== emoji
  ) {
    throw new ForumServiceError(
      'invalid-response',
      'Nieprawidłowa lista osób reagujących.'
    );
  }

  const page = parsePage(result, parseReactionUser);

  if (new Set(page.items.map((user) => user.id)).size !== page.items.length) {
    throw new ForumServiceError(
      'invalid-response',
      'Lista osób reagujących zawiera powtórzenia.'
    );
  }

  return page;
}

export async function listForumReports(
  status: ForumReportStatus | 'all' = 'pending',
  cursor: string | null = null,
  signal?: AbortSignal
): Promise<ForumPage<ForumReport>> {
  if (!['all', 'pending', 'resolved', 'dismissed'].includes(status)) {
    throw new Error('Nieprawidłowy status zgłoszenia.');
  }

  const result = await request<ForumPage<ReportDto>>(
    'listReports',
    {
      status,
      cursor: validateCursor(cursor),
    },
    signal
  );

  return parsePage(result, parseReport);
}

export async function resolveForumReport(
  reportId: string,
  status: 'resolved' | 'dismissed',
  resolution: string
): Promise<ForumReport> {
  if (status !== 'resolved' && status !== 'dismissed') {
    throw new Error('Nieprawidłowy status rozpatrzenia.');
  }

  if (typeof resolution !== 'string') {
    throw new Error('Podaj opis rozpatrzenia zgłoszenia.');
  }

  const description = resolution.trim();

  if (!description || description.length > 2000) {
    throw new Error('Opis rozpatrzenia musi zawierać od 1 do 2000 znaków.');
  }

  return parseReport(
    await request<ReportDto>('resolveReport', {
      reportId: requireForumId(reportId),
      status,
      resolution: description,
    })
  );
}

export const forumService = {
  listForumThreads,
  getForumThread,
  createForumThread,
  updateForumThread,
  setForumThreadAudience,
  getForumAudienceOptions,
  setForumThreadPinned,
  closeForumThread,
  reopenForumThread,
  archiveForumThread,
  deleteForumThread,
  listForumReplies,
  createForumReply,
  updateForumReply,
  deleteForumReply,
  reportForumContent,
  getForumReactions,
  setForumReaction,
  listForumReactionUsers,
  listForumReports,
  resolveForumReport,
  getForumErrorMessage,
};

export default forumService;

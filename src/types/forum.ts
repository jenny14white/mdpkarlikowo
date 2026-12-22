import type { Timestamp } from 'firebase/firestore';
import { isAnnouncementId } from './announcement';

export const FORUM_COLLECTION = 'youthForumThreads';
export const FORUM_REPLIES_COLLECTION = 'replies';
export const FORUM_REPORTS_COLLECTION = 'youthForumReports';

export const FORUM_LIMITS = {
  title: 180,
  content: 10000,
  reply: 5000,
  reportReason: 1000,
  pageSize: 30,
  repliesPageSize: 50,
  audienceUsers: 300,
  audienceRoles: 30,
} as const;

export const FORUM_PERMISSIONS = {
  view: 'youth.forum.view',
  create: 'youth.forum.create',
  reply: 'youth.forum.reply',
  editOwn: 'youth.forum.editOwn',
  deleteOwn: 'youth.forum.deleteOwn',
  moderate: 'youth.forum.moderate',
  pin: 'youth.forum.pin',
  close: 'youth.forum.close',
  delete: 'youth.forum.delete',
  report: 'youth.forum.report',
  viewReports: 'youth.forum.viewReports',
  manageAudience: 'youth.forum.manageAudience',
  createPrivate: 'youth.forum.createPrivate',
  viewPrivateAll: 'youth.forum.viewPrivateAll',
  resolveReports: 'youth.forum.resolveReports',
  archive: 'youth.forum.archive',
} as const;

export const FORUM_STATUS_LABELS = {
  open: 'Otwarty',
  closed: 'Zamknięty',
  archived: 'Archiwalny',
} as const;

export const FORUM_CATEGORY_LABELS = {
  general: 'Ogólne',
  training: 'Zbiórki i szkolenia',
  competitions: 'Zawody',
  events: 'Wydarzenia',
  questions: 'Pytania',
  ideas: 'Pomysły',
  other: 'Pozostałe',
} as const;

export const FORUM_AUTHOR_LABELS = {
  mdp: 'Druh MDP',
  osp_management: 'Opiekun MDP',
  administrator: 'Administrator',
} as const;

export const FORUM_VISIBILITY_LABELS = {
  public: 'Wszyscy w strefie MDP',
  restricted: 'Wybrani odbiorcy',
  management: 'Tylko osoby zarządzające',
} as const;

export const FORUM_GROUP_LABELS = {
  mdp: 'Druhowie MDP',
  osp_management: 'Osoby zarządzające',
} as const;

export const FORUM_REACTION_LABELS = {
  '👍': 'Lubię to',
  '❤️': 'Serce',
  '😂': 'Haha',
  '🔥': 'Ogień',
  '😮': 'Wow',
  '😢': 'Smutne',
} as const;

export type ForumReactionEmoji = keyof typeof FORUM_REACTION_LABELS;

export const FORUM_REACTION_EMOJIS = Object.keys(
  FORUM_REACTION_LABELS
) as ForumReactionEmoji[];

export interface ForumReactionSummary {
  emoji: ForumReactionEmoji;
  count: number;
  reactedByMe: boolean;
}

export interface ForumReactionTarget {
  threadId: string;
  replyId: string | null;
}

export interface ForumReactionInput extends ForumReactionTarget {
  emoji: ForumReactionEmoji;
  active: boolean;
}

export interface ForumReactionResult extends ForumReactionTarget {
  reactions: ForumReactionSummary[];
}

export interface ForumReactionUser {
  id: string;
  displayName: string;
}

export const FORUM_REPORT_REASON_LABELS = {
  abuse: 'Wulgaryzmy i obrażanie',
  harassment: 'Nękanie',
  spam: 'Spam',
  inappropriate: 'Nieodpowiednie treści',
  privacy: 'Udostępnianie danych osobowych',
  other: 'Inny powód',
} as const;

export type ForumVisibility = keyof typeof FORUM_VISIBILITY_LABELS;
export type ForumAudienceGroup = keyof typeof FORUM_GROUP_LABELS;
export type ForumReportReason = keyof typeof FORUM_REPORT_REASON_LABELS;

export interface ForumAudience {
  visibility: ForumVisibility;
  accountTypes: ForumAudienceGroup[];
  userIds: string[];
  roleIds: string[];
}

export interface ForumAudienceUser {
  id: string;
  displayName: string;
  accountType: ForumAudienceGroup;
}

export interface ForumAudienceRole {
  id: string;
  name: string;
}

export interface ForumAudienceOptions {
  users: ForumAudienceUser[];
  roles: ForumAudienceRole[];
}

export interface ForumViewer {
  id: string;
  accountType: string;
  roleIds: readonly string[];
}

export type ForumStatus = keyof typeof FORUM_STATUS_LABELS;

export type ForumCategory = keyof typeof FORUM_CATEGORY_LABELS;

export type ForumAuthorType = keyof typeof FORUM_AUTHOR_LABELS;

export type ForumFilter = 'all' | 'open' | 'closed' | 'archived' | 'mine';

export type ForumSort = 'activity' | 'newest' | 'oldest' | 'popular';

export type ForumReportStatus = 'pending' | 'resolved' | 'dismissed';

export interface ForumAuthor {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  accountType: ForumAuthorType;
}

export interface ForumThread {
  id: string;
  reactions?: ForumReactionSummary[];
  visibility?: ForumVisibility;
  audience?: ForumAudience | null;
  canManageAudience?: boolean;
  title: string;
  content: string;
  category: ForumCategory;
  status: ForumStatus;
  author: ForumAuthor;
  pinned: boolean;
  replyCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp | null;
  lastActivityAt: Timestamp;
  lastReplyAt: Timestamp | null;
  lastReplyBy: ForumAuthor | null;
  closedAt: Timestamp | null;
  closedBy: string | null;
  archivedAt: Timestamp | null;
  archivedBy: string | null;
  edited: boolean;
}

export interface ForumReply {
  id: string;
  reactions?: ForumReactionSummary[];
  threadId: string;
  content: string;
  author: ForumAuthor;
  createdAt: Timestamp;
  updatedAt: Timestamp | null;
  edited: boolean;
  deleted: boolean;
  deletedAt: Timestamp | null;
  deletedBy: string | null;
}

export interface ForumThreadInput {
  audience?: ForumAudience;
  title: string;
  content: string;
  category: ForumCategory;
}

export interface ForumReplyInput {
  threadId: string;
  content: string;
}

export interface ForumReportInput {
  threadId: string;
  replyId: string | null;
  reason: string;
  reasonCategory?: ForumReportReason;
}

export interface ForumReport {
  id: string;
  threadId: string;
  replyId: string | null;
  reason: string;
  reasonCategory?: ForumReportReason;
  reportedBy: string;
  reportedByName: string;
  createdAt: Timestamp;
  status: ForumReportStatus;
  resolvedAt: Timestamp | null;
  resolvedBy: string | null;
  resolution: string | null;
}

export interface ForumCapabilities {
  canView: boolean;
  canCreate: boolean;
  canReply: boolean;
  canEditOwn: boolean;
  canDeleteOwn: boolean;
  canModerate: boolean;
  canPin: boolean;
  canClose: boolean;
  canDelete: boolean;
  canReport: boolean;
  canViewReports: boolean;
  canManageAudience?: boolean;
  canCreatePrivate?: boolean;
  canViewPrivateAll?: boolean;
  canResolveReports?: boolean;
  canArchive?: boolean;
}

export interface ForumStatistics {
  threadCount: number;
  openCount: number;
  closedCount: number;
  replyCount: number;
}

export function createForumThreadInput(): ForumThreadInput {
  return {
    title: '',
    content: '',
    category: 'general',
    audience: defaultForumAudience(),
  };
}

export function isForumId(value: unknown): value is string {
  return isAnnouncementId(value);
}

export function requireForumId(value: unknown): string {
  if (!isForumId(value)) {
    throw new Error('Nieprawidłowy identyfikator forum.');
  }

  return value;
}

export function isForumReactionEmoji(
  value: unknown
): value is ForumReactionEmoji {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(FORUM_REACTION_LABELS, value)
  );
}

export function normalizeForumReactionTarget(
  target: ForumReactionTarget
): ForumReactionTarget {
  if (!target || typeof target !== 'object') {
    throw new Error('Nieprawidłowa treść reakcji.');
  }

  return {
    threadId: requireForumId(target.threadId),
    replyId: target.replyId === null ? null : requireForumId(target.replyId),
  };
}

export function normalizeForumReactionInput(
  input: ForumReactionInput
): ForumReactionInput {
  const target = normalizeForumReactionTarget(input);

  if (!isForumReactionEmoji(input.emoji) || typeof input.active !== 'boolean') {
    throw new Error('Nieprawidłowa reakcja.');
  }

  return { ...target, emoji: input.emoji, active: input.active };
}

export function canReactToForumContent(
  thread: ForumThread,
  capabilities: ForumCapabilities,
  reply?: ForumReply | null
): boolean {
  return (
    capabilities.canView &&
    capabilities.canReply &&
    thread.status === 'open' &&
    (!reply || (!reply.deleted && reply.threadId === thread.id))
  );
}

export function isForumCategory(value: unknown): value is ForumCategory {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(FORUM_CATEGORY_LABELS, value)
  );
}

export function isForumStatus(value: unknown): value is ForumStatus {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(FORUM_STATUS_LABELS, value)
  );
}

export function isForumVisibility(value: unknown): value is ForumVisibility {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(FORUM_VISIBILITY_LABELS, value)
  );
}

export function isForumReportReason(
  value: unknown
): value is ForumReportReason {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(FORUM_REPORT_REASON_LABELS, value)
  );
}

export function defaultForumAudience(): ForumAudience {
  return { visibility: 'public', accountTypes: [], userIds: [], roleIds: [] };
}

export function normalizeForumAudience(value: ForumAudience): ForumAudience {
  if (
    !value ||
    !isForumVisibility(value.visibility) ||
    !Array.isArray(value.accountTypes) ||
    !Array.isArray(value.userIds) ||
    !Array.isArray(value.roleIds) ||
    value.accountTypes.length > 2 ||
    value.userIds.length > FORUM_LIMITS.audienceUsers ||
    value.roleIds.length > FORUM_LIMITS.audienceRoles ||
    !value.accountTypes.every((group) =>
      Object.prototype.hasOwnProperty.call(FORUM_GROUP_LABELS, group)
    ) ||
    !value.userIds.every(isForumId) ||
    !value.roleIds.every(isForumId)
  ) {
    throw new Error('Nieprawidłowi odbiorcy dyskusji.');
  }

  if (value.visibility !== 'restricted') {
    return {
      visibility: value.visibility,
      accountTypes: [],
      userIds: [],
      roleIds: [],
    };
  }

  const accountTypes = [...new Set(value.accountTypes)];
  const userIds = [...new Set(value.userIds)];
  const roleIds = [...new Set(value.roleIds)];

  if (!accountTypes.length && !userIds.length && !roleIds.length) {
    throw new Error('Wybierz przynajmniej jednego odbiorcę dyskusji.');
  }

  return { visibility: 'restricted', accountTypes, userIds, roleIds };
}

export function matchesForumAudience(
  audience: ForumAudience,
  viewer: ForumViewer,
  authorId?: string
): boolean {
  if (!['mdp', 'osp_management'].includes(viewer.accountType)) return false;
  if (audience.visibility === 'public') return true;
  if (audience.visibility === 'management') {
    return viewer.accountType === 'osp_management';
  }
  return (
    viewer.id === authorId ||
    audience.accountTypes.includes(viewer.accountType as ForumAudienceGroup) ||
    audience.userIds.includes(viewer.id) ||
    viewer.roleIds.some((roleId) => audience.roleIds.includes(roleId))
  );
}

export function getForumVisibility(thread: ForumThread): ForumVisibility {
  return thread.visibility ?? thread.audience?.visibility ?? 'public';
}

export function isPrivateForumThread(thread: ForumThread): boolean {
  return getForumVisibility(thread) !== 'public';
}

export function normalizeForumThreadInput(
  value: ForumThreadInput
): ForumThreadInput {
  if (
    !value ||
    typeof value.title !== 'string' ||
    typeof value.content !== 'string'
  ) {
    throw new Error('Nieprawidłowe dane wątku.');
  }

  const title = value.title.trim();
  const content = value.content.trim();

  if (title.length < 3 || title.length > FORUM_LIMITS.title) {
    throw new Error('Tytuł musi zawierać od 3 do 180 znaków.');
  }

  if (!content || content.length > FORUM_LIMITS.content) {
    throw new Error('Treść musi zawierać od 1 do 10000 znaków.');
  }

  if (!isForumCategory(value.category)) {
    throw new Error('Wybierz prawidłową kategorię.');
  }

  return {
    title,
    content,
    category: value.category,
    ...(value.audience === undefined
      ? {}
      : { audience: normalizeForumAudience(value.audience) }),
  };
}

export function normalizeForumReply(value: string): string {
  if (typeof value !== 'string') {
    throw new Error('Nieprawidłowa odpowiedź.');
  }

  const content = value.trim();

  if (!content || content.length > FORUM_LIMITS.reply) {
    throw new Error('Odpowiedź musi zawierać od 1 do 5000 znaków.');
  }

  return content;
}

export function normalizeForumReport(
  value: ForumReportInput
): ForumReportInput {
  const threadId = requireForumId(value.threadId);

  const replyId = value.replyId === null ? null : requireForumId(value.replyId);

  if (typeof value.reason !== 'string') {
    throw new Error('Podaj powód zgłoszenia.');
  }

  if (
    value.reasonCategory !== undefined &&
    !isForumReportReason(value.reasonCategory)
  ) {
    throw new Error('Nieprawidłowa kategoria zgłoszenia.');
  }

  const reason = value.reason.trim();

  if (reason.length < 3 || reason.length > FORUM_LIMITS.reportReason) {
    throw new Error('Powód musi zawierać od 3 do 1000 znaków.');
  }

  return {
    threadId,
    replyId,
    reason,
    ...(value.reasonCategory === undefined
      ? {}
      : { reasonCategory: value.reasonCategory }),
  };
}

export function getForumAuthorInitials(author: ForumAuthor): string {
  const first = Array.from(author.firstName.trim())[0] ?? '';

  const last = Array.from(author.lastName.trim())[0] ?? '';

  const initials = first + last;

  if (initials) {
    return initials.toLocaleUpperCase('pl-PL');
  }

  return (
    author.displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] ?? '')
      .join('')
      .toLocaleUpperCase('pl-PL') || '?'
  );
}

export function getForumAuthorName(author: ForumAuthor): string {
  return (
    `${author.firstName} ${author.lastName}`.trim() ||
    author.displayName.trim() ||
    'Użytkownik'
  );
}

export function getForumAuthorLabel(author: ForumAuthor): string {
  return FORUM_AUTHOR_LABELS[author.accountType] ?? 'Użytkownik';
}

export function canReplyToForumThread(
  thread: ForumThread,
  capabilities: ForumCapabilities
): boolean {
  return (
    capabilities.canView && capabilities.canReply && thread.status === 'open'
  );
}

export function canEditForumThread(
  thread: ForumThread,
  userId: string,
  capabilities: ForumCapabilities
): boolean {
  if (!userId || !capabilities.canView || thread.status === 'archived') {
    return false;
  }

  return (
    capabilities.canModerate ||
    (thread.status === 'open' &&
      capabilities.canEditOwn &&
      thread.author.id === userId)
  );
}

export function canEditForumReply(
  reply: ForumReply,
  thread: ForumThread,
  userId: string,
  capabilities: ForumCapabilities
): boolean {
  if (
    !userId ||
    reply.deleted ||
    !capabilities.canView ||
    thread.status === 'archived'
  ) {
    return false;
  }

  return (
    capabilities.canModerate ||
    (thread.status === 'open' &&
      capabilities.canEditOwn &&
      reply.author.id === userId)
  );
}

export function canDeleteForumReply(
  reply: ForumReply,
  thread: ForumThread,
  userId: string,
  capabilities: ForumCapabilities
): boolean {
  return (
    Boolean(userId) &&
    capabilities.canView &&
    !reply.deleted &&
    (capabilities.canModerate ||
      capabilities.canDelete ||
      (thread.status === 'open' &&
        capabilities.canDeleteOwn &&
        reply.author.id === userId))
  );
}

export function sortForumThreads(
  threads: ForumThread[],
  sort: ForumSort = 'activity'
): ForumThread[] {
  return [...threads].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }

    let difference = 0;

    switch (sort) {
      case 'newest':
        difference = b.createdAt.toMillis() - a.createdAt.toMillis();
        break;

      case 'oldest':
        difference = a.createdAt.toMillis() - b.createdAt.toMillis();
        break;

      case 'popular':
        difference = b.replyCount - a.replyCount;
        break;

      default:
        difference = b.lastActivityAt.toMillis() - a.lastActivityAt.toMillis();
    }

    return (
      difference ||
      b.createdAt.toMillis() - a.createdAt.toMillis() ||
      a.id.localeCompare(b.id)
    );
  });
}

export function sortForumReplies(replies: ForumReply[]): ForumReply[] {
  return [...replies].sort(
    (a, b) =>
      a.createdAt.toMillis() - b.createdAt.toMillis() ||
      a.id.localeCompare(b.id)
  );
}

export function filterForumThreads(
  threads: ForumThread[],
  search: string,
  filter: ForumFilter = 'all',
  category: ForumCategory | 'all' = 'all',
  userId = ''
): ForumThread[] {
  const term = search.trim().toLocaleLowerCase('pl-PL');

  return threads.filter((thread) => {
    if (category !== 'all' && thread.category !== category) {
      return false;
    }

    if (filter === 'mine' && thread.author.id !== userId) {
      return false;
    }

    if (filter !== 'all' && filter !== 'mine' && thread.status !== filter) {
      return false;
    }

    if (filter === 'all' && thread.status === 'archived') {
      return false;
    }

    if (!term) return true;

    return [
      thread.title,
      thread.content,
      getForumAuthorName(thread.author),
    ].some((value) => value.toLocaleLowerCase('pl-PL').includes(term));
  });
}

export function formatForumDate(value: Timestamp | number | null): string {
  if (value === null) return '—';

  const date = new Date(typeof value === 'number' ? value : value.toMillis());

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function getForumStatistics(threads: ForumThread[]): ForumStatistics {
  return {
    threadCount: threads.length,
    openCount: threads.filter((thread) => thread.status === 'open').length,
    closedCount: threads.filter((thread) => thread.status === 'closed').length,
    replyCount: threads.reduce(
      (sum, thread) => sum + Math.max(0, thread.replyCount),
      0
    ),
  };
}

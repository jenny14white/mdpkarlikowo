import type { Timestamp } from 'firebase/firestore';

export const ANNOUNCEMENTS_COLLECTION = 'youthAnnouncements';
export const ANNOUNCEMENT_CONFIRMATIONS_COLLECTION = 'confirmations';

export const ANNOUNCEMENT_LIMITS = {
  title: 180,
  description: 10000,
  audienceUsers: 300,
  audienceRoles: 30,
  pageSize: 30,
} as const;

export const ANNOUNCEMENT_PERMISSIONS = {
  view: 'youth.announcements.view',
  manage: 'youth.announcements.manage',
  create: 'youth.announcements.create',
  edit: 'youth.announcements.edit',
  publish: 'youth.announcements.publish',
  archive: 'youth.announcements.archive',
  delete: 'youth.announcements.delete',
  confirm: 'youth.announcements.confirm',
  confirmations: 'youth.announcements.confirmations',
} as const;

export const ANNOUNCEMENT_GROUP_LABELS = {
  mdp: 'Druhowie MDP',
  osp_management: 'Osoby zarządzające',
} as const;

export const ANNOUNCEMENT_PRIORITY_LABELS = {
  normal: 'Standardowe',
  important: 'Ważne',
  urgent: 'Pilne',
} as const;

export const ANNOUNCEMENT_STATUS_LABELS = {
  draft: 'Szkic',
  scheduled: 'Zaplanowane',
  published: 'Opublikowane',
  expired: 'Zakończone',
  archived: 'Archiwalne',
} as const;

export type AnnouncementGroup = keyof typeof ANNOUNCEMENT_GROUP_LABELS;

export type AnnouncementPriority = keyof typeof ANNOUNCEMENT_PRIORITY_LABELS;

export type AnnouncementStatus = 'draft' | 'published' | 'archived';

export type AnnouncementDisplayStatus = keyof typeof ANNOUNCEMENT_STATUS_LABELS;

export type AnnouncementFilter =
  | 'all'
  | 'active'
  | 'upcoming'
  | 'draft'
  | 'archived';

export interface AnnouncementAudience {
  allMdp: boolean;
  accountTypes: AnnouncementGroup[];
  userIds: string[];
  roleIds: string[];
}

export interface AnnouncementViewer {
  id: string;
  accountType: string;
  roleIds: string[];
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  description: string;
  priority: AnnouncementPriority;
  status: AnnouncementStatus;
  audience: AnnouncementAudience;
  visibleFrom: Timestamp;
  visibleUntil: Timestamp | null;
  deadline: Timestamp | null;
  pinned: boolean;
  requiresConfirmation: boolean;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: Timestamp | null;
  publishedAt: Timestamp | null;
  archivedAt: Timestamp | null;
  archivedBy: string | null;
}

export interface AnnouncementInput {
  title: string;
  description: string;
  priority: AnnouncementPriority;
  audience: AnnouncementAudience;
  visibleFrom: number;
  visibleUntil: number | null;
  deadline: number | null;
  pinned: boolean;
  requiresConfirmation: boolean;
}

export interface AnnouncementConfirmation {
  id: string;
  announcementId: string;
  userId: string;
  userName: string;
  confirmedAt: Timestamp;
}

export interface AnnouncementAudienceUser {
  id: string;
  displayName: string;
  accountType: AnnouncementGroup;
}

export interface AnnouncementAudienceRole {
  id: string;
  name: string;
}

export interface AnnouncementAudienceOptions {
  users: AnnouncementAudienceUser[];
  roles: AnnouncementAudienceRole[];
}

export interface AnnouncementStatistics {
  recipientCount: number;
  confirmedCount: number;
  pendingCount: number;
  confirmationPercent: number;
}

export function isAnnouncementId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    value === value.trim() &&
    value !== '.' &&
    value !== '..' &&
    !/[\/\\\u0000-\u001f\u007f]/.test(value)
  );
}

export function defaultAnnouncementAudience(): AnnouncementAudience {
  return {
    allMdp: true,
    accountTypes: [],
    userIds: [],
    roleIds: [],
  };
}

export function createAnnouncementInput(): AnnouncementInput {
  return {
    title: '',
    description: '',
    priority: 'normal',
    audience: defaultAnnouncementAudience(),
    visibleFrom: Date.now(),
    visibleUntil: null,
    deadline: null,
    pinned: false,
    requiresConfirmation: false,
  };
}

export function normalizeAnnouncementAudience(
  value: AnnouncementAudience
): AnnouncementAudience {
  if (
    !value ||
    typeof value.allMdp !== 'boolean' ||
    !Array.isArray(value.accountTypes) ||
    !Array.isArray(value.userIds) ||
    !Array.isArray(value.roleIds)
  ) {
    throw new Error('Nieprawidłowi odbiorcy ogłoszenia.');
  }

  if (
    !value.accountTypes.every((group) =>
      Object.prototype.hasOwnProperty.call(ANNOUNCEMENT_GROUP_LABELS, group)
    ) ||
    !value.userIds.every(isAnnouncementId) ||
    !value.roleIds.every(isAnnouncementId)
  ) {
    throw new Error('Nieprawidłowe ustawienia odbiorców.');
  }

  const accountTypes = [...new Set(value.accountTypes)];
  const userIds = [...new Set(value.userIds)];
  const roleIds = [...new Set(value.roleIds)];

  if (
    userIds.length > ANNOUNCEMENT_LIMITS.audienceUsers ||
    roleIds.length > ANNOUNCEMENT_LIMITS.audienceRoles
  ) {
    throw new Error('Przekroczono limit odbiorców.');
  }

  if (
    !value.allMdp &&
    !accountTypes.length &&
    !userIds.length &&
    !roleIds.length
  ) {
    throw new Error('Wybierz przynajmniej jednego odbiorcę.');
  }

  return {
    allMdp: value.allMdp,
    accountTypes,
    userIds,
    roleIds,
  };
}

export function normalizeAnnouncementInput(
  value: AnnouncementInput
): AnnouncementInput {
  const title = value.title.trim();
  const description = value.description.trim();

  if (title.length < 2 || title.length > ANNOUNCEMENT_LIMITS.title) {
    throw new Error('Tytuł musi zawierać od 2 do 180 znaków.');
  }

  if (!description || description.length > ANNOUNCEMENT_LIMITS.description) {
    throw new Error('Treść ogłoszenia musi zawierać od 1 do 10000 znaków.');
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      ANNOUNCEMENT_PRIORITY_LABELS,
      value.priority
    )
  ) {
    throw new Error('Nieprawidłowy priorytet ogłoszenia.');
  }

  if (!Number.isSafeInteger(value.visibleFrom) || value.visibleFrom <= 0) {
    throw new Error('Podaj datę rozpoczęcia publikacji.');
  }

  if (
    value.visibleUntil !== null &&
    (!Number.isSafeInteger(value.visibleUntil) ||
      value.visibleUntil <= value.visibleFrom)
  ) {
    throw new Error('Data zakończenia musi być późniejsza od rozpoczęcia.');
  }

  if (
    value.deadline !== null &&
    (!Number.isSafeInteger(value.deadline) ||
      value.deadline < value.visibleFrom)
  ) {
    throw new Error('Nieprawidłowy termin wykonania zadania.');
  }

  if (
    typeof value.pinned !== 'boolean' ||
    typeof value.requiresConfirmation !== 'boolean'
  ) {
    throw new Error('Nieprawidłowe ustawienia ogłoszenia.');
  }

  return {
    title,
    description,
    priority: value.priority,
    audience: normalizeAnnouncementAudience(value.audience),
    visibleFrom: value.visibleFrom,
    visibleUntil: value.visibleUntil,
    deadline: value.deadline,
    pinned: value.pinned,
    requiresConfirmation: value.requiresConfirmation,
  };
}

export function getAnnouncementStatus(
  announcement: AnnouncementRecord,
  now = Date.now()
): AnnouncementDisplayStatus {
  if (announcement.status === 'archived') return 'archived';

  if (announcement.status === 'draft') return 'draft';

  if (announcement.visibleFrom.toMillis() > now) {
    return 'scheduled';
  }

  if (
    announcement.visibleUntil &&
    announcement.visibleUntil.toMillis() <= now
  ) {
    return 'expired';
  }

  return 'published';
}

export function matchesAnnouncementAudience(
  audience: AnnouncementAudience,
  viewer: AnnouncementViewer
): boolean {
  if (!['mdp', 'osp_management'].includes(viewer.accountType)) {
    return false;
  }

  return (
    (audience.allMdp && viewer.accountType === 'mdp') ||
    audience.accountTypes.includes(viewer.accountType as AnnouncementGroup) ||
    audience.userIds.includes(viewer.id) ||
    viewer.roleIds.some((role) => audience.roleIds.includes(role))
  );
}

export function isAnnouncementVisible(
  announcement: AnnouncementRecord,
  viewer: AnnouncementViewer,
  now = Date.now()
): boolean {
  return (
    getAnnouncementStatus(announcement, now) === 'published' &&
    matchesAnnouncementAudience(announcement.audience, viewer)
  );
}

export function sortAnnouncements(
  announcements: AnnouncementRecord[]
): AnnouncementRecord[] {
  return [...announcements].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }

    return (
      b.visibleFrom.toMillis() - a.visibleFrom.toMillis() ||
      b.createdAt.toMillis() - a.createdAt.toMillis() ||
      a.id.localeCompare(b.id)
    );
  });
}

export function formatAnnouncementDate(
  value: Timestamp | number | null
): string {
  if (value === null) return '—';

  const date = new Date(typeof value === 'number' ? value : value.toMillis());

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function getAnnouncementStatistics(
  recipients: number,
  confirmed: number
): AnnouncementStatistics {
  const recipientCount = Math.max(0, Math.floor(recipients));

  const confirmedCount = Math.min(
    recipientCount,
    Math.max(0, Math.floor(confirmed))
  );

  return {
    recipientCount,
    confirmedCount,
    pendingCount: recipientCount - confirmedCount,
    confirmationPercent: recipientCount
      ? Math.round((confirmedCount / recipientCount) * 1000) / 10
      : 0,
  };
}

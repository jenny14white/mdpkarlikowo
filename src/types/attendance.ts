import type { Timestamp } from 'firebase/firestore';
import type { MemberType } from './member';
import type { EventRecord, EventType } from './event';

export type AttendanceStatus = 'present' | 'absent' | 'excused';

export type AttendanceDraftStatus = AttendanceStatus | null;

export type AttendanceMode =
  | 'home'
  | 'create'
  | 'createEvent'
  | 'edit'
  | 'list'
  | 'details'
  | 'selectEvent'
  | 'selectEdit';

export type AttendanceWizardStep = 1 | 2 | 3 | 4;

export type AttendanceWizardMode = 'create' | 'createEvent' | 'edit';

export type AttendanceMemberFilter = 'all' | MemberType;

export type AttendanceMemberSelectionFilter = 'all' | 'selected' | 'unselected';

export type AttendanceEventStatusFilter =
  | 'all'
  | 'upcoming'
  | 'ongoing'
  | 'completed';

export type AttendanceEventListFilter = 'all' | 'withLists' | 'withoutLists';

export type AttendanceExportFormat = 'pdf' | 'print' | 'xlsx' | 'csv';

export type AttendanceOrientation = 'auto' | 'portrait' | 'landscape';

export type AttendanceExportField =
  | 'firstName'
  | 'lastName'
  | 'accountType'
  | 'status'
  | 'notes';

export interface AttendanceWizardStepDefinition {
  id: AttendanceWizardStep;
  title: string;
  description: string;
}

export interface AttendanceEntry {
  memberId: string;
  firstName: string;
  lastName: string;
  accountType: MemberType;
  status: AttendanceStatus;
  notes: string;
}

export interface AttendanceDraftEntry {
  memberId: string;
  firstName: string;
  lastName: string;
  accountType: MemberType;
  photoURL: string | null;
  included: boolean;
  status: AttendanceDraftStatus;
  notes: string;
}

export interface AttendanceStatistics {
  total: number;
  present: number;
  absent: number;
  excused: number;
  percentage: number;
}

export interface AttendanceDraftStatistics extends AttendanceStatistics {
  unmarked: number;
}

export interface AttendanceGroupStatistics extends AttendanceDraftStatistics {
  accountType: MemberType;
  label: string;
  color: string;
}

export interface AttendanceAuthor {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
}

export interface AttendanceEvent {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  startTime?: string | null;
  endTime?: string | null;
  allDay?: boolean;
  description?: string;
  location?: string;
  type?: EventType;
  participantIds?: string[];
  participants?: EventRecord['participants'];
  publicationStatus?: EventRecord['publicationStatus'];
  attendanceListCount?: number;
}

export interface AttendanceList {
  id: string;
  name: string;
  date: string;
  description: string;
  eventId: string | null;
  eventName: string | null;
  entries: AttendanceEntry[];
  statistics: AttendanceStatistics;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: Timestamp | null;
}

export type AttendanceDocument = Omit<AttendanceList, 'id'>;

export interface AttendanceFormValues {
  name: string;
  date: string;
  description: string;
  eventId: string | null;
  entries: AttendanceDraftEntry[];
}

export interface CreateAttendanceInput {
  name: string;
  date: string;
  description: string;
  eventId: string | null;
  entries: AttendanceEntry[];
}

export interface UpdateAttendanceInput extends CreateAttendanceInput {
  id: string;
}

export interface AttendanceFilters {
  search: string;
  dateFrom: string;
  dateTo: string;
  authorId: string;
  eventId: string;
}

export interface AttendanceMemberFilters {
  search: string;
  accountType: AttendanceMemberFilter;
  status: 'all' | 'unmarked' | AttendanceStatus;
  selection?: AttendanceMemberSelectionFilter;
}

export interface AttendanceEventFilters {
  search: string;
  type: 'all' | EventType;
  status: AttendanceEventStatusFilter;
  dateFrom: string;
  dateTo: string;
  attendance: AttendanceEventListFilter;
}

export interface AttendanceExportColumn {
  id: AttendanceExportField;
  label: string;
}

export interface AttendanceExportOptions {
  format: AttendanceExportFormat;
  orientation: AttendanceOrientation;
  title: string;
  fields: AttendanceExportField[];
  includeDescription: boolean;
  includeStatistics: boolean;
  includeAuthor: boolean;
  includeEvent: boolean;
  includeSignature: boolean;
}

export interface AttendanceFormErrors {
  name?: string;
  date?: string;
  description?: string;
  eventId?: string;
  entries?: string;
}

export interface AttendanceValidationResult {
  valid: boolean;
  errors: AttendanceFormErrors;
}

export const ATTENDANCE_WIZARD_STEPS: AttendanceWizardStepDefinition[] = [
  {
    id: 1,
    title: 'Informacje o liście',
    description: 'Nazwa, data i powiązane wydarzenie',
  },
  {
    id: 2,
    title: 'Wybieranie uczestników',
    description: 'Wybierz członków jednostki',
  },
  {
    id: 3,
    title: 'Oznaczanie obecności',
    description: 'Wprowadź rzeczywistą obecność',
  },
  {
    id: 4,
    title: 'Podsumowanie',
    description: 'Sprawdź dane i zapisz listę',
  },
];

export const ATTENDANCE_GROUPS: MemberType[] = ['mdp', 'osp', 'osp_management'];

export const ATTENDANCE_GROUP_LABELS: Record<MemberType, string> = {
  mdp: 'Druhowie MDP',
  osp: 'Druhowie OSP',
  osp_management: 'OSP Zarządzający',
};

export const ATTENDANCE_GROUP_COLORS: Record<MemberType, string> = {
  mdp: '#fb923c',
  osp: '#60a5fa',
  osp_management: '#c084fc',
};

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'Obecny',
  absent: 'Nieobecny',
  excused: 'Nieobecność usprawiedliwiona',
};

export const ATTENDANCE_STATUS_COLORS: Record<AttendanceStatus, string> = {
  present: '#22c55e',
  absent: '#ef4444',
  excused: '#f59e0b',
};

export const ATTENDANCE_STATUS_OPTIONS: {
  value: AttendanceStatus;
  label: string;
}[] = [
  {
    value: 'present',
    label: 'Tak',
  },
  {
    value: 'absent',
    label: 'Nie',
  },
  {
    value: 'excused',
    label: 'Nieobecność usprawiedliwiona',
  },
];

export const ATTENDANCE_MEMBER_TYPE_OPTIONS: {
  value: AttendanceMemberFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszyscy członkowie',
  },
  {
    value: 'mdp',
    label: 'Druh MDP',
  },
  {
    value: 'osp',
    label: 'Druh OSP',
  },
  {
    value: 'osp_management',
    label: 'OSP Zarządzający',
  },
];

export const ATTENDANCE_MEMBER_STATUS_OPTIONS = [
  {
    value: 'all',
    label: 'Wszystkie obecności',
  },
  {
    value: 'unmarked',
    label: 'Nieoznaczeni',
  },
  {
    value: 'present',
    label: 'Obecni',
  },
  {
    value: 'absent',
    label: 'Nieobecni',
  },
  {
    value: 'excused',
    label: 'Usprawiedliwieni',
  },
];

export const ATTENDANCE_MEMBER_SELECTION_OPTIONS: {
  value: AttendanceMemberSelectionFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszyscy członkowie',
  },
  {
    value: 'selected',
    label: 'Wybrani uczestnicy',
  },
  {
    value: 'unselected',
    label: 'Niewybrani członkowie',
  },
];

export const ATTENDANCE_EVENT_STATUS_OPTIONS: {
  value: AttendanceEventStatusFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszystkie wydarzenia',
  },
  {
    value: 'upcoming',
    label: 'Nadchodzące',
  },
  {
    value: 'ongoing',
    label: 'W trakcie',
  },
  {
    value: 'completed',
    label: 'Zakończone',
  },
];

export const ATTENDANCE_EVENT_LIST_OPTIONS: {
  value: AttendanceEventListFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszystkie wydarzenia',
  },
  {
    value: 'withLists',
    label: 'Z listami obecności',
  },
  {
    value: 'withoutLists',
    label: 'Bez list obecności',
  },
];

export const ATTENDANCE_EVENT_LINK_OPTIONS = [
  {
    value: 'all',
    label: 'Wszystkie listy',
  },
  {
    value: 'linked',
    label: 'Powiązane z wydarzeniem',
  },
  {
    value: 'unlinked',
    label: 'Bez powiązanego wydarzenia',
  },
];

export const DEFAULT_ATTENDANCE_FILTERS: AttendanceFilters = {
  search: '',
  dateFrom: '',
  dateTo: '',
  authorId: 'all',
  eventId: 'all',
};

export const DEFAULT_ATTENDANCE_MEMBER_FILTERS: AttendanceMemberFilters = {
  search: '',
  accountType: 'all',
  status: 'all',
  selection: 'all',
};

export const DEFAULT_ATTENDANCE_EVENT_FILTERS: AttendanceEventFilters = {
  search: '',
  type: 'all',
  status: 'all',
  dateFrom: '',
  dateTo: '',
  attendance: 'all',
};

export const DEFAULT_ATTENDANCE_STATISTICS: AttendanceStatistics = {
  total: 0,
  present: 0,
  absent: 0,
  excused: 0,
  percentage: 0,
};

export const DEFAULT_ATTENDANCE_DRAFT_STATISTICS: AttendanceDraftStatistics = {
  ...DEFAULT_ATTENDANCE_STATISTICS,
  unmarked: 0,
};

export const ATTENDANCE_EXPORT_COLUMNS: AttendanceExportColumn[] = [
  {
    id: 'firstName',
    label: 'Imię',
  },
  {
    id: 'lastName',
    label: 'Nazwisko',
  },
  {
    id: 'accountType',
    label: 'Typ użytkownika',
  },
  {
    id: 'status',
    label: 'Obecność',
  },
  {
    id: 'notes',
    label: 'Uwagi',
  },
];

export const DEFAULT_ATTENDANCE_EXPORT_OPTIONS: AttendanceExportOptions = {
  format: 'pdf',
  orientation: 'auto',
  title: 'Lista obecności',
  fields: ['firstName', 'lastName', 'accountType', 'status', 'notes'],
  includeDescription: true,
  includeStatistics: true,
  includeAuthor: true,
  includeEvent: true,
  includeSignature: true,
};

export const ATTENDANCE_LIMITS = {
  name: 120,
  description: 2000,
  notes: 500,
  members: 300,
} as const;

export function isAttendanceStatus(value: unknown): value is AttendanceStatus {
  return value === 'present' || value === 'absent' || value === 'excused';
}

export function isAttendanceDraftStatus(
  value: unknown
): value is AttendanceDraftStatus {
  return value === null || isAttendanceStatus(value);
}

export function isAttendanceWizardStep(
  value: unknown
): value is AttendanceWizardStep {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function isAttendanceWizardMode(
  value: unknown
): value is AttendanceWizardMode {
  return value === 'create' || value === 'createEvent' || value === 'edit';
}

export function isAttendanceMemberType(value: unknown): value is MemberType {
  return value === 'mdp' || value === 'osp' || value === 'osp_management';
}

export function isAttendanceMemberSelectionFilter(
  value: unknown
): value is AttendanceMemberSelectionFilter {
  return value === 'all' || value === 'selected' || value === 'unselected';
}

export function isAttendanceEventStatusFilter(
  value: unknown
): value is AttendanceEventStatusFilter {
  return (
    value === 'all' ||
    value === 'upcoming' ||
    value === 'ongoing' ||
    value === 'completed'
  );
}

export function isAttendanceEventListFilter(
  value: unknown
): value is AttendanceEventListFilter {
  return value === 'all' || value === 'withLists' || value === 'withoutLists';
}

export function isValidAttendanceId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    value === value.trim() &&
    !value.includes('/') &&
    value !== '.' &&
    value !== '..'
  );
}

export function getAttendanceDate(date = new Date()): string {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, '0');

  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function isValidAttendanceDate(value: string): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (year < 1900 || year > 2099) {
    return false;
  }

  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function formatAttendanceDate(value: string): string {
  if (!isValidAttendanceDate(value)) {
    return '—';
  }

  const [year, month, day] = value.split('-');

  return `${day}.${month}.${year}`;
}

export function formatAttendanceDateRange(
  startDate: string,
  endDate?: string
): string {
  if (!isValidAttendanceDate(startDate)) {
    return '—';
  }

  if (!endDate || !isValidAttendanceDate(endDate) || startDate === endDate) {
    return formatAttendanceDate(startDate);
  }

  return `${formatAttendanceDate(startDate)} – ${formatAttendanceDate(
    endDate
  )}`;
}

export function formatAttendanceTimestamp(
  value: Timestamp | null | undefined
): string {
  if (!value) {
    return '—';
  }

  const date = value.toDate();

  if (!Number.isFinite(date.getTime())) {
    return '—';
  }

  return date.toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
  });
}

export function normalizeAttendanceSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ');
}

export function matchesAttendanceSearch(
  value: string,
  search: string
): boolean {
  const normalizedSearch = normalizeAttendanceSearch(search);

  if (!normalizedSearch) {
    return true;
  }

  const normalizedValue = normalizeAttendanceSearch(value);

  return normalizedSearch
    .split(' ')
    .every((part) => normalizedValue.includes(part));
}

export function getAttendanceStatusLabel(
  status: AttendanceDraftStatus
): string {
  return status === null ? 'Nieoznaczony' : ATTENDANCE_STATUS_LABELS[status];
}

export function getAttendanceStatusColor(
  status: AttendanceDraftStatus
): string {
  return status === null ? '#94a3b8' : ATTENDANCE_STATUS_COLORS[status];
}

export function getAttendanceGroupLabel(accountType: MemberType): string {
  return ATTENDANCE_GROUP_LABELS[accountType];
}

export function getAttendanceGroupColor(accountType: MemberType): string {
  return ATTENDANCE_GROUP_COLORS[accountType];
}

export function getAttendanceWizardProgress(
  step: AttendanceWizardStep
): number {
  return Math.round((step / ATTENDANCE_WIZARD_STEPS.length) * 100);
}

export function getNextAttendanceWizardStep(
  step: AttendanceWizardStep
): AttendanceWizardStep {
  if (step === 1) return 2;
  if (step === 2) return 3;
  return 4;
}

export function getPreviousAttendanceWizardStep(
  step: AttendanceWizardStep
): AttendanceWizardStep {
  if (step === 4) return 3;
  if (step === 3) return 2;
  return 1;
}

export function createAttendanceFilters(): AttendanceFilters {
  return {
    ...DEFAULT_ATTENDANCE_FILTERS,
  };
}

export function createAttendanceMemberFilters(): AttendanceMemberFilters {
  return {
    ...DEFAULT_ATTENDANCE_MEMBER_FILTERS,
  };
}

export function createAttendanceEventFilters(): AttendanceEventFilters {
  return {
    ...DEFAULT_ATTENDANCE_EVENT_FILTERS,
  };
}

export function createAttendanceExportOptions(): AttendanceExportOptions {
  return {
    ...DEFAULT_ATTENDANCE_EXPORT_OPTIONS,
    fields: [...DEFAULT_ATTENDANCE_EXPORT_OPTIONS.fields],
  };
}

export function createAttendanceForm(
  entries: AttendanceDraftEntry[] = []
): AttendanceFormValues {
  return {
    name: '',
    date: getAttendanceDate(),
    description: '',
    eventId: null,
    entries: entries.map((entry) => ({
      ...entry,
    })),
  };
}

export function sortAttendanceMembers<
  T extends {
    memberId: string;
    firstName: string;
    lastName: string;
  }
>(entries: readonly T[]): T[] {
  return [...entries].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, 'pl') ||
      a.firstName.localeCompare(b.firstName, 'pl') ||
      a.memberId.localeCompare(b.memberId)
  );
}

export function getUniqueAttendanceDraftEntries(
  entries: readonly AttendanceDraftEntry[]
): AttendanceDraftEntry[] {
  const unique = new Map<string, AttendanceDraftEntry>();

  for (const entry of entries) {
    if (!isValidAttendanceId(entry.memberId)) {
      continue;
    }

    if (!unique.has(entry.memberId)) {
      unique.set(entry.memberId, {
        ...entry,
      });
    }
  }

  return sortAttendanceMembers([...unique.values()]);
}

export function getIncludedAttendanceEntries(
  entries: readonly AttendanceDraftEntry[]
): AttendanceDraftEntry[] {
  return entries.filter((entry) => entry.included);
}

export function getIncludedAttendanceMemberIds(
  entries: readonly AttendanceDraftEntry[]
): string[] {
  return [
    ...new Set(
      entries.filter((entry) => entry.included).map((entry) => entry.memberId)
    ),
  ];
}

export function getUnmarkedAttendanceEntries(
  entries: readonly AttendanceDraftEntry[]
): AttendanceDraftEntry[] {
  return entries.filter((entry) => entry.included && entry.status === null);
}

export function toAttendanceEvent(
  event: EventRecord,
  attendanceListCount = 0
): AttendanceEvent {
  return {
    id: event.id,
    title: event.name,
    date: event.startDate,
    endDate: event.endDate,
    startTime: event.startTime,
    endTime: event.endTime,
    allDay: event.allDay,
    description: event.description,
    location: event.location,
    type: event.type,
    participantIds: [...event.participantIds],
    participants: event.participants.map((participant) => ({
      ...participant,
    })),
    publicationStatus: event.publicationStatus,
    attendanceListCount: Math.max(
      0,
      Math.trunc(Number.isFinite(attendanceListCount) ? attendanceListCount : 0)
    ),
  };
}

export function getAttendanceListsForEvent(
  lists: readonly AttendanceList[],
  eventId: string
): AttendanceList[] {
  return sortAttendanceLists(lists.filter((list) => list.eventId === eventId));
}

export function getAttendanceEventListCount(
  lists: readonly AttendanceList[],
  eventId: string
): number {
  return lists.filter((list) => list.eventId === eventId).length;
}

export function buildAttendanceEventListCounts(
  lists: readonly AttendanceList[]
): Map<string, number> {
  const counts = new Map<string, number>();

  for (const list of lists) {
    if (!list.eventId) {
      continue;
    }

    counts.set(list.eventId, (counts.get(list.eventId) ?? 0) + 1);
  }

  return counts;
}

export function buildAttendanceEvents(
  events: readonly EventRecord[],
  lists: readonly AttendanceList[] = []
): AttendanceEvent[] {
  const counts = buildAttendanceEventListCounts(lists);

  return events
    .filter((event) => event.publicationStatus === 'published')
    .map((event) => toAttendanceEvent(event, counts.get(event.id) ?? 0))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'pl')
    );
}

export function getAttendanceEventParticipantIds(
  event: AttendanceEvent
): string[] {
  return [
    ...new Set(
      (
        event.participantIds ??
        event.participants?.map((participant) => participant.memberId) ??
        []
      ).filter(isValidAttendanceId)
    ),
  ];
}

export function createAttendanceEntriesFromEvent(
  event: AttendanceEvent,
  availableEntries: readonly AttendanceDraftEntry[] = []
): AttendanceDraftEntry[] {
  const participantIds = new Set(getAttendanceEventParticipantIds(event));

  const entries = new Map<string, AttendanceDraftEntry>();

  for (const entry of getUniqueAttendanceDraftEntries(availableEntries)) {
    entries.set(entry.memberId, {
      ...entry,
      included: participantIds.has(entry.memberId),
      status: null,
      notes: '',
    });
  }

  for (const participant of event.participants ?? []) {
    if (
      !isValidAttendanceId(participant.memberId) ||
      !isAttendanceMemberType(participant.accountType) ||
      entries.has(participant.memberId) ||
      !participantIds.has(participant.memberId)
    ) {
      continue;
    }

    entries.set(participant.memberId, {
      memberId: participant.memberId,
      firstName: participant.firstName,
      lastName: participant.lastName,
      accountType: participant.accountType,
      photoURL: null,
      included: true,
      status: null,
      notes: '',
    });
  }

  return sortAttendanceMembers([...entries.values()]);
}

export function createAttendanceFormFromEvent(
  event: AttendanceEvent,
  availableEntries: readonly AttendanceDraftEntry[] = []
): AttendanceFormValues {
  return {
    name: event.title.slice(0, ATTENDANCE_LIMITS.name),
    date: isValidAttendanceDate(event.date) ? event.date : getAttendanceDate(),
    description: (event.description ?? '').slice(
      0,
      ATTENDANCE_LIMITS.description
    ),
    eventId: event.id,
    entries: createAttendanceEntriesFromEvent(event, availableEntries),
  };
}

export function setAttendanceFormEvent(
  values: AttendanceFormValues,
  event: AttendanceEvent | null
): AttendanceFormValues {
  return {
    ...values,
    eventId: event?.id ?? null,
  };
}

export function attendanceToForm(
  list: AttendanceList,
  availableEntries: readonly AttendanceDraftEntry[] = []
): AttendanceFormValues {
  const entries = new Map<string, AttendanceDraftEntry>();

  for (const entry of getUniqueAttendanceDraftEntries(availableEntries)) {
    entries.set(entry.memberId, {
      ...entry,
      included: false,
      status: null,
      notes: '',
    });
  }

  for (const entry of list.entries) {
    const availableEntry = entries.get(entry.memberId);

    entries.set(entry.memberId, {
      memberId: entry.memberId,
      firstName: entry.firstName,
      lastName: entry.lastName,
      accountType: entry.accountType,
      photoURL: availableEntry?.photoURL ?? null,
      included: true,
      status: entry.status,
      notes: entry.notes,
    });
  }

  return {
    name: list.name,
    date: list.date,
    description: list.description,
    eventId: list.eventId,
    entries: sortAttendanceMembers([...entries.values()]),
  };
}

export function setAttendanceMemberIncluded(
  entries: readonly AttendanceDraftEntry[],
  memberId: string,
  included: boolean
): AttendanceDraftEntry[] {
  return entries.map((entry) =>
    entry.memberId === memberId
      ? {
          ...entry,
          included,
        }
      : entry
  );
}

export function toggleAttendanceMember(
  entries: readonly AttendanceDraftEntry[],
  memberId: string
): AttendanceDraftEntry[] {
  return entries.map((entry) =>
    entry.memberId === memberId
      ? {
          ...entry,
          included: !entry.included,
        }
      : entry
  );
}

export function setAttendanceMembersIncluded(
  entries: readonly AttendanceDraftEntry[],
  memberIds: readonly string[],
  included: boolean
): AttendanceDraftEntry[] {
  const ids = new Set(memberIds);

  return entries.map((entry) =>
    ids.has(entry.memberId)
      ? {
          ...entry,
          included,
        }
      : entry
  );
}

export function setAttendanceGroupIncluded(
  entries: readonly AttendanceDraftEntry[],
  accountType: MemberType,
  included: boolean
): AttendanceDraftEntry[] {
  return entries.map((entry) =>
    entry.accountType === accountType
      ? {
          ...entry,
          included,
        }
      : entry
  );
}

export function setAllAttendanceMembersIncluded(
  entries: readonly AttendanceDraftEntry[],
  included: boolean
): AttendanceDraftEntry[] {
  return entries.map((entry) => ({
    ...entry,
    included,
  }));
}

export function setAttendanceMemberStatus(
  entries: readonly AttendanceDraftEntry[],
  memberId: string,
  status: AttendanceDraftStatus
): AttendanceDraftEntry[] {
  if (!isAttendanceDraftStatus(status)) {
    return [...entries];
  }

  return entries.map((entry) =>
    entry.memberId === memberId && entry.included
      ? {
          ...entry,
          status,
        }
      : entry
  );
}

export function setAttendanceMembersStatus(
  entries: readonly AttendanceDraftEntry[],
  memberIds: readonly string[],
  status: AttendanceDraftStatus
): AttendanceDraftEntry[] {
  if (!isAttendanceDraftStatus(status)) {
    return [...entries];
  }

  const ids = new Set(memberIds);

  return entries.map((entry) =>
    entry.included && ids.has(entry.memberId)
      ? {
          ...entry,
          status,
        }
      : entry
  );
}

export function setAllAttendanceMembersStatus(
  entries: readonly AttendanceDraftEntry[],
  status: AttendanceDraftStatus
): AttendanceDraftEntry[] {
  if (!isAttendanceDraftStatus(status)) {
    return [...entries];
  }

  return entries.map((entry) =>
    entry.included
      ? {
          ...entry,
          status,
        }
      : entry
  );
}

export function setAttendanceMemberNotes(
  entries: readonly AttendanceDraftEntry[],
  memberId: string,
  notes: string
): AttendanceDraftEntry[] {
  return entries.map((entry) =>
    entry.memberId === memberId
      ? {
          ...entry,
          notes: notes.slice(0, ATTENDANCE_LIMITS.notes),
        }
      : entry
  );
}

export function calculateAttendanceStatistics(
  entries: readonly AttendanceEntry[]
): AttendanceStatistics {
  const total = entries.length;

  const present = entries.filter((entry) => entry.status === 'present').length;

  const absent = entries.filter((entry) => entry.status === 'absent').length;

  const excused = entries.filter((entry) => entry.status === 'excused').length;

  return {
    total,
    present,
    absent,
    excused,
    percentage: total > 0 ? Math.round((present / total) * 1000) / 10 : 0,
  };
}

export function calculateAttendanceDraftStatistics(
  entries: readonly AttendanceDraftEntry[]
): AttendanceDraftStatistics {
  const included = entries.filter((entry) => entry.included);

  const total = included.length;

  const present = included.filter((entry) => entry.status === 'present').length;

  const absent = included.filter((entry) => entry.status === 'absent').length;

  const excused = included.filter((entry) => entry.status === 'excused').length;

  const unmarked = included.filter(
    (entry) => !isAttendanceStatus(entry.status)
  ).length;

  return {
    total,
    present,
    absent,
    excused,
    unmarked,
    percentage: total > 0 ? Math.round((present / total) * 1000) / 10 : 0,
  };
}

export function calculateAttendanceGroupStatistics(
  entries: readonly AttendanceDraftEntry[]
): AttendanceGroupStatistics[] {
  return ATTENDANCE_GROUPS.map((accountType) => ({
    accountType,
    label: ATTENDANCE_GROUP_LABELS[accountType],
    color: ATTENDANCE_GROUP_COLORS[accountType],
    ...calculateAttendanceDraftStatistics(
      entries.filter((entry) => entry.accountType === accountType)
    ),
  }));
}

export function calculateSavedAttendanceGroupStatistics(
  entries: readonly AttendanceEntry[]
): AttendanceGroupStatistics[] {
  return ATTENDANCE_GROUPS.map((accountType) => ({
    accountType,
    label: ATTENDANCE_GROUP_LABELS[accountType],
    color: ATTENDANCE_GROUP_COLORS[accountType],
    ...calculateAttendanceStatistics(
      entries.filter((entry) => entry.accountType === accountType)
    ),
    unmarked: 0,
  }));
}

export function calculateAttendanceMarkingProgress(
  entries: readonly AttendanceDraftEntry[]
): number {
  const statistics = calculateAttendanceDraftStatistics(entries);

  if (statistics.total === 0) {
    return 0;
  }

  return Math.round(
    ((statistics.total - statistics.unmarked) / statistics.total) * 100
  );
}

export function filterAttendanceDraftEntries(
  entries: readonly AttendanceDraftEntry[],
  filters: AttendanceMemberFilters = DEFAULT_ATTENDANCE_MEMBER_FILTERS,
  includedOnly = false
): AttendanceDraftEntry[] {
  const selection = filters.selection ?? 'all';

  return sortAttendanceMembers(
    entries.filter((entry) => {
      if (includedOnly && !entry.included) {
        return false;
      }

      if (
        filters.accountType !== 'all' &&
        entry.accountType !== filters.accountType
      ) {
        return false;
      }

      if (selection === 'selected' && !entry.included) {
        return false;
      }

      if (selection === 'unselected' && entry.included) {
        return false;
      }

      if (filters.status === 'unmarked' && entry.status !== null) {
        return false;
      }

      if (
        filters.status !== 'all' &&
        filters.status !== 'unmarked' &&
        entry.status !== filters.status
      ) {
        return false;
      }

      const searchable = [
        entry.firstName,
        entry.lastName,
        ATTENDANCE_GROUP_LABELS[entry.accountType],
      ].join(' ');

      return matchesAttendanceSearch(searchable, filters.search);
    })
  );
}

export function filterAttendanceEntries(
  entries: readonly AttendanceEntry[],
  filters: AttendanceMemberFilters = DEFAULT_ATTENDANCE_MEMBER_FILTERS
): AttendanceEntry[] {
  return sortAttendanceMembers(
    entries.filter((entry) => {
      if (
        filters.accountType !== 'all' &&
        entry.accountType !== filters.accountType
      ) {
        return false;
      }

      if (filters.status === 'unmarked') {
        return false;
      }

      if (filters.status !== 'all' && entry.status !== filters.status) {
        return false;
      }

      const searchable = [
        entry.firstName,
        entry.lastName,
        ATTENDANCE_GROUP_LABELS[entry.accountType],
        entry.notes,
      ].join(' ');

      return matchesAttendanceSearch(searchable, filters.search);
    })
  );
}

export function sortAttendanceLists(
  lists: readonly AttendanceList[]
): AttendanceList[] {
  return [...lists].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.createdAt.toMillis() - a.createdAt.toMillis() ||
      a.name.localeCompare(b.name, 'pl') ||
      a.id.localeCompare(b.id)
  );
}

export function filterAttendanceLists(
  lists: readonly AttendanceList[],
  filters: AttendanceFilters = DEFAULT_ATTENDANCE_FILTERS
): AttendanceList[] {
  return sortAttendanceLists(
    lists.filter((list) => {
      if (filters.dateFrom && list.date < filters.dateFrom) {
        return false;
      }

      if (filters.dateTo && list.date > filters.dateTo) {
        return false;
      }

      if (filters.authorId !== 'all' && list.createdBy !== filters.authorId) {
        return false;
      }

      if (filters.eventId === 'linked' && !list.eventId) {
        return false;
      }

      if (filters.eventId === 'unlinked' && list.eventId) {
        return false;
      }

      if (
        filters.eventId !== 'all' &&
        filters.eventId !== 'linked' &&
        filters.eventId !== 'unlinked' &&
        list.eventId !== filters.eventId
      ) {
        return false;
      }

      const searchable = [
        list.name,
        list.description,
        list.eventName ?? '',
        list.createdByName,
        list.date,
        formatAttendanceDate(list.date),
      ].join(' ');

      return matchesAttendanceSearch(searchable, filters.search);
    })
  );
}

export function getAttendanceEventStatus(
  event: AttendanceEvent,
  today = getAttendanceDate()
): Exclude<AttendanceEventStatusFilter, 'all'> {
  const endDate = event.endDate ?? event.date;

  if (event.date > today) {
    return 'upcoming';
  }

  if (endDate < today) {
    return 'completed';
  }

  return 'ongoing';
}

export function filterAttendanceEvents(
  events: readonly AttendanceEvent[],
  filters: AttendanceEventFilters = DEFAULT_ATTENDANCE_EVENT_FILTERS,
  today = getAttendanceDate()
): AttendanceEvent[] {
  return events
    .filter((event) => {
      if (event.publicationStatus && event.publicationStatus !== 'published') {
        return false;
      }

      if (filters.type !== 'all' && event.type !== filters.type) {
        return false;
      }

      if (
        filters.status !== 'all' &&
        getAttendanceEventStatus(event, today) !== filters.status
      ) {
        return false;
      }

      const endDate = event.endDate ?? event.date;

      if (filters.dateFrom && endDate < filters.dateFrom) {
        return false;
      }

      if (filters.dateTo && event.date > filters.dateTo) {
        return false;
      }

      const count = event.attendanceListCount;

      if (
        filters.attendance === 'withLists' &&
        (count === undefined || count === 0)
      ) {
        return false;
      }

      if (filters.attendance === 'withoutLists' && count !== 0) {
        return false;
      }

      const searchable = [
        event.title,
        event.description ?? '',
        event.location ?? '',
        event.date,
        formatAttendanceDate(event.date),
      ].join(' ');

      return matchesAttendanceSearch(searchable, filters.search);
    })
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'pl')
    );
}

export function hasAttendanceFilters(filters: AttendanceFilters): boolean {
  return (
    Boolean(filters.search.trim()) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    filters.authorId !== 'all' ||
    filters.eventId !== 'all'
  );
}

export function hasAttendanceMemberFilters(
  filters: AttendanceMemberFilters
): boolean {
  return (
    Boolean(filters.search.trim()) ||
    filters.accountType !== 'all' ||
    filters.status !== 'all' ||
    (filters.selection ?? 'all') !== 'all'
  );
}

export function hasAttendanceEventFilters(
  filters: AttendanceEventFilters
): boolean {
  return (
    Boolean(filters.search.trim()) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    filters.type !== 'all' ||
    filters.status !== 'all' ||
    filters.attendance !== 'all'
  );
}

export function createAttendanceValidationResult(
  errors: AttendanceFormErrors = {}
): AttendanceValidationResult {
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateAttendanceDetails(
  values: AttendanceFormValues,
  requireEvent = false
): AttendanceValidationResult {
  const errors: AttendanceFormErrors = {};

  const name = values.name.trim();

  if (name.length < 2) {
    errors.name = 'Wprowadź nazwę listy obecności.';
  } else if (name.length > ATTENDANCE_LIMITS.name) {
    errors.name = 'Nazwa listy jest zbyt długa.';
  }

  if (!isValidAttendanceDate(values.date)) {
    errors.date = 'Wybierz prawidłową datę.';
  }

  if (values.description.trim().length > ATTENDANCE_LIMITS.description) {
    errors.description = 'Opis jest zbyt długi.';
  }

  if (requireEvent && !values.eventId) {
    errors.eventId = 'Wybierz powiązane wydarzenie.';
  } else if (values.eventId !== null && !isValidAttendanceId(values.eventId)) {
    errors.eventId = 'Wybrano nieprawidłowe wydarzenie.';
  }

  return createAttendanceValidationResult(errors);
}

export function validateAttendanceParticipants(
  values: AttendanceFormValues
): AttendanceValidationResult {
  const errors: AttendanceFormErrors = {};

  const included = getIncludedAttendanceEntries(values.entries);

  if (included.length === 0) {
    errors.entries = 'Wybierz przynajmniej jednego członka.';
  } else if (included.length > ATTENDANCE_LIMITS.members) {
    errors.entries = `Lista może zawierać maksymalnie ${ATTENDANCE_LIMITS.members} członków.`;
  } else if (included.some((entry) => !isValidAttendanceId(entry.memberId))) {
    errors.entries = 'Lista zawiera nieprawidłowego członka.';
  } else if (
    new Set(included.map((entry) => entry.memberId)).size !== included.length
  ) {
    errors.entries = 'Lista zawiera powtarzających się członków.';
  } else if (
    included.some((entry) => !isAttendanceMemberType(entry.accountType))
  ) {
    errors.entries = 'Lista zawiera nieprawidłową grupę członka.';
  } else if (
    included.some((entry) => !entry.firstName.trim() || !entry.lastName.trim())
  ) {
    errors.entries = 'Lista zawiera niekompletne dane członka.';
  }

  return createAttendanceValidationResult(errors);
}

export function validateAttendanceMarking(
  values: AttendanceFormValues
): AttendanceValidationResult {
  const participantsValidation = validateAttendanceParticipants(values);

  if (!participantsValidation.valid) {
    return participantsValidation;
  }

  const errors: AttendanceFormErrors = {};

  const included = getIncludedAttendanceEntries(values.entries);

  if (included.some((entry) => !isAttendanceStatus(entry.status))) {
    errors.entries = 'Oznacz obecność wszystkich wybranych członków.';
  } else if (
    included.some(
      (entry) => entry.notes.trim().length > ATTENDANCE_LIMITS.notes
    )
  ) {
    errors.entries = 'Uwagi jednego z członków są zbyt długie.';
  }

  return createAttendanceValidationResult(errors);
}

export function validateAttendanceWizardStep(
  values: AttendanceFormValues,
  step: AttendanceWizardStep,
  requireEvent = false
): AttendanceValidationResult {
  if (step === 1) {
    return validateAttendanceDetails(values, requireEvent);
  }

  if (step === 2) {
    return validateAttendanceParticipants(values);
  }

  if (step === 3) {
    return validateAttendanceMarking(values);
  }

  return validateAttendanceForm(values, requireEvent);
}

export function validateAttendanceForm(
  values: AttendanceFormValues,
  requireEvent = false
): AttendanceValidationResult {
  const detailsValidation = validateAttendanceDetails(values, requireEvent);

  const markingValidation = validateAttendanceMarking(values);

  return createAttendanceValidationResult({
    ...detailsValidation.errors,
    ...markingValidation.errors,
  });
}

export function getAttendanceValidationMessage(
  validation: AttendanceValidationResult
): string {
  return validation.valid
    ? ''
    : Object.values(validation.errors)[0] || 'Formularz zawiera błędy.';
}

export function toAttendanceEntries(
  entries: readonly AttendanceDraftEntry[]
): AttendanceEntry[] {
  return entries
    .filter((entry) => entry.included)
    .map((entry) => {
      if (!isAttendanceStatus(entry.status)) {
        throw new Error('Nie oznaczono obecności wszystkich członków.');
      }

      return {
        memberId: entry.memberId,
        firstName: entry.firstName,
        lastName: entry.lastName,
        accountType: entry.accountType,
        status: entry.status,
        notes: entry.notes.trim(),
      };
    });
}

export function toAttendanceInput(
  values: AttendanceFormValues,
  requireEvent = false
): CreateAttendanceInput {
  const validation = validateAttendanceForm(values, requireEvent);

  if (!validation.valid) {
    throw new Error(getAttendanceValidationMessage(validation));
  }

  return {
    name: values.name.trim(),
    date: values.date,
    description: values.description.trim(),
    eventId: values.eventId,
    entries: toAttendanceEntries(values.entries),
  };
}

export function toUpdateAttendanceInput(
  id: string,
  values: AttendanceFormValues,
  requireEvent = false
): UpdateAttendanceInput {
  if (!isValidAttendanceId(id)) {
    throw new Error('Nieprawidłowy identyfikator listy obecności.');
  }

  return {
    id,
    ...toAttendanceInput(values, requireEvent),
  };
}

export function areAttendanceFormsEqual(
  first: AttendanceFormValues,
  second: AttendanceFormValues
): boolean {
  if (
    first.name !== second.name ||
    first.date !== second.date ||
    first.description !== second.description ||
    first.eventId !== second.eventId
  ) {
    return false;
  }

  const firstEntries = getIncludedAttendanceEntries(first.entries).sort(
    (a, b) => a.memberId.localeCompare(b.memberId)
  );

  const secondEntries = getIncludedAttendanceEntries(second.entries).sort(
    (a, b) => a.memberId.localeCompare(b.memberId)
  );

  if (firstEntries.length !== secondEntries.length) {
    return false;
  }

  return firstEntries.every((entry, index) => {
    const other = secondEntries[index];

    return (
      entry.memberId === other.memberId &&
      entry.firstName === other.firstName &&
      entry.lastName === other.lastName &&
      entry.accountType === other.accountType &&
      entry.status === other.status &&
      entry.notes === other.notes
    );
  });
}

export function cloneAttendanceForm(
  values: AttendanceFormValues
): AttendanceFormValues {
  return {
    ...values,
    entries: values.entries.map((entry) => ({
      ...entry,
    })),
  };
}

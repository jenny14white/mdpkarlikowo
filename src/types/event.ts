import { Timestamp } from 'firebase/firestore';
import type { MemberType } from './member';

export type EventType =
  | 'exercise'
  | 'meeting'
  | 'competition'
  | 'training'
  | 'test'
  | 'celebration'
  | 'camp'
  | 'other';

export type EventPublicationStatus = 'draft' | 'published' | 'cancelled';

export type EventStatus =
  | 'planned'
  | 'upcoming'
  | 'ongoing'
  | 'completed'
  | 'cancelled';

export type EventTab = 'all' | 'upcoming' | 'completed' | 'mine';

export type EventMode = 'list' | 'create' | 'edit';

export type EventWizardStep = 1 | 2 | 3;

export type EventAudienceGroup = MemberType;

export interface EventAudience {
  wholeUnit: boolean;
  accountTypes: EventAudienceGroup[];
  userIds: string[];
}

export interface EventAudienceUser {
  id: string;
  accountType: string;
}

export interface EventAudienceGroupDefinition {
  value: EventAudienceGroup;
  label: string;
  description: string;
}

export interface EventTypeDefinition {
  label: string;
  description: string;
  color: string;
  icon: string;
}

export interface EventParticipant {
  memberId: string;
  firstName: string;
  lastName: string;
  accountType: MemberType;
}

export interface EventAuthor {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
}

export interface EventDocument {
  name: string;
  type: EventType;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  location: string;
  description: string;
  audience?: EventAudience;
  declarationsEnabled?: boolean;
  declarationsCloseAt?: Timestamp | null;
  participantIds: string[];
  participants: EventParticipant[];
  publicationStatus: EventPublicationStatus;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: Timestamp | null;
  cancelledBy: string | null;
  cancelledByName: string | null;
  cancelledAt: Timestamp | null;
  cancellationReason: string | null;
}

export interface EventRecord extends EventDocument {
  id: string;
}

export interface EventFormValues {
  name: string;
  type: EventType;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  description: string;
  audience: EventAudience;
  declarationsEnabled: boolean;
  participantIds: string[];
}

export interface CreateEventInput extends EventFormValues {
  publicationStatus: 'draft' | 'published';
}

export interface UpdateEventInput extends CreateEventInput {
  id: string;
}

export interface EventFilters {
  search: string;
  type: 'all' | EventType;
  location: string;
  status: 'all' | EventStatus;
  dateFrom: string;
  dateTo: string;
  authorId: string;
  accountType: 'all' | MemberType;
}

export interface EventParticipantFilters {
  search: string;
  accountType: 'all' | MemberType;
  selection: 'all' | 'selected' | 'unselected';
}

export interface EventStatistics {
  total: number;
  upcoming: number;
  completed: number;
}

export const EVENT_LIMITS = {
  name: 120,
  location: 200,
  description: 3000,
  participants: 300,
  audienceUsers: 300,
  cancellationReason: 1000,
} as const;

export const EVENT_AUDIENCE_GROUPS: EventAudienceGroup[] = [
  'mdp',
  'osp',
  'osp_management',
];

export const EVENT_AUDIENCE_GROUP_LABELS: Record<EventAudienceGroup, string> = {
  mdp: 'Druhowie MDP',
  osp: 'Druhowie OSP',
  osp_management: 'Druhowie OSP Zarządzający',
};

export const EVENT_AUDIENCE_GROUP_OPTIONS: EventAudienceGroupDefinition[] = [
  {
    value: 'mdp',
    label: 'Druhowie MDP',
    description: 'Wszyscy członkowie Młodzieżowej Drużyny Pożarniczej',
  },
  {
    value: 'osp',
    label: 'Druhowie OSP',
    description: 'Wszyscy druhowie Ochotniczej Straży Pożarnej',
  },
  {
    value: 'osp_management',
    label: 'Druhowie OSP Zarządzający',
    description: 'Wszyscy druhowie posiadający konto OSP Zarządzający',
  },
];

export const DEFAULT_EVENT_AUDIENCE: EventAudience = {
  wholeUnit: false,
  accountTypes: [],
  userIds: [],
};

export const EVENT_TYPES: Record<EventType, EventTypeDefinition> = {
  exercise: {
    label: 'Ćwiczenie',
    description: 'Treningi i ćwiczenia praktyczne',
    color: '#ff3028',
    icon: 'flame',
  },
  meeting: {
    label: 'Zebranie',
    description: 'Spotkania i zebrania drużyny',
    color: '#f97316',
    icon: 'users',
  },
  competition: {
    label: 'Zawody',
    description: 'Zawody i konkursy',
    color: '#a855f7',
    icon: 'trophy',
  },
  training: {
    label: 'Szkolenie',
    description: 'Szkolenia i kursy',
    color: '#3b82f6',
    icon: 'graduation-cap',
  },
  test: {
    label: 'Próba',
    description: 'Próby i egzaminy',
    color: '#eab308',
    icon: 'clipboard-check',
  },
  celebration: {
    label: 'Wydarzenie',
    description: 'Wydarzenia okolicznościowe',
    color: '#22c55e',
    icon: 'calendar-days',
  },
  camp: {
    label: 'Obóz',
    description: 'Obozy i wyjazdy',
    color: '#14b8a6',
    icon: 'tent',
  },
  other: {
    label: 'Inne',
    description: 'Pozostałe aktywności',
    color: '#94a3b8',
    icon: 'calendar',
  },
};

export const EVENT_TYPE_LABELS = Object.fromEntries(
  Object.entries(EVENT_TYPES).map(([key, value]) => [key, value.label])
) as Record<EventType, string>;

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  planned: 'Planowane',
  upcoming: 'Nadchodzące',
  ongoing: 'W trakcie',
  completed: 'Zakończone',
  cancelled: 'Odwołane',
};

export const EVENT_STATUS_COLORS: Record<EventStatus, string> = {
  planned: '#94a3b8',
  upcoming: '#22c55e',
  ongoing: '#3b82f6',
  completed: '#eab308',
  cancelled: '#ef4444',
};

export const EVENT_TYPE_OPTIONS = Object.entries(EVENT_TYPES).map(
  ([value, definition]) => ({
    value,
    label: definition.label,
  })
);

export const EVENT_STATUS_OPTIONS = [
  { value: 'all', label: 'Wszystkie statusy' },
  ...Object.entries(EVENT_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

export const EVENT_ACCOUNT_TYPE_OPTIONS = [
  { value: 'all', label: 'Wszystkie grupy' },
  { value: 'mdp', label: 'Druh MDP' },
  { value: 'osp', label: 'Druh OSP' },
  {
    value: 'osp_management',
    label: 'Druh OSP Zarządzający',
  },
];

export const EVENT_TABS: {
  value: EventTab;
  label: string;
}[] = [
  { value: 'all', label: 'Wszystkie' },
  { value: 'upcoming', label: 'Nadchodzące' },
  { value: 'completed', label: 'Zakończone' },
  { value: 'mine', label: 'Moje' },
];

export const EVENT_WIZARD_STEPS = [
  {
    id: 1,
    title: 'Dane wydarzenia',
    description: 'Podstawowe informacje',
  },
  {
    id: 2,
    title: 'Wybieranie odbiorców',
    description: 'Grupy i spersonalizowani odbiorcy',
  },
  {
    id: 3,
    title: 'Podsumowanie',
    description: 'Sprawdzenie i zapis',
  },
] as const;

export const DEFAULT_EVENT_FILTERS: EventFilters = {
  search: '',
  type: 'all',
  location: 'all',
  status: 'all',
  dateFrom: '',
  dateTo: '',
  authorId: 'all',
  accountType: 'all',
};

export const DEFAULT_EVENT_PARTICIPANT_FILTERS: EventParticipantFilters = {
  search: '',
  accountType: 'all',
  selection: 'all',
};

export const DEFAULT_EVENT_STATISTICS: EventStatistics = {
  total: 0,
  upcoming: 0,
  completed: 0,
};

export function isEventAudienceGroup(
  value: unknown
): value is EventAudienceGroup {
  return value === 'mdp' || value === 'osp' || value === 'osp_management';
}

export function isValidEventUserId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    value.trim() === value &&
    !value.includes('/') &&
    value !== '.' &&
    value !== '..'
  );
}

export function createEventAudience(): EventAudience {
  return {
    wholeUnit: false,
    accountTypes: [],
    userIds: [],
  };
}

export function isEventAudience(value: unknown): value is EventAudience {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const audience = value as Record<string, unknown>;

  if (
    typeof audience.wholeUnit !== 'boolean' ||
    !Array.isArray(audience.accountTypes) ||
    !Array.isArray(audience.userIds)
  ) {
    return false;
  }

  if (
    !audience.accountTypes.every(isEventAudienceGroup) ||
    !audience.userIds.every(isValidEventUserId)
  ) {
    return false;
  }

  if (
    new Set(audience.accountTypes).size !== audience.accountTypes.length ||
    new Set(audience.userIds).size !== audience.userIds.length
  ) {
    return false;
  }

  if (
    audience.accountTypes.length > EVENT_AUDIENCE_GROUPS.length ||
    audience.userIds.length > EVENT_LIMITS.audienceUsers
  ) {
    return false;
  }

  const accountTypes = audience.accountTypes;
  const allGroupsSelected = EVENT_AUDIENCE_GROUPS.every((group) =>
    accountTypes.includes(group)
  );

  return audience.wholeUnit === allGroupsSelected;
}

export function normalizeEventAudience(audience: EventAudience): EventAudience {
  const accountTypes = EVENT_AUDIENCE_GROUPS.filter(
    (group) => audience.wholeUnit || audience.accountTypes.includes(group)
  );

  const userIds = Array.from(
    new Set(audience.userIds.filter(isValidEventUserId))
  );

  return {
    wholeUnit: accountTypes.length === EVENT_AUDIENCE_GROUPS.length,
    accountTypes,
    userIds,
  };
}

export function getEventAudience(
  event: Pick<EventDocument, 'audience' | 'participantIds'>
): EventAudience {
  if (event.audience !== undefined) {
    if (!isEventAudience(event.audience)) {
      return createEventAudience();
    }

    return {
      wholeUnit: event.audience.wholeUnit,
      accountTypes: [...event.audience.accountTypes],
      userIds: [...event.audience.userIds],
    };
  }

  return {
    wholeUnit: false,
    accountTypes: [],
    userIds: Array.from(
      new Set(event.participantIds.filter(isValidEventUserId))
    ),
  };
}

export function setEventAudienceWholeUnit(
  audience: EventAudience,
  selected: boolean
): EventAudience {
  return {
    wholeUnit: selected,
    accountTypes: selected ? [...EVENT_AUDIENCE_GROUPS] : [],
    userIds: [...audience.userIds],
  };
}

export function setEventAudienceGroup(
  audience: EventAudience,
  group: EventAudienceGroup,
  selected: boolean
): EventAudience {
  const accountTypes = EVENT_AUDIENCE_GROUPS.filter((item) =>
    item === group ? selected : audience.accountTypes.includes(item)
  );

  return {
    wholeUnit: accountTypes.length === EVENT_AUDIENCE_GROUPS.length,
    accountTypes,
    userIds: [...audience.userIds],
  };
}

export function toggleEventAudienceGroup(
  audience: EventAudience,
  group: EventAudienceGroup
): EventAudience {
  return setEventAudienceGroup(
    audience,
    group,
    !audience.accountTypes.includes(group)
  );
}

export function setEventAudienceUser(
  audience: EventAudience,
  userId: string,
  selected: boolean
): EventAudience {
  if (!isValidEventUserId(userId)) {
    return audience;
  }

  const userIds = selected
    ? Array.from(new Set([...audience.userIds, userId]))
    : audience.userIds.filter((id) => id !== userId);

  if (userIds.length > EVENT_LIMITS.audienceUsers) {
    return audience;
  }

  return {
    wholeUnit: audience.wholeUnit,
    accountTypes: [...audience.accountTypes],
    userIds,
  };
}

export function toggleEventAudienceUser(
  audience: EventAudience,
  userId: string
): EventAudience {
  return setEventAudienceUser(
    audience,
    userId,
    !audience.userIds.includes(userId)
  );
}

export function clearEventAudienceUsers(
  audience: EventAudience
): EventAudience {
  return {
    wholeUnit: audience.wholeUnit,
    accountTypes: [...audience.accountTypes],
    userIds: [],
  };
}

export function hasEventAudience(audience: EventAudience): boolean {
  return (
    audience.wholeUnit ||
    audience.accountTypes.length > 0 ||
    audience.userIds.length > 0
  );
}

export function isEventAudienceUser(
  audience: EventAudience,
  user: EventAudienceUser
): boolean {
  if (!isValidEventUserId(user.id)) {
    return false;
  }

  if (audience.wholeUnit) {
    return true;
  }

  if (audience.userIds.includes(user.id)) {
    return true;
  }

  return (
    isEventAudienceGroup(user.accountType) &&
    audience.accountTypes.includes(user.accountType)
  );
}

export function resolveEventAudienceUserIds(
  audience: EventAudience,
  users: readonly EventAudienceUser[]
): string[] {
  return Array.from(
    new Set(
      users
        .filter((user) => isEventAudienceUser(audience, user))
        .map((user) => user.id)
    )
  );
}

export function getEventAudienceLabels(audience: EventAudience): string[] {
  if (audience.wholeUnit) {
    return ['Cała jednostka'];
  }

  const labels = EVENT_AUDIENCE_GROUPS.filter((group) =>
    audience.accountTypes.includes(group)
  ).map((group) => EVENT_AUDIENCE_GROUP_LABELS[group]);

  if (audience.userIds.length > 0) {
    labels.push(`Spersonalizowani odbiorcy (${audience.userIds.length})`);
  }

  return labels;
}

export function getEventAudienceLabel(audience: EventAudience): string {
  const labels = getEventAudienceLabels(audience);

  return labels.length > 0 ? labels.join(', ') : 'Nie wybrano odbiorców';
}

export function isWholeUnitEvent(
  event: Pick<EventDocument, 'audience' | 'participantIds'>
): boolean {
  return getEventAudience(event).wholeUnit;
}

export function isEventAssignedToUser(
  event: Pick<EventDocument, 'audience' | 'participantIds' | 'createdBy'>,
  user: EventAudienceUser
): boolean {
  if (!isValidEventUserId(user.id)) {
    return false;
  }

  if (event.createdBy === user.id) {
    return true;
  }

  return isEventAudienceUser(getEventAudience(event), user);
}

export function isEventVisibleInPersonalCalendar(
  event: Pick<
    EventDocument,
    'audience' | 'participantIds' | 'createdBy' | 'publicationStatus'
  >,
  user: EventAudienceUser
): boolean {
  return (
    event.publicationStatus === 'published' &&
    isEventAssignedToUser(event, user)
  );
}

export function isEventVisibleInUnitCalendar(
  event: Pick<
    EventDocument,
    'audience' | 'participantIds' | 'publicationStatus'
  >
): boolean {
  return event.publicationStatus === 'published' && isWholeUnitEvent(event);
}

export function areEventAudiencesEqual(
  first: EventAudience,
  second: EventAudience
): boolean {
  const a = normalizeEventAudience(first);
  const b = normalizeEventAudience(second);

  return (
    a.wholeUnit === b.wholeUnit &&
    a.accountTypes.length === b.accountTypes.length &&
    a.userIds.length === b.userIds.length &&
    a.accountTypes.every((group) => b.accountTypes.includes(group)) &&
    a.userIds.every((id) => b.userIds.includes(id))
  );
}

export function validateEventAudience(audience: EventAudience): string | null {
  if (!isEventAudience(audience)) {
    return 'Wybór odbiorców wydarzenia jest nieprawidłowy.';
  }

  if (!hasEventAudience(audience)) {
    return 'Wybierz przynajmniej jedną grupę lub jednego odbiorcę.';
  }

  if (audience.userIds.length > EVENT_LIMITS.audienceUsers) {
    return `Możesz wybrać maksymalnie ${EVENT_LIMITS.audienceUsers} spersonalizowanych odbiorców.`;
  }

  return null;
}

export function getEventDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function isEventType(value: unknown): value is EventType {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(EVENT_TYPES, value)
  );
}

export function isEventPublicationStatus(
  value: unknown
): value is EventPublicationStatus {
  return value === 'draft' || value === 'published' || value === 'cancelled';
}

export function isValidEventDate(value: string): boolean {
  if (!/^(19\d{2}|20\d{2})-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);

  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function isValidEventTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function formatEventDate(value: string): string {
  if (!isValidEventDate(value)) return '—';

  const [year, month, day] = value.split('-');

  return `${day}.${month}.${year}`;
}

export function formatEventLongDate(value: string): string {
  if (!isValidEventDate(value)) return '—';

  const [year, month, day] = value.split('-').map(Number);

  return new Date(year, month - 1, day).toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getEventStart(
  event: Pick<EventDocument, 'startDate' | 'startTime' | 'allDay'>
): Date {
  return new Date(
    `${event.startDate}T${
      event.allDay ? '00:00' : event.startTime ?? '00:00'
    }:00`
  );
}

export function getEventEnd(
  event: Pick<EventDocument, 'endDate' | 'endTime' | 'allDay'>
): Date {
  if (event.allDay) {
    const end = new Date(`${event.endDate}T00:00:00`);

    end.setDate(end.getDate() + 1);

    return end;
  }

  return new Date(`${event.endDate}T${event.endTime ?? '23:59'}:00`);
}

export function getEventStatus(
  event: EventRecord,
  now = new Date()
): EventStatus {
  if (event.publicationStatus === 'cancelled') {
    return 'cancelled';
  }

  if (event.publicationStatus === 'draft') {
    return 'planned';
  }

  if (now >= getEventEnd(event)) {
    return 'completed';
  }

  if (now < getEventStart(event)) {
    return 'upcoming';
  }

  return 'ongoing';
}

export function formatEventDateRange(
  event: Pick<EventDocument, 'startDate' | 'endDate'>
): string {
  if (event.startDate === event.endDate) {
    return formatEventDate(event.startDate);
  }

  return `${formatEventDate(event.startDate)} – ${formatEventDate(
    event.endDate
  )}`;
}

export function formatEventTimeRange(
  event: Pick<EventDocument, 'allDay' | 'startTime' | 'endTime'>
): string {
  if (event.allDay) return 'Całodniowe';

  return `${event.startTime ?? '—'} – ${event.endTime ?? '—'}`;
}

export function createEventForm(date = getEventDate()): EventFormValues {
  return {
    name: '',
    type: 'exercise',
    startDate: date,
    endDate: date,
    startTime: '18:00',
    endTime: '20:00',
    allDay: false,
    location: '',
    description: '',
    audience: createEventAudience(),
    declarationsEnabled: false,
    participantIds: [],
  };
}

export function eventToForm(event: EventRecord): EventFormValues {
  return {
    name: event.name,
    type: event.type,
    startDate: event.startDate,
    endDate: event.endDate,
    startTime: event.startTime ?? '18:00',
    endTime: event.endTime ?? '20:00',
    allDay: event.allDay,
    location: event.location,
    description: event.description,
    audience: getEventAudience(event),
    declarationsEnabled: event.declarationsEnabled === true,
    participantIds: [...event.participantIds],
  };
}

export function validateEventDetails(form: EventFormValues): string | null {
  if (typeof form.declarationsEnabled !== 'boolean') {
    return 'Ustawienie deklaracji udziału jest nieprawidłowe.';
  }

  const name = form.name.trim();
  const location = form.location.trim();

  if (name.length < 2 || name.length > EVENT_LIMITS.name) {
    return 'Wprowadź poprawną nazwę wydarzenia.';
  }

  if (!isEventType(form.type)) {
    return 'Wybierz typ wydarzenia.';
  }

  if (!isValidEventDate(form.startDate) || !isValidEventDate(form.endDate)) {
    return 'Wprowadź poprawny termin wydarzenia.';
  }

  if (form.endDate < form.startDate) {
    return 'Data zakończenia nie może być wcześniejsza od rozpoczęcia.';
  }

  if (!form.allDay) {
    if (!isValidEventTime(form.startTime) || !isValidEventTime(form.endTime)) {
      return 'Wprowadź poprawne godziny wydarzenia.';
    }

    const start = `${form.startDate}T${form.startTime}`;
    const end = `${form.endDate}T${form.endTime}`;

    if (end <= start) {
      return 'Zakończenie musi nastąpić po rozpoczęciu wydarzenia.';
    }
  }

  if (form.declarationsEnabled) {
    try {
      getEventDeclarationsCloseAt(form);
    } catch {
      return 'Wprowadź poprawną godzinę rozpoczęcia w strefie Europe/Warsaw.';
    }
  }

  if (!location || location.length > EVENT_LIMITS.location) {
    return 'Wprowadź poprawną lokalizację wydarzenia.';
  }

  if (form.description.length > EVENT_LIMITS.description) {
    return 'Opis wydarzenia jest zbyt długi.';
  }

  return null;
}

export function validateEventParticipants(
  form: EventFormValues
): string | null {
  const audienceError = validateEventAudience(form.audience);

  if (audienceError) {
    return audienceError;
  }

  if (form.participantIds.length > EVENT_LIMITS.participants) {
    return `Możesz przypisać maksymalnie ${EVENT_LIMITS.participants} uczestników.`;
  }

  if (new Set(form.participantIds).size !== form.participantIds.length) {
    return 'Lista uczestników zawiera powtórzenia.';
  }

  if (!form.participantIds.every(isValidEventUserId)) {
    return 'Lista zawiera nieprawidłowego uczestnika.';
  }

  return null;
}

export function validateEventForm(form: EventFormValues): string | null {
  return validateEventDetails(form) || validateEventParticipants(form);
}

export function isEventInMonth(event: EventRecord, date = new Date()): boolean {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);

  const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);

  return getEventStart(event) < nextMonth && getEventEnd(event) > firstDay;
}

export function calculateEventStatistics(
  events: EventRecord[],
  now = new Date()
): EventStatistics {
  const monthlyEvents = events.filter((event) => isEventInMonth(event, now));

  return {
    total: monthlyEvents.length,
    upcoming: monthlyEvents.filter(
      (event) => getEventStatus(event, now) === 'upcoming'
    ).length,
    completed: monthlyEvents.filter(
      (event) => getEventStatus(event, now) === 'completed'
    ).length,
  };
}

export function getEventMonthLabel(date = new Date()): string {
  const label = date.toLocaleDateString('pl-PL', {
    month: 'long',
    year: 'numeric',
  });

  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function sortEvents(events: EventRecord[]): EventRecord[] {
  return [...events].sort((a, b) => {
    const difference = getEventStart(a).getTime() - getEventStart(b).getTime();

    if (difference !== 0) return difference;

    return a.name.localeCompare(b.name, 'pl');
  });
}

export function filterEvents(
  events: EventRecord[],
  filters: EventFilters,
  tab: EventTab,
  userId: string,
  now = new Date()
): EventRecord[] {
  const search = filters.search.trim().toLocaleLowerCase('pl');

  return sortEvents(
    events.filter((event) => {
      const status = getEventStatus(event, now);
      const audience = getEventAudience(event);

      if (tab === 'upcoming' && status !== 'upcoming') {
        return false;
      }

      if (tab === 'completed' && status !== 'completed') {
        return false;
      }

      if (tab === 'mine' && event.createdBy !== userId) {
        return false;
      }

      if (
        search &&
        !`${event.name} ${event.location} ${event.description}`
          .toLocaleLowerCase('pl')
          .includes(search)
      ) {
        return false;
      }

      if (filters.type !== 'all' && event.type !== filters.type) {
        return false;
      }

      if (filters.location !== 'all' && event.location !== filters.location) {
        return false;
      }

      if (filters.status !== 'all' && status !== filters.status) {
        return false;
      }

      if (filters.dateFrom && event.endDate < filters.dateFrom) {
        return false;
      }

      if (filters.dateTo && event.startDate > filters.dateTo) {
        return false;
      }

      if (filters.authorId !== 'all' && event.createdBy !== filters.authorId) {
        return false;
      }

      if (filters.accountType !== 'all') {
        const accountType = filters.accountType;

        const matchesAudience =
          audience.wholeUnit || audience.accountTypes.includes(accountType);

        const matchesParticipants = event.participants.some(
          (participant) =>
            participant.accountType === accountType &&
            audience.userIds.includes(participant.memberId)
        );

        if (!matchesAudience && !matchesParticipants) {
          return false;
        }
      }

      return true;
    })
  );
}

export function areEventDeclarationsEnabled(
  event: Pick<EventDocument, 'declarationsEnabled'>
): boolean {
  return event.declarationsEnabled === true;
}

export function canDeclareEventParticipation(
  event: EventRecord,
  user: EventAudienceUser,
  now = new Date()
): boolean {
  return (
    areEventDeclarationsEnabled(event) &&
    event.publicationStatus === 'published' &&
    isEventAudienceGroup(user.accountType) &&
    isEventAudienceUser(getEventAudience(event), user) &&
    event.declarationsCloseAt instanceof Timestamp &&
    now.getTime() < event.declarationsCloseAt.toMillis()
  );
}

export const EVENT_TIME_ZONE = 'Europe/Warsaw';

export function getEventDeclarationsCloseAt(
  event: Pick<EventDocument, 'startDate' | 'startTime' | 'allDay'>
): Timestamp {
  const time = event.allDay ? '00:00' : event.startTime;

  if (!isValidEventDate(event.startDate) || !time || !isValidEventTime(time)) {
    throw new Error('Nieprawidłowy termin rozpoczęcia wydarzenia.');
  }

  const target = `${event.startDate}T${time}`;
  const utc = Date.parse(`${target}:00Z`);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: EVENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  for (let offset = 180; offset >= 0; offset -= 15) {
    const candidate = utc - offset * 60000;
    const parts = formatter.formatToParts(new Date(candidate));
    const part = (type: string) =>
      parts.find((item) => item.type === type)?.value;
    const local = `${part('year')}-${part('month')}-${part('day')}T${part(
      'hour'
    )}:${part('minute')}`;

    if (local === target) {
      return Timestamp.fromMillis(candidate);
    }
  }

  throw new Error('Wybrana godzina nie istnieje w strefie Europe/Warsaw.');
}

import type { Timestamp } from 'firebase/firestore';
import type { EventAudienceGroup } from './event';

export type EventDeclarationStatus = 'yes' | 'no';

export type EventDeclarationDisplayStatus = EventDeclarationStatus | 'none';

export type EventDeclarationGroup = EventAudienceGroup;

export type EventDeclarationGroupFilter = 'all' | EventDeclarationGroup;

export type EventDeclarationFilter = 'all' | EventDeclarationDisplayStatus;

export interface EventDeclarationDocument {
  userId: string;
  status: EventDeclarationStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EventDeclaration extends EventDeclarationDocument {
  id: string;
  eventId: string;
}

export interface EventDeclarationInput {
  eventId: string;
  status: EventDeclarationStatus;
}

export interface EventDeclarationMember {
  userId: string;
  firstName: string;
  lastName: string;
  accountType: EventDeclarationGroup;
  photoURL?: string | null;
  status: EventDeclarationDisplayStatus;
  updatedAt: Timestamp | null;
}

export interface EventDeclarationStatistics {
  total: number;
  yes: number;
  no: number;
  none: number;
  responded: number;
  responseRate: number;
}

export interface EventDeclarationGroupStatistics
  extends EventDeclarationStatistics {
  accountType: EventDeclarationGroup;
  label: string;
  color: string;
}

export interface EventDeclarationDetailedStatistics
  extends EventDeclarationStatistics {
  groups: EventDeclarationGroupStatistics[];
}

export interface EventDeclarationFilters {
  search: string;
  status: EventDeclarationFilter;
  accountType: EventDeclarationGroupFilter;
}

export const EVENT_DECLARATION_GROUPS: EventDeclarationGroup[] = [
  'mdp',
  'osp',
  'osp_management',
];

export const EVENT_DECLARATION_GROUP_LABELS: Record<
  EventDeclarationGroup,
  string
> = {
  mdp: 'MDP',
  osp: 'OSP',
  osp_management: 'OSP Zarządzający',
};

export const EVENT_DECLARATION_GROUP_COLORS: Record<
  EventDeclarationGroup,
  string
> = {
  mdp: '#fb923c',
  osp: '#60a5fa',
  osp_management: '#c084fc',
};

export const EVENT_DECLARATION_LABELS: Record<
  EventDeclarationDisplayStatus,
  string
> = {
  yes: 'Będę',
  no: 'Nie będzie mnie',
  none: 'Brak odpowiedzi',
};

export const EVENT_DECLARATION_COLORS: Record<
  EventDeclarationDisplayStatus,
  string
> = {
  yes: '#4ade80',
  no: '#ff625b',
  none: '#9299a3',
};

export const EVENT_DECLARATION_OPTIONS: {
  value: EventDeclarationStatus;
  label: string;
  color: string;
}[] = [
  {
    value: 'yes',
    label: 'Będę',
    color: '#4ade80',
  },
  {
    value: 'no',
    label: 'Nie będzie mnie',
    color: '#ff625b',
  },
];

export const EVENT_DECLARATION_FILTER_OPTIONS: {
  value: EventDeclarationFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszystkie deklaracje',
  },
  {
    value: 'yes',
    label: 'Będą',
  },
  {
    value: 'no',
    label: 'Nie będą',
  },
  {
    value: 'none',
    label: 'Brak odpowiedzi',
  },
];

export const EVENT_DECLARATION_GROUP_FILTER_OPTIONS: {
  value: EventDeclarationGroupFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszystkie grupy',
  },
  {
    value: 'mdp',
    label: 'MDP',
  },
  {
    value: 'osp',
    label: 'OSP',
  },
  {
    value: 'osp_management',
    label: 'OSP Zarządzający',
  },
];

export const EVENT_DECLARATION_RULES = [
  'Odpowiedzi są dobrowolne.',
  'Deklaracje są dostępne po opublikowaniu wydarzenia.',
  'Odpowiedź można zmienić lub wycofać do rozpoczęcia wydarzenia.',
  'Organizator i administrator mają dostęp do odpowiedzi.',
] as const;

export const EVENT_DECLARATION_ORGANIZER_INFORMATION = {
  title: 'Informacja dla organizatora',
  description:
    'Deklaracje udziału mają charakter wyłącznie informacyjny. Nie wpływają na listę obecności, frekwencję ani statystyki członków.',
  attendance:
    'Lista obecności nadal będzie tworzona na podstawie zapisanych uczestników wydarzenia, niezależnie od udzielonych odpowiedzi.',
} as const;

export const EVENT_DECLARATION_PARTICIPANT_INFORMATION =
  'Deklaracja udziału jest dobrowolna i ma charakter wyłącznie informacyjny. Nie stanowi potwierdzenia rzeczywistej obecności na wydarzeniu.';

export const DEFAULT_EVENT_DECLARATION_FILTERS: EventDeclarationFilters = {
  search: '',
  status: 'all',
  accountType: 'all',
};

export const DEFAULT_EVENT_DECLARATION_STATISTICS: EventDeclarationStatistics =
  {
    total: 0,
    yes: 0,
    no: 0,
    none: 0,
    responded: 0,
    responseRate: 0,
  };

export const DEFAULT_EVENT_DECLARATION_DETAILED_STATISTICS: EventDeclarationDetailedStatistics =
  {
    ...DEFAULT_EVENT_DECLARATION_STATISTICS,
    groups: EVENT_DECLARATION_GROUPS.map((accountType) => ({
      ...DEFAULT_EVENT_DECLARATION_STATISTICS,
      accountType,
      label: EVENT_DECLARATION_GROUP_LABELS[accountType],
      color: EVENT_DECLARATION_GROUP_COLORS[accountType],
    })),
  };

export function isEventDeclarationStatus(
  value: unknown
): value is EventDeclarationStatus {
  return value === 'yes' || value === 'no';
}

export function isEventDeclarationDisplayStatus(
  value: unknown
): value is EventDeclarationDisplayStatus {
  return value === 'none' || isEventDeclarationStatus(value);
}

export function isEventDeclarationFilter(
  value: unknown
): value is EventDeclarationFilter {
  return value === 'all' || isEventDeclarationDisplayStatus(value);
}

export function isEventDeclarationGroup(
  value: unknown
): value is EventDeclarationGroup {
  return value === 'mdp' || value === 'osp' || value === 'osp_management';
}

export function isEventDeclarationGroupFilter(
  value: unknown
): value is EventDeclarationGroupFilter {
  return value === 'all' || isEventDeclarationGroup(value);
}

export function getEventDeclarationStatus(
  declaration: EventDeclaration | null | undefined
): EventDeclarationDisplayStatus {
  return declaration && isEventDeclarationStatus(declaration.status)
    ? declaration.status
    : 'none';
}

export function getEventDeclarationLabel(
  status: EventDeclarationDisplayStatus
): string {
  return EVENT_DECLARATION_LABELS[status];
}

export function getEventDeclarationColor(
  status: EventDeclarationDisplayStatus
): string {
  return EVENT_DECLARATION_COLORS[status];
}

export function getEventDeclarationGroupLabel(
  accountType: EventDeclarationGroup
): string {
  return EVENT_DECLARATION_GROUP_LABELS[accountType];
}

export function getEventDeclarationGroupColor(
  accountType: EventDeclarationGroup
): string {
  return EVENT_DECLARATION_GROUP_COLORS[accountType];
}

export function createEventDeclarationFilters(): EventDeclarationFilters {
  return {
    ...DEFAULT_EVENT_DECLARATION_FILTERS,
  };
}

export function normalizeEventDeclarationFilters(
  filters: Partial<EventDeclarationFilters>
): EventDeclarationFilters {
  return {
    search: typeof filters.search === 'string' ? filters.search : '',
    status: isEventDeclarationFilter(filters.status) ? filters.status : 'all',
    accountType: isEventDeclarationGroupFilter(filters.accountType)
      ? filters.accountType
      : 'all',
  };
}

export function getUniqueEventDeclarationMembers(
  members: readonly EventDeclarationMember[]
): EventDeclarationMember[] {
  return Array.from(
    new Map(members.map((member) => [member.userId, member])).values()
  );
}

export function calculateEventDeclarationStatistics(
  members: readonly EventDeclarationMember[]
): EventDeclarationStatistics {
  const uniqueMembers = getUniqueEventDeclarationMembers(members);

  const total = uniqueMembers.length;

  const yes = uniqueMembers.filter((member) => member.status === 'yes').length;

  const no = uniqueMembers.filter((member) => member.status === 'no').length;

  const responded = yes + no;
  const none = total - responded;

  const responseRate = total > 0 ? Math.round((responded / total) * 100) : 0;

  return {
    total,
    yes,
    no,
    none,
    responded,
    responseRate,
  };
}

export function calculateEventDeclarationGroupStatistics(
  members: readonly EventDeclarationMember[]
): EventDeclarationGroupStatistics[] {
  const uniqueMembers = getUniqueEventDeclarationMembers(members);

  return EVENT_DECLARATION_GROUPS.map((accountType) => {
    const groupMembers = uniqueMembers.filter(
      (member) => member.accountType === accountType
    );

    return {
      accountType,
      label: EVENT_DECLARATION_GROUP_LABELS[accountType],
      color: EVENT_DECLARATION_GROUP_COLORS[accountType],
      ...calculateEventDeclarationStatistics(groupMembers),
    };
  });
}

export function calculateEventDeclarationDetailedStatistics(
  members: readonly EventDeclarationMember[]
): EventDeclarationDetailedStatistics {
  const uniqueMembers = getUniqueEventDeclarationMembers(members);

  return {
    ...calculateEventDeclarationStatistics(uniqueMembers),
    groups: calculateEventDeclarationGroupStatistics(uniqueMembers),
  };
}

export function getEventDeclarationStatisticsForGroup(
  members: readonly EventDeclarationMember[],
  accountType: EventDeclarationGroup
): EventDeclarationGroupStatistics {
  const groupMembers = getUniqueEventDeclarationMembers(members).filter(
    (member) => member.accountType === accountType
  );

  return {
    accountType,
    label: EVENT_DECLARATION_GROUP_LABELS[accountType],
    color: EVENT_DECLARATION_GROUP_COLORS[accountType],
    ...calculateEventDeclarationStatistics(groupMembers),
  };
}

export function sortEventDeclarationMembers(
  members: readonly EventDeclarationMember[]
): EventDeclarationMember[] {
  return [...members].sort((a, b) => {
    const lastNameDifference = a.lastName.localeCompare(b.lastName, 'pl', {
      sensitivity: 'base',
    });

    if (lastNameDifference !== 0) {
      return lastNameDifference;
    }

    const firstNameDifference = a.firstName.localeCompare(b.firstName, 'pl', {
      sensitivity: 'base',
    });

    if (firstNameDifference !== 0) {
      return firstNameDifference;
    }

    return a.userId.localeCompare(b.userId);
  });
}

function normalizeEventDeclarationSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ');
}

export function filterEventDeclarationMembers(
  members: readonly EventDeclarationMember[],
  search = '',
  filter: EventDeclarationFilter = 'all',
  accountType: EventDeclarationGroupFilter = 'all'
): EventDeclarationMember[] {
  const normalizedSearch = normalizeEventDeclarationSearch(search);

  const searchTerms = normalizedSearch.split(' ').filter(Boolean);

  const uniqueMembers = getUniqueEventDeclarationMembers(members);

  return sortEventDeclarationMembers(
    uniqueMembers.filter((member) => {
      if (filter !== 'all' && member.status !== filter) {
        return false;
      }

      if (accountType !== 'all' && member.accountType !== accountType) {
        return false;
      }

      if (searchTerms.length === 0) {
        return true;
      }

      const groupLabel = EVENT_DECLARATION_GROUP_LABELS[member.accountType];

      const statusLabel = EVENT_DECLARATION_LABELS[member.status];

      const searchableValue = normalizeEventDeclarationSearch(
        [member.firstName, member.lastName, groupLabel, statusLabel].join(' ')
      );

      return searchTerms.every((term) => searchableValue.includes(term));
    })
  );
}

export function filterEventDeclarationMembersByFilters(
  members: readonly EventDeclarationMember[],
  filters: Partial<EventDeclarationFilters>
): EventDeclarationMember[] {
  const normalizedFilters = normalizeEventDeclarationFilters(filters);

  return filterEventDeclarationMembers(
    members,
    normalizedFilters.search,
    normalizedFilters.status,
    normalizedFilters.accountType
  );
}

export function getRespondedEventDeclarationMembers(
  members: readonly EventDeclarationMember[]
): EventDeclarationMember[] {
  return sortEventDeclarationMembers(
    getUniqueEventDeclarationMembers(members).filter((member) =>
      isEventDeclarationStatus(member.status)
    )
  );
}

export function getUnansweredEventDeclarationMembers(
  members: readonly EventDeclarationMember[]
): EventDeclarationMember[] {
  return sortEventDeclarationMembers(
    getUniqueEventDeclarationMembers(members).filter(
      (member) => member.status === 'none'
    )
  );
}

export function getEventDeclarationPercentage(
  count: number,
  total: number
): number {
  if (
    !Number.isFinite(count) ||
    !Number.isFinite(total) ||
    total <= 0 ||
    count <= 0
  ) {
    return 0;
  }

  return Math.min(100, Math.max(0, Math.round((count / total) * 100)));
}

export function formatEventDeclarationDate(
  timestamp: Timestamp | null | undefined
): string {
  if (!timestamp) {
    return '—';
  }

  const date = timestamp.toDate();

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Warsaw',
  });
}

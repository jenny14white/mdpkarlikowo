import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Timestamp } from 'firebase/firestore';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS } from '../config/permissions';
import type { Member } from '../types/member';
import {
  ATTENDANCE_LIMITS,
  DEFAULT_ATTENDANCE_FILTERS,
  DEFAULT_ATTENDANCE_MEMBER_FILTERS,
  calculateAttendanceDraftStatistics,
  createAttendanceForm,
  formatAttendanceDateRange,
  isAttendanceStatus,
  isValidAttendanceDate,
  toAttendanceInput,
  validateAttendanceForm,
  type AttendanceAuthor,
  type AttendanceDraftEntry,
  type AttendanceDraftStatus,
  type AttendanceEvent,
  type AttendanceFilters,
  type AttendanceFormValues,
  type AttendanceList,
  type AttendanceMemberFilters,
  type AttendanceMode,
} from '../types/attendance';
import {
  attachAttendanceEventListCounts,
  createAttendanceDraftEntries,
  createAttendanceEditForm,
  createAttendanceEventForm,
  createAttendanceList,
  getAttendanceAuthor,
  getAttendanceById,
  subscribeAttendanceEvents,
  subscribeAttendanceLists,
  subscribeAttendanceMembers,
  updateAttendanceList,
} from '../services/attendanceService';

type WizardStep = 1 | 2 | 3 | 4;

type ListPurpose = 'browse' | 'edit';

type EventPickerPurpose = 'create' | 'link';

type MemberSelectionFilter = 'all' | 'selected' | 'unselected';

interface EventFilters {
  search: string;
  dateFrom: string;
  dateTo: string;
  type: string;
}

const ADMIN_ID = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';

const DEFAULT_EVENT_FILTERS: EventFilters = {
  search: '',
  dateFrom: '',
  dateTo: '',
  type: 'all',
};

const WIZARD_STEPS = [
  {
    id: 1 as const,
    title: 'Informacje o liście',
    description: 'Podstawowe dane i powiązane wydarzenie',
  },
  {
    id: 2 as const,
    title: 'Wybieranie uczestników',
    description: 'Wybierz członków listy obecności',
  },
  {
    id: 3 as const,
    title: 'Oznaczanie obecności',
    description: 'Uzupełnij obecności i uwagi',
  },
  {
    id: 4 as const,
    title: 'Podsumowanie',
    description: 'Sprawdź dane i zapisz listę',
  },
];

function formatEventOption(event: AttendanceEvent): string {
  const date = formatAttendanceDateRange(event.date, event.endDate);
  const time = event.allDay
    ? 'Cały dzień'
    : event.startTime && event.endTime
    ? `${event.startTime}–${event.endTime}`
    : event.startTime ||
      (event.endTime ? `Do ${event.endTime}` : 'Godzina nieustalona');
  return `${date} · ${time} · ${event.title}`;
}

function compareEventOptions(a: AttendanceEvent, b: AttendanceEvent): number {
  return (
    b.date.localeCompare(a.date) ||
    (b.startTime ?? '').localeCompare(a.startTime ?? '') ||
    (b.endTime ?? '').localeCompare(a.endTime ?? '') ||
    a.title.localeCompare(b.title, 'pl') ||
    a.id.localeCompare(b.id)
  );
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('pl-PL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l');
}

function matchesSearch(value: string, search: string): boolean {
  const normalized = normalizeSearch(value);

  const terms = normalizeSearch(search).split(/\s+/).filter(Boolean);

  return terms.every((term) => normalized.includes(term));
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function scrollToTop(): void {
  if (typeof window === 'undefined') return;

  window.dispatchEvent(new Event('mdp:scroll-to-top'));
}

function getInitialEventFilters(): EventFilters {
  return {
    ...DEFAULT_EVENT_FILTERS,
  };
}

function getInitialListFilters(): AttendanceFilters {
  return {
    ...DEFAULT_ATTENDANCE_FILTERS,
  };
}

function getInitialMemberFilters(): AttendanceMemberFilters {
  return {
    ...DEFAULT_ATTENDANCE_MEMBER_FILTERS,
  };
}

export function useAttendance() {
  const location = useLocation();
  const handledRoute = useRef<string | null>(null);
  const auth = useAuth();
  const permissions = usePermissions();

  const ready =
    auth.initialized &&
    !auth.loading &&
    !permissions.loading &&
    auth.isAuthenticated &&
    auth.isActive &&
    !auth.error &&
    !permissions.error;

  const canView =
    ready && permissions.hasPermission(PERMISSIONS.ATTENDANCE_VIEW);

  const canReadMembers =
    canView && permissions.hasPermission(PERMISSIONS.USERS_VIEW);

  const canReadEvents =
    canView && permissions.hasPermission(PERMISSIONS.EVENTS_VIEW);

  const canCreate =
    canReadMembers && permissions.hasPermission(PERMISSIONS.ATTENDANCE_CREATE);

  const canEdit =
    canReadMembers &&
    Boolean(auth.user?.id) &&
    permissions.hasPermission(PERMISSIONS.ATTENDANCE_EDIT);

  const canExport =
    canView && permissions.hasPermission(PERMISSIONS.ATTENDANCE_EXPORT);

  const canStatistics =
    canView && permissions.hasPermission(PERMISSIONS.ATTENDANCE_STATISTICS);

  const canCreateEvent = canCreate && canReadEvents;

  const canLinkEvent = canReadEvents && (canCreate || canEdit);

  const userId = canView ? auth.user?.id || '' : '';

  const isAdministrator =
    ready &&
    permissions.isAdministrator &&
    userId === ADMIN_ID &&
    auth.user?.protected === true &&
    auth.user?.roleIds?.includes('administrator') === true;

  const [mode, setMode] = useState<AttendanceMode>('home');

  const [step, setStep] = useState<WizardStep>(1);

  const [listPurpose, setListPurpose] = useState<ListPurpose>('browse');

  const [eventPickerPurpose, setEventPickerPurpose] =
    useState<EventPickerPurpose | null>(null);

  const [members, setMembers] = useState<Member[]>([]);

  const [lists, setLists] = useState<AttendanceList[]>([]);

  const [events, setEvents] = useState<AttendanceEvent[]>([]);

  const [author, setAuthor] = useState<AttendanceAuthor | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const [editingList, setEditingList] = useState<AttendanceList | null>(null);

  const [savedList, setSavedList] = useState<AttendanceList | null>(null);

  const [form, setForm] = useState<AttendanceFormValues>(() =>
    createAttendanceForm()
  );

  const [filters, setFilters] = useState<AttendanceFilters>(
    getInitialListFilters
  );

  const [eventFilters, setEventFilters] = useState<EventFilters>(
    getInitialEventFilters
  );

  const [memberFilters, setMemberFilters] = useState<AttendanceMemberFilters>(
    getInitialMemberFilters
  );

  const [memberSelectionFilter, setMemberSelectionFilter] =
    useState<MemberSelectionFilter>('all');

  const [listsLoading, setListsLoading] = useState(true);

  const [membersLoading, setMembersLoading] = useState(true);

  const [eventsLoading, setEventsLoading] = useState(true);

  const [authorLoading, setAuthorLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [listsError, setListsError] = useState('');

  const [membersError, setMembersError] = useState('');

  const [eventsError, setEventsError] = useState('');

  const [authorError, setAuthorError] = useState('');

  const [formError, setFormError] = useState('');

  const [success, setSuccess] = useState('');

  const [version, setVersion] = useState(0);

  const [scrollVersion, setScrollVersion] = useState(0);

  const [loadedUserId, setLoadedUserId] = useState('');

  const [membersUserId, setMembersUserId] = useState('');

  const [eventsUserId, setEventsUserId] = useState('');

  const operation = useRef(false);

  const operationVersion = useRef(0);

  const sessionUserId = useRef(userId);

  const originalUpdatedAt = useRef<Timestamp | null>(null);

  sessionUserId.current = userId;

  useEffect(() => {
    handledRoute.current = null;
    operationVersion.current += 1;
    operation.current = false;
    originalUpdatedAt.current = null;

    setBusy(false);
    setMode('home');
    setStep(1);
    setListPurpose('browse');
    setEventPickerPurpose(null);
    setSelectedId(null);
    setSelectedEventId(null);
    setEditingList(null);
    setSavedList(null);
    setForm(createAttendanceForm());
    setFormError('');
    setSuccess('');
    setFilters(getInitialListFilters());
    setEventFilters(getInitialEventFilters());
    setMemberFilters(getInitialMemberFilters());
    setMemberSelectionFilter('all');
  }, [userId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const frame = window.requestAnimationFrame(scrollToTop);

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [mode, step, eventPickerPurpose, scrollVersion]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    setLists([]);
    setListsError('');
    setListsLoading(Boolean(userId));
    setLoadedUserId('');

    if (!userId) return;

    try {
      unsubscribe = subscribeAttendanceLists(
        (data) => {
          if (!active || sessionUserId.current !== userId) {
            return;
          }

          setLists(data);
          setListsError('');
          setLoadedUserId(userId);
          setListsLoading(false);
        },
        (error) => {
          if (!active) return;

          setLists([]);
          setLoadedUserId('');
          setListsError(error.message);
          setListsLoading(false);
        }
      );
    } catch (error) {
      setListsError(
        getErrorMessage(error, 'Nie udało się pobrać list obecności.')
      );

      setListsLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [userId, version]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    setMembers([]);
    setMembersUserId('');
    setMembersError('');
    setMembersLoading(Boolean(userId && canReadMembers));

    if (!userId || !canReadMembers) return;

    try {
      unsubscribe = subscribeAttendanceMembers(
        (data) => {
          if (!active || sessionUserId.current !== userId) {
            return;
          }

          setMembers(data);
          setMembersUserId(userId);
          setMembersError('');
          setMembersLoading(false);
        },
        (error) => {
          if (!active) return;

          setMembers([]);
          setMembersUserId('');
          setMembersError(error.message);
          setMembersLoading(false);
        }
      );
    } catch (error) {
      setMembersError(getErrorMessage(error, 'Nie udało się pobrać członków.'));

      setMembersLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [userId, canReadMembers, version]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    setEvents([]);
    setEventsUserId('');
    setEventsError('');
    setEventsLoading(Boolean(userId && canReadEvents));

    if (!userId || !canReadEvents) return;

    try {
      unsubscribe = subscribeAttendanceEvents(
        (data) => {
          if (!active || sessionUserId.current !== userId) {
            return;
          }

          setEvents(data);
          setEventsUserId(userId);
          setEventsError('');
          setEventsLoading(false);
        },
        (error) => {
          if (!active) return;

          setEvents([]);
          setEventsUserId('');
          setEventsError(error.message);
          setEventsLoading(false);
        }
      );
    } catch (error) {
      setEventsError(getErrorMessage(error, 'Nie udało się pobrać wydarzeń.'));

      setEventsLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [userId, canReadEvents, version]);

  useEffect(() => {
    let active = true;

    setAuthor(null);
    setAuthorError('');
    setAuthorLoading(Boolean(userId));

    if (!userId) return;

    getAttendanceAuthor()
      .then((data) => {
        if (!active || sessionUserId.current !== userId) {
          return;
        }

        setAuthor(data);
        setAuthorLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;

        setAuthorError(getErrorMessage(error, 'Nie udało się pobrać autora.'));

        setAuthorLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, version]);

  const safeLists = useMemo(
    () => (canView && loadedUserId === userId && !listsError ? lists : []),
    [canView, loadedUserId, userId, lists, listsError]
  );

  const safeMembers = useMemo(
    () =>
      canReadMembers && membersUserId === userId && !membersError
        ? members
        : [],
    [canReadMembers, membersUserId, userId, members, membersError]
  );

  const safeEvents = useMemo(
    () =>
      canReadEvents && eventsUserId === userId && !eventsError
        ? attachAttendanceEventListCounts(events, safeLists)
        : [],
    [canReadEvents, eventsUserId, userId, events, safeLists, eventsError]
  );

  const safeAuthor = author?.id === userId ? author : null;

  const selectedList =
    canView && !listsError
      ? safeLists.find((list) => list.id === selectedId) ||
        (savedList?.id === selectedId && savedList.createdBy === userId
          ? savedList
          : null) ||
        (isAdministrator && savedList?.id === selectedId ? savedList : null)
      : null;

  const selectedEvent =
    safeEvents.find((event) => event.id === selectedEventId) || null;

  const linkedEvent =
    safeEvents.find((event) => event.id === form.eventId) || null;

  const linkedEventName =
    linkedEvent?.title ||
    (editingList?.eventId === form.eventId ? editingList?.eventName : null) ||
    null;

  const isEditing = mode === 'edit';

  const isCreating = mode === 'create' || mode === 'createEvent';

  const isWizard = isCreating || isEditing;

  const requireEvent = mode === 'createEvent';

  const isSelectingEvent = eventPickerPurpose !== null;

  const isSelectingEditList = mode === 'list' && listPurpose === 'edit';

  const canEditList = (list: AttendanceList): boolean =>
    canEdit &&
    Boolean(userId) &&
    (isAdministrator || list.createdBy === userId);

  const editableLists = useMemo(
    () =>
      safeLists.filter(
        (list) =>
          canEdit &&
          Boolean(userId) &&
          (isAdministrator || list.createdBy === userId)
      ),
    [safeLists, userId, canEdit, isAdministrator]
  );

  const displayedLists = listPurpose === 'edit' ? editableLists : safeLists;

  const filteredLists = useMemo(
    () =>
      displayedLists.filter((list) => {
        const searchable = [
          list.name,
          list.description,
          list.createdByName,
          list.eventName || '',
          list.date,
        ].join(' ');

        return (
          matchesSearch(searchable, filters.search) &&
          (!filters.dateFrom || list.date >= filters.dateFrom) &&
          (!filters.dateTo || list.date <= filters.dateTo) &&
          (filters.authorId === 'all' || list.createdBy === filters.authorId) &&
          (filters.eventId === 'all' ||
            (filters.eventId === 'none'
              ? list.eventId === null
              : list.eventId === filters.eventId))
        );
      }),
    [displayedLists, filters]
  );

  const filteredEditableLists = useMemo(
    () =>
      filteredLists.filter(
        (list) =>
          canEdit &&
          Boolean(userId) &&
          (isAdministrator || list.createdBy === userId)
      ),
    [filteredLists, userId, canEdit, isAdministrator]
  );

  const filteredEvents = useMemo(
    () =>
      safeEvents.filter((event) => {
        const searchable = [
          event.title,
          event.description || '',
          event.location || '',
          event.date,
        ].join(' ');

        const endDate = event.endDate || event.date;

        return (
          matchesSearch(searchable, eventFilters.search) &&
          (!eventFilters.dateFrom || endDate >= eventFilters.dateFrom) &&
          (!eventFilters.dateTo || event.date <= eventFilters.dateTo) &&
          (eventFilters.type === 'all' || event.type === eventFilters.type)
        );
      }),
    [safeEvents, eventFilters]
  );

  const filteredMembers = useMemo(
    () =>
      form.entries.filter((entry) => {
        const name = [
          entry.firstName,
          entry.lastName,
          entry.lastName,
          entry.firstName,
        ].join(' ');

        return (
          matchesSearch(name, memberFilters.search) &&
          (memberFilters.accountType === 'all' ||
            entry.accountType === memberFilters.accountType) &&
          (memberFilters.status === 'all' ||
            (memberFilters.status === 'unmarked'
              ? entry.status === null
              : entry.status === memberFilters.status)) &&
          (memberSelectionFilter === 'all' ||
            (memberSelectionFilter === 'selected'
              ? entry.included
              : !entry.included))
        );
      }),
    [form.entries, memberFilters, memberSelectionFilter]
  );

  const selectedMembers = useMemo(
    () => form.entries.filter((entry) => entry.included),
    [form.entries]
  );

  const filteredSelectedMembers = useMemo(
    () => filteredMembers.filter((entry) => entry.included),
    [filteredMembers]
  );

  const unselectedMembers = useMemo(
    () => form.entries.filter((entry) => !entry.included),
    [form.entries]
  );

  const unmarkedMembers = useMemo(
    () => selectedMembers.filter((entry) => entry.status === null),
    [selectedMembers]
  );

  const statistics = useMemo(
    () => calculateAttendanceDraftStatistics(form.entries),
    [form.entries]
  );

  const memberStatistics = useMemo(
    () => ({
      total: form.entries.length,
      selected: selectedMembers.length,
      unselected: unselectedMembers.length,
      mdp: selectedMembers.filter((entry) => entry.accountType === 'mdp')
        .length,
      osp: selectedMembers.filter((entry) => entry.accountType === 'osp')
        .length,
      ospManagement: selectedMembers.filter(
        (entry) => entry.accountType === 'osp_management'
      ).length,
    }),
    [form.entries, selectedMembers, unselectedMembers]
  );

  const authors = useMemo(() => {
    const map = new Map<string, string>();

    displayedLists.forEach((list) => {
      map.set(list.createdBy, list.createdByName);
    });

    return Array.from(map.entries())
      .map(([value, label]) => ({
        value,
        label,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pl'));
  }, [displayedLists]);

  const eventOptions = useMemo(() => {
    const map = new Map<string, string>();

    [...safeEvents].sort(compareEventOptions).forEach((event) => {
      map.set(event.id, formatEventOption(event));
    });

    displayedLists.forEach((list) => {
      if (list.eventId && list.eventName && !map.has(list.eventId)) {
        map.set(list.eventId, list.eventName);
      }
    });

    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [displayedLists, safeEvents]);

  const availableEventOptions = useMemo(
    () =>
      [...safeEvents].sort(compareEventOptions).map((event) => ({
        value: event.id,
        label: formatEventOption(event),
        date: event.date,
      })),
    [safeEvents]
  );

  const recentLists = useMemo(
    () =>
      [...safeLists]
        .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
        .slice(0, 5),
    [safeLists]
  );

  const hasListFilters =
    filters.search.trim() !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.authorId !== 'all' ||
    filters.eventId !== 'all';

  const hasEventFilters =
    eventFilters.search.trim() !== '' ||
    eventFilters.dateFrom !== '' ||
    eventFilters.dateTo !== '' ||
    eventFilters.type !== 'all';

  const hasMemberFilters =
    memberFilters.search.trim() !== '' ||
    memberFilters.accountType !== 'all' ||
    memberFilters.status !== 'all' ||
    memberSelectionFilter !== 'all';

  const membersReady =
    canReadMembers &&
    membersUserId === userId &&
    !membersLoading &&
    !membersError;

  const eventsReady =
    canReadEvents && eventsUserId === userId && !eventsLoading && !eventsError;

  const authorReady = Boolean(safeAuthor) && !authorLoading && !authorError;

  const listsReady =
    canView && loadedUserId === userId && !listsLoading && !listsError;

  const wizardAccess = isEditing
    ? Boolean(editingList && canEditList(editingList))
    : isCreating && canCreate;

  const wizardReady = wizardAccess && membersReady && authorReady;

  const clearMessages = () => {
    setFormError('');
    setSuccess('');
  };

  const clearFormError = () => {
    setFormError('');
  };

  const clearSuccess = () => {
    setSuccess('');
  };

  const resetFilters = () => {
    setFilters(getInitialListFilters());
  };

  const resetEventFilters = () => {
    setEventFilters(getInitialEventFilters());
  };

  const resetMemberFilters = () => {
    setMemberFilters(getInitialMemberFilters());

    setMemberSelectionFilter('all');
  };

  const refresh = () => {
    if (operation.current) return;

    clearMessages();

    setVersion((previous) => previous + 1);
  };

  const resetWizard = () => {
    setStep(1);
    setForm(createAttendanceForm());
    setSelectedEventId(null);
    setEditingList(null);
    setEventPickerPurpose(null);

    originalUpdatedAt.current = null;

    resetMemberFilters();
  };

  const goHome = () => {
    if (operation.current) return;

    clearMessages();
    resetWizard();

    setSelectedId(null);
    setSavedList(null);
    setListPurpose('browse');
    setMode('home');
  };

  const showLists = () => {
    if (!canView || operation.current) {
      return;
    }

    clearMessages();
    resetWizard();

    setSelectedId(null);
    setSavedList(null);
    setListPurpose('browse');
    setMode('list');

    resetFilters();

    setScrollVersion((previous) => previous + 1);
  };

  const showEditLists = () => {
    if (!canEdit || operation.current) {
      return;
    }

    clearMessages();
    resetWizard();

    setSelectedId(null);
    setSavedList(null);
    setListPurpose('edit');
    setMode('list');

    resetFilters();

    setScrollVersion((previous) => previous + 1);
  };

  const showDetails = (id: string) => {
    if (
      !canView ||
      operation.current ||
      !safeLists.some((list) => list.id === id)
    ) {
      return;
    }

    clearMessages();
    resetWizard();

    setSavedList(null);
    setSelectedId(id);
    setMode('details');
  };

  const startCreate = (withEvent = false) => {
    if (!canCreate || !membersReady || !authorReady || operation.current) {
      return;
    }

    if (withEvent && !canCreateEvent) {
      setFormError('Nie masz uprawnień do powiązania listy z wydarzeniem.');

      return;
    }

    clearMessages();
    resetWizard();

    setSelectedId(null);
    setSavedList(null);
    setListPurpose('browse');

    setForm(
      createAttendanceForm(createAttendanceDraftEntries(safeMembers, false))
    );

    if (withEvent) {
      resetEventFilters();

      setMode('createEvent');
      setEventPickerPurpose('create');
    } else {
      setMode('create');
    }

    setScrollVersion((previous) => previous + 1);
  };

  const startCreateEvent = () => {
    startCreate(true);
  };

  const startEdit = (id: string) => {
    if (!canEdit || !membersReady || !authorReady || operation.current) {
      return;
    }

    const list = safeLists.find((item) => item.id === id);

    if (!list) {
      setFormError('Nie znaleziono listy obecności.');

      return;
    }

    if (!canEditList(list)) {
      setFormError(
        'Listę obecności może edytować wyłącznie jej autor lub administrator.'
      );

      return;
    }

    clearMessages();
    resetWizard();

    originalUpdatedAt.current = list.updatedAt;

    setEditingList(list);
    setSavedList(null);
    setSelectedId(id);
    setSelectedEventId(list.eventId);

    setForm(createAttendanceEditForm(list, safeMembers));

    setStep(1);
    setMode('edit');

    setScrollVersion((previous) => previous + 1);
  };

  const openEventPicker = () => {
    if (!isWizard || !wizardAccess || !canLinkEvent || operation.current) {
      return;
    }

    clearFormError();
    resetEventFilters();

    setSelectedEventId(form.eventId);
    setEventPickerPurpose('link');
  };

  const closeEventPicker = () => {
    if (operation.current) return;

    clearFormError();

    if (eventPickerPurpose === 'create') {
      goHome();
      return;
    }

    setSelectedEventId(form.eventId);
    setEventPickerPurpose(null);
  };

  const selectEvent = (id: string) => {
    if (!canReadEvents || !eventsReady || operation.current) {
      return;
    }

    const event = safeEvents.find((item) => item.id === id);

    if (!event) {
      setFormError('Wybrane wydarzenie nie jest dostępne.');

      return;
    }

    setSelectedEventId(event.id);
    clearFormError();
  };

  const startCreateFromEvent = (eventId: string): boolean => {
    if (
      !canCreateEvent ||
      !eventsReady ||
      !membersReady ||
      !authorReady ||
      operation.current
    ) {
      return false;
    }

    const event = safeEvents.find((item) => item.id === eventId);

    if (!event) {
      setFormError('Nie znaleziono opublikowanego wydarzenia.');

      return false;
    }

    const eventForm = createAttendanceEventForm(event, safeMembers);

    const eligibleIds = new Set(safeMembers.map((member) => member.id));

    clearMessages();
    resetWizard();

    setSelectedId(null);
    setSavedList(null);
    setSelectedEventId(event.id);

    setForm({
      ...eventForm,
      entries: eventForm.entries.filter((entry) =>
        eligibleIds.has(entry.memberId)
      ),
    });

    setMode('createEvent');
    setStep(1);
    setEventPickerPurpose(null);

    setScrollVersion((previous) => previous + 1);

    return true;
  };

  const linkEvent = (
    eventId: string,
    fillDetails = false,
    selectParticipants = false
  ): boolean => {
    if (
      !isWizard ||
      !wizardAccess ||
      !canLinkEvent ||
      !eventsReady ||
      operation.current
    ) {
      return false;
    }

    const event = safeEvents.find((item) => item.id === eventId);

    if (!event) {
      setFormError('Wybrane wydarzenie nie jest dostępne.');

      return false;
    }

    const participantIds = new Set(event.participantIds || []);

    const selectedIds = new Set(
      form.entries
        .filter(
          (entry) =>
            entry.included ||
            (selectParticipants && participantIds.has(entry.memberId))
        )
        .map((entry) => entry.memberId)
    );

    if (selectedIds.size > ATTENDANCE_LIMITS.members) {
      setFormError('Przekroczono maksymalną liczbę uczestników.');

      return false;
    }

    setForm((previous) => ({
      ...previous,
      eventId: event.id,
      name: fillDetails ? event.title : previous.name,
      date: fillDetails ? event.date : previous.date,
      description: fillDetails ? event.description || '' : previous.description,
      entries: selectParticipants
        ? previous.entries.map((entry) => ({
            ...entry,
            included: entry.included || participantIds.has(entry.memberId),
          }))
        : previous.entries,
    }));

    setSelectedEventId(event.id);
    setEventPickerPurpose(null);

    clearFormError();

    return true;
  };

  const confirmSelectedEvent = (
    fillDetails = false,
    selectParticipants = false
  ): boolean => {
    if (!selectedEventId) {
      setFormError('Wybierz wydarzenie.');

      return false;
    }

    if (eventPickerPurpose === 'create') {
      return startCreateFromEvent(selectedEventId);
    }

    if (eventPickerPurpose === 'link') {
      return linkEvent(selectedEventId, fillDetails, selectParticipants);
    }

    return false;
  };

  const unlinkEvent = (): boolean => {
    if (!isWizard || !wizardAccess || operation.current) {
      return false;
    }

    if (requireEvent) {
      setFormError('Ta lista musi być powiązana z wydarzeniem.');

      return false;
    }

    if (!canLinkEvent) {
      setFormError('Nie masz uprawnień do zmiany powiązania.');

      return false;
    }

    setForm((previous) => ({
      ...previous,
      eventId: null,
    }));

    setSelectedEventId(null);
    clearFormError();

    return true;
  };

  const updateForm = (
    values: Partial<Omit<AttendanceFormValues, 'entries'>>
  ) => {
    if (!isWizard || !wizardAccess || operation.current) {
      return;
    }

    if (values.eventId !== undefined && values.eventId !== form.eventId) {
      if (!canLinkEvent) {
        setFormError('Brak uprawnień do zmiany wydarzenia.');

        return;
      }

      if (values.eventId === null && requireEvent) {
        setFormError('Wybierz powiązane wydarzenie.');

        return;
      }

      if (
        values.eventId !== null &&
        !safeEvents.some((event) => event.id === values.eventId)
      ) {
        setFormError('Wybrane wydarzenie nie jest dostępne.');

        return;
      }

      setSelectedEventId(values.eventId);
    }

    setForm((previous) => ({
      ...previous,
      ...values,
    }));

    clearFormError();
  };

  const updateEntry = (
    memberId: string,
    values: Partial<Pick<AttendanceDraftEntry, 'included' | 'status' | 'notes'>>
  ) => {
    if (!isWizard || !wizardAccess || operation.current) {
      return;
    }

    const entry = form.entries.find((item) => item.memberId === memberId);

    if (!entry) return;

    if (
      values.status !== undefined &&
      values.status !== null &&
      !isAttendanceStatus(values.status)
    ) {
      return;
    }

    if (
      values.notes !== undefined &&
      values.notes.length > ATTENDANCE_LIMITS.notes
    ) {
      return;
    }

    if (
      values.included === true &&
      !entry.included &&
      selectedMembers.length >= ATTENDANCE_LIMITS.members
    ) {
      setFormError(
        `Można wybrać maksymalnie ${ATTENDANCE_LIMITS.members} członków.`
      );

      return;
    }

    setForm((previous) => ({
      ...previous,
      entries: previous.entries.map((item) =>
        item.memberId === memberId
          ? {
              ...item,
              ...values,
            }
          : item
      ),
    }));

    clearFormError();
  };

  const setMemberStatus = (memberId: string, status: AttendanceDraftStatus) => {
    updateEntry(memberId, {
      status,
      included: true,
    });
  };

  const setMemberNotes = (memberId: string, notes: string) => {
    updateEntry(memberId, {
      notes,
    });
  };

  const toggleMember = (memberId: string, included?: boolean) => {
    const entry = form.entries.find((item) => item.memberId === memberId);

    if (!entry) return;

    updateEntry(memberId, {
      included: included ?? !entry.included,
    });
  };

  const selectMembers = (memberIds: readonly string[], included: boolean) => {
    if (!isWizard || !wizardAccess || operation.current) {
      return;
    }

    const ids = new Set(memberIds);

    const entries = form.entries.map((entry) =>
      ids.has(entry.memberId)
        ? {
            ...entry,
            included,
          }
        : entry
    );

    const count = entries.filter((entry) => entry.included).length;

    if (count > ATTENDANCE_LIMITS.members) {
      setFormError(
        `Można wybrać maksymalnie ${ATTENDANCE_LIMITS.members} członków.`
      );

      return;
    }

    setForm((previous) => ({
      ...previous,
      entries,
    }));

    clearFormError();
  };

  const selectVisibleMembers = (included: boolean) => {
    selectMembers(
      filteredMembers.map((entry) => entry.memberId),
      included
    );
  };

  const selectAllMembers = (included = true) => {
    selectMembers(
      form.entries.map((entry) => entry.memberId),
      included
    );
  };

  const clearSelectedMembers = () => {
    selectAllMembers(false);
  };

  const selectMembersByGroup = (
    accountType: Member['accountType'],
    included = true
  ) => {
    selectMembers(
      form.entries
        .filter((entry) => entry.accountType === accountType)
        .map((entry) => entry.memberId),
      included
    );
  };

  const selectEventParticipants = (replaceSelection = false): boolean => {
    if (!isWizard || !wizardAccess || !linkedEvent || operation.current) {
      return false;
    }

    const ids = new Set(linkedEvent.participantIds || []);

    const entries = form.entries.map((entry) => ({
      ...entry,
      included: replaceSelection
        ? ids.has(entry.memberId)
        : entry.included || ids.has(entry.memberId),
    }));

    if (
      entries.filter((entry) => entry.included).length >
      ATTENDANCE_LIMITS.members
    ) {
      setFormError('Przekroczono maksymalną liczbę uczestników.');

      return false;
    }

    setForm((previous) => ({
      ...previous,
      entries,
    }));

    clearFormError();

    return true;
  };

  const setMembersStatus = (
    memberIds: readonly string[],
    status: AttendanceDraftStatus,
    onlyUnmarked = false
  ) => {
    if (
      !isWizard ||
      !wizardAccess ||
      operation.current ||
      (status !== null && !isAttendanceStatus(status))
    ) {
      return;
    }

    const ids = new Set(memberIds);

    setForm((previous) => ({
      ...previous,
      entries: previous.entries.map((entry) =>
        entry.included &&
        ids.has(entry.memberId) &&
        (!onlyUnmarked || entry.status === null)
          ? {
              ...entry,
              status,
            }
          : entry
      ),
    }));

    clearFormError();
  };

  const setAllMembersStatus = (
    status: AttendanceDraftStatus,
    onlyUnmarked = false
  ) => {
    setMembersStatus(
      selectedMembers.map((entry) => entry.memberId),
      status,
      onlyUnmarked
    );
  };

  const setVisibleMembersStatus = (
    status: AttendanceDraftStatus,
    onlyUnmarked = false
  ) => {
    setMembersStatus(
      filteredSelectedMembers.map((entry) => entry.memberId),
      status,
      onlyUnmarked
    );
  };

  const clearAttendanceStatuses = () => {
    setAllMembersStatus(null);
  };

  const validateDetailsStep = (): string => {
    const name = form.name.trim();

    if (name.length < 2 || name.length > ATTENDANCE_LIMITS.name) {
      return 'Wprowadź prawidłową nazwę listy obecności.';
    }

    if (!isValidAttendanceDate(form.date)) {
      return 'Wybierz prawidłową datę listy obecności.';
    }

    if (form.description.trim().length > ATTENDANCE_LIMITS.description) {
      return 'Opis listy obecności jest zbyt długi.';
    }

    if (requireEvent && !form.eventId) {
      return 'Wybierz powiązane wydarzenie.';
    }

    const eventChanged = !isEditing || form.eventId !== editingList?.eventId;

    if (
      form.eventId &&
      eventChanged &&
      (!canLinkEvent || !eventsReady || !linkedEvent)
    ) {
      return 'Powiązane wydarzenie nie jest dostępne.';
    }

    return '';
  };

  const validateMembersStep = (): string => {
    if (!membersReady) {
      return 'Dane członków nie są dostępne.';
    }

    if (selectedMembers.length === 0) {
      return 'Wybierz przynajmniej jednego uczestnika.';
    }

    if (selectedMembers.length > ATTENDANCE_LIMITS.members) {
      return `Można wybrać maksymalnie ${ATTENDANCE_LIMITS.members} uczestników.`;
    }

    if (
      new Set(selectedMembers.map((entry) => entry.memberId)).size !==
      selectedMembers.length
    ) {
      return 'Lista zawiera powtarzających się uczestników.';
    }

    const activeIds = new Set(safeMembers.map((member) => member.id));

    const historicalIds = new Set(
      editingList?.entries.map((entry) => entry.memberId) || []
    );

    if (
      selectedMembers.some(
        (entry) =>
          !activeIds.has(entry.memberId) && !historicalIds.has(entry.memberId)
      )
    ) {
      return 'Niektórzy wybrani uczestnicy nie są już aktywni. Sprawdź listę członków.';
    }

    return '';
  };

  const validateAttendanceStep = (): string => {
    const membersError = validateMembersStep();

    if (membersError) {
      return membersError;
    }

    if (selectedMembers.some((entry) => !isAttendanceStatus(entry.status))) {
      return 'Oznacz obecność wszystkich wybranych uczestników.';
    }

    if (
      selectedMembers.some(
        (entry) => entry.notes.trim().length > ATTENDANCE_LIMITS.notes
      )
    ) {
      return 'Uwagi jednego z uczestników są zbyt długie.';
    }

    return '';
  };

  const validateStep = (targetStep: WizardStep): string => {
    switch (targetStep) {
      case 1:
        return validateDetailsStep();

      case 2:
        return validateMembersStep();

      case 3:
        return validateAttendanceStep();

      case 4: {
        const validation = validateAttendanceForm(form, requireEvent);

        return validation.valid
          ? ''
          : Object.values(validation.errors)[0] || 'Formularz zawiera błędy.';
      }

      default:
        return 'Nieprawidłowy etap kreatora.';
    }
  };

  const stepError = isWizard ? validateStep(step) : '';

  const canContinue =
    isWizard &&
    wizardReady &&
    !isSelectingEvent &&
    !busy &&
    step < 4 &&
    !stepError;

  const canGoBack = isWizard && !busy && !isSelectingEvent && step > 1;

  const canSave =
    isWizard &&
    wizardReady &&
    !isSelectingEvent &&
    !busy &&
    step === 4 &&
    !validateDetailsStep() &&
    !validateMembersStep() &&
    !validateAttendanceStep() &&
    validateAttendanceForm(form, requireEvent).valid;

  const nextStep = (): boolean => {
    if (
      !isWizard ||
      !wizardReady ||
      isSelectingEvent ||
      operation.current ||
      step >= 4
    ) {
      return false;
    }

    const error = validateStep(step);

    if (error) {
      setFormError(error);
      return false;
    }

    clearFormError();
    resetMemberFilters();

    setStep((previous) => Math.min(previous + 1, 4) as WizardStep);

    return true;
  };

  const previousStep = (): boolean => {
    if (!isWizard || isSelectingEvent || operation.current || step <= 1) {
      return false;
    }

    clearFormError();
    resetMemberFilters();

    setStep((previous) => Math.max(previous - 1, 1) as WizardStep);

    return true;
  };

  const goToStep = (targetStep: WizardStep): boolean => {
    if (
      !isWizard ||
      isSelectingEvent ||
      operation.current ||
      ![1, 2, 3, 4].includes(targetStep)
    ) {
      return false;
    }

    if (targetStep > step) {
      if (!wizardReady) {
        return false;
      }

      for (let current = 1; current < targetStep; current += 1) {
        const error = validateStep(current as WizardStep);

        if (error) {
          setFormError(error);
          setStep(current as WizardStep);

          return false;
        }
      }
    }

    clearFormError();
    resetMemberFilters();
    setStep(targetStep);

    return true;
  };

  const cancelWizard = () => {
    if (operation.current) return;

    if (isEditing) {
      showEditLists();
      return;
    }

    goHome();
  };

  const backToLists = () => {
    if (operation.current) return;

    if (listPurpose === 'edit') {
      showEditLists();
      return;
    }

    showLists();
  };

  const goBack = () => {
    if (operation.current) return;

    if (isSelectingEvent) {
      closeEventPicker();
      return;
    }

    if (isWizard && step > 1) {
      previousStep();
      return;
    }

    if (isWizard) {
      cancelWizard();
      return;
    }

    if (mode === 'details') {
      backToLists();
      return;
    }

    goHome();
  };

  const save = async (): Promise<boolean> => {
    if (operation.current || !isWizard || isSelectingEvent) {
      return false;
    }

    if (!wizardReady || !safeAuthor || safeAuthor.id !== userId) {
      setFormError('Brak uprawnień lub danych wymaganych do zapisania listy.');

      return false;
    }

    if (step !== 4) {
      setFormError('Przejdź do podsumowania listy przed zapisaniem.');

      return false;
    }

    const detailsError = validateDetailsStep();

    if (detailsError) {
      setStep(1);
      setFormError(detailsError);
      return false;
    }

    const selectionError = validateMembersStep();

    if (selectionError) {
      setStep(2);
      setFormError(selectionError);
      return false;
    }

    const attendanceError = validateAttendanceStep();

    if (attendanceError) {
      setStep(3);
      setFormError(attendanceError);
      return false;
    }

    const validation = validateAttendanceForm(form, requireEvent);

    if (!validation.valid) {
      setFormError(
        Object.values(validation.errors)[0] || 'Formularz zawiera błędy.'
      );

      return false;
    }

    const editing = isEditing;

    const currentUserId = userId;

    const currentOperation = ++operationVersion.current;

    const expectedUpdatedAt = originalUpdatedAt.current;

    const currentEditingList = editingList;

    const operationIsCurrent = () =>
      operationVersion.current === currentOperation &&
      sessionUserId.current === currentUserId;

    operation.current = true;
    setBusy(true);
    clearMessages();

    try {
      const input = toAttendanceInput(form, requireEvent);

      let id: string;

      if (editing) {
        if (
          !currentEditingList ||
          !selectedId ||
          currentEditingList.id !== selectedId ||
          !canEditList(currentEditingList)
        ) {
          throw new Error('Nie masz uprawnień do edycji tej listy.');
        }

        await updateAttendanceList(
          {
            ...input,
            id: selectedId,
          },
          expectedUpdatedAt
        );

        id = selectedId;
      } else {
        if (!canCreate) {
          throw new Error('Brak uprawnień do tworzenia list obecności.');
        }

        id = await createAttendanceList(input);
      }

      if (!operationIsCurrent()) {
        return false;
      }

      let saved: AttendanceList | null = null;

      try {
        saved = await getAttendanceById(id);
      } catch {
        saved = null;
      }

      if (!operationIsCurrent()) {
        return false;
      }

      setSavedList(saved);
      setSelectedId(id);
      setEditingList(null);
      setSelectedEventId(null);
      setEventPickerPurpose(null);
      setStep(1);
      setMode('details');
      setForm(createAttendanceForm());

      originalUpdatedAt.current = null;

      resetMemberFilters();

      setSuccess(
        editing
          ? 'Zmiany na liście obecności zostały zapisane.'
          : 'Lista obecności została dodana.'
      );

      setScrollVersion((previous) => previous + 1);

      return true;
    } catch (error) {
      if (operationIsCurrent()) {
        setFormError(
          getErrorMessage(error, 'Nie udało się zapisać listy obecności.')
        );
      }

      return false;
    } finally {
      if (operationIsCurrent()) {
        operation.current = false;
        setBusy(false);
      }
    }
  };

  useEffect(() => {
    if (!ready || !canView || !userId || operation.current) return;

    const routeKey = `${userId}:${location.key}:${location.search}`;
    if (handledRoute.current === routeKey) return;

    const params = new URLSearchParams(location.search);
    const requestedMode = params.get('mode');
    const eventId = params.get('eventId');
    const listId = params.get('listId');

    if (requestedMode === 'createEvent' && eventId) {
      if (!canCreateEvent) {
        handledRoute.current = routeKey;
        setFormError('Brak uprawnień do tworzenia listy z wydarzenia.');
        return;
      }

      if (!eventsReady || !membersReady || !authorReady) return;

      handledRoute.current = routeKey;
      startCreateFromEvent(eventId);
      return;
    }

    if (listId) {
      if (!listsReady) return;

      handledRoute.current = routeKey;
      if (!safeLists.some((list) => list.id === listId)) {
        setFormError('Nie znaleziono listy obecności.');
        return;
      }

      showDetails(listId);
      return;
    }

    if (requestedMode === 'list') {
      if (!listsReady) return;

      handledRoute.current = routeKey;
      showLists();
      if (eventId) {
        setFilters({ ...getInitialListFilters(), eventId });
      }
      return;
    }

    handledRoute.current = routeKey;
  });

  const editingListChanged = Boolean(
    editingList &&
      safeLists.some((list) => {
        if (list.id !== editingList.id) {
          return false;
        }

        const original = originalUpdatedAt.current;

        if (original === null && list.updatedAt === null) {
          return false;
        }

        if (original === null || list.updatedAt === null) {
          return true;
        }

        return !original.isEqual(list.updatedAt);
      })
  );

  const progress = Math.round((step / WIZARD_STEPS.length) * 100);

  const allVisibleMembersSelected =
    filteredMembers.length > 0 &&
    filteredMembers.every((entry) => entry.included);

  const someVisibleMembersSelected = filteredMembers.some(
    (entry) => entry.included
  );

  return {
    ready,
    userId,
    isAdministrator,

    mode,
    step,
    steps: WIZARD_STEPS,
    totalSteps: WIZARD_STEPS.length,
    progress,

    listPurpose,
    eventPickerPurpose,

    isWizard,
    isCreating,
    isEditing,
    isSelectingEvent,
    isSelectingEditList,
    requireEvent,

    members: safeMembers,
    lists: safeLists,
    events: safeEvents,
    author: safeAuthor,

    selectedId,
    selectedList,
    selectedEventId,
    selectedEvent,
    linkedEvent,
    linkedEventName,
    editingList,
    editingListChanged,

    recentLists,
    editableLists,
    displayedLists,
    filteredLists,
    filteredEditableLists,
    filteredEvents,

    form,
    filters,
    setFilters,
    eventFilters,
    setEventFilters,
    memberFilters,
    setMemberFilters,
    memberSelectionFilter,
    setMemberSelectionFilter,

    filteredMembers,
    selectedMembers,
    unselectedMembers,
    unmarkedMembers,
    filteredSelectedMembers,

    selectedCount: selectedMembers.length,
    unselectedCount: unselectedMembers.length,
    unmarkedCount: unmarkedMembers.length,

    allVisibleMembersSelected,
    someVisibleMembersSelected,

    statistics,
    memberStatistics,
    authors,
    eventOptions,
    availableEventOptions,

    hasListFilters,
    hasEventFilters,
    hasMemberFilters,

    canView,
    canCreate,
    canCreateEvent,
    canEdit,
    canEditList,
    canEditAttendanceList: canEditList,
    canExport,
    canStatistics,
    canReadMembers,
    canReadEvents,
    canLinkEvent,

    listsReady,
    membersReady,
    eventsReady,
    authorReady,
    wizardReady,

    canContinue,
    canGoBack,
    canSave,
    stepError,

    loading:
      auth.loading || !auth.initialized || permissions.loading || listsLoading,

    listsLoading,
    membersLoading,
    eventsLoading,
    authorLoading,

    busy,
    saving: busy,

    listsError,
    membersError,
    eventsError,
    authorError,
    formError,
    success,

    setFormError,
    clearFormError,
    clearSuccess,
    clearMessages,

    refresh,
    resetFilters,
    resetEventFilters,
    resetMemberFilters,

    goHome,
    goBack,
    backToLists,
    showLists,
    showEditLists,
    showDetails,

    startCreate,
    startCreateEvent,
    startCreateFromEvent,
    startEdit,

    openEventPicker,
    closeEventPicker,
    selectEvent,
    confirmSelectedEvent,
    linkEvent,
    unlinkEvent,

    updateForm,
    updateEntry,
    setMemberStatus,
    setMemberNotes,
    toggleMember,

    selectMembers,
    selectVisibleMembers,
    selectAllMembers,
    clearSelectedMembers,
    selectMembersByGroup,
    selectEventParticipants,

    setMembersStatus,
    setAllMembersStatus,
    setVisibleMembersStatus,
    clearAttendanceStatuses,

    validateStep,
    nextStep,
    previousStep,
    goToStep,
    cancelWizard,

    save,
  };
}

export default useAttendance;

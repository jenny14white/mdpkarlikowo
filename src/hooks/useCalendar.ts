import { useEffect, useMemo, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS } from '../config/permissions';
import {
  subscribePersonalCalendarEvents,
  subscribeUnitCalendarEvents,
} from '../services/eventsService';
import {
  getEventStart,
  isEventVisibleInPersonalCalendar,
  isEventVisibleInUnitCalendar,
  type EventRecord,
} from '../types/event';
import {
  type CalendarView,
  type CalendarScope,
  type CalendarFilters,
  DEFAULT_CALENDAR_FILTERS,
  calendarStartOfDay,
  getCalendarRange,
  getCalendarMonthRange,
  getCalendarDates,
  getCalendarHolidays,
  createCalendarCells,
  filterCalendarEvents,
  sortCalendarEvents,
  isEventInCalendarRange,
  moveCalendarDate,
  formatCalendarTitle,
} from '../types/calendar';

export type CalendarMode = 'system' | 'youth';

interface CalendarData {
  key: string;
  events: EventRecord[];
  loading: boolean;
  error: string | null;
}

export function useCalendar(mode: CalendarMode = 'system') {
  const auth = useAuth();
  const permissions = usePermissions();

  const ready = auth.initialized && !auth.loading && !permissions.loading;

  const canView = Boolean(
    ready &&
      auth.isAuthenticated &&
      auth.isActive &&
      !auth.error &&
      !permissions.error &&
      (mode === 'youth'
        ? permissions.hasPermission(PERMISSIONS.YOUTH_VIEW) &&
          permissions.hasPermission(PERMISSIONS.YOUTH_CALENDAR_VIEW)
        : permissions.hasPermission(PERMISSIONS.CALENDAR_VIEW))
  );

  // W strefie MDP zawsze obowiązuje zakres osobisty.
  // Nie udostępniamy przełącznika do kalendarza całej jednostki.
  const canViewAll =
    mode === 'system' &&
    canView &&
    permissions.hasPermission(PERMISSIONS.CALENDAR_VIEW_ALL);

  const canViewUnit = canViewAll;
  const userId = canView ? auth.user?.id ?? '' : '';
  const accountType = canView ? auth.user?.accountType ?? '' : '';

  const [view, setView] = useState<CalendarView>('month');
  const [scope, setScope] = useState<CalendarScope>('personal');
  const [date, setDate] = useState(() => calendarStartOfDay(new Date()));
  const [today, setToday] = useState(() => new Date());
  const [filters, setFilters] = useState<CalendarFilters>({
    ...DEFAULT_CALENDAR_FILTERS,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<CalendarData>({
    key: '',
    events: [],
    loading: true,
    error: null,
  });

  const activeScope: CalendarScope =
    scope === 'all' && canViewUnit ? 'all' : 'personal';

  const dataKey = userId
    ? `${mode}:${userId}:${accountType}:${activeScope}:${version}`
    : '';

  useEffect(() => {
    const timer = window.setInterval(() => {
      setToday(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setScope('personal');
    setSelectedId(null);
    setFilters({ ...DEFAULT_CALENDAR_FILTERS });
  }, [userId, mode]);

  useEffect(() => {
    setSelectedId(null);
  }, [activeScope, accountType, mode]);

  useEffect(() => {
    if (!canViewUnit && scope === 'all') {
      setScope('personal');
      setSelectedId(null);
    }
  }, [canViewUnit, scope]);

  useEffect(() => {
    if (!dataKey || !userId) {
      setData({ key: '', events: [], loading: false, error: null });
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | undefined;

    setData({ key: dataKey, events: [], loading: true, error: null });

    const onData = (receivedEvents: EventRecord[]) => {
      if (!active) return;

      const uniqueEvents = new Map<string, EventRecord>();

      receivedEvents.forEach((event) => {
        if (event.publicationStatus !== 'published') return;

        const visible =
          activeScope === 'all'
            ? isEventVisibleInUnitCalendar(event)
            : isEventVisibleInPersonalCalendar(event, {
                id: userId,
                accountType,
              });

        if (visible) uniqueEvents.set(event.id, event);
      });

      setData({
        key: dataKey,
        events: sortCalendarEvents(Array.from(uniqueEvents.values())),
        loading: false,
        error: null,
      });
    };

    const onError = (error: Error) => {
      if (!active) return;

      setData({
        key: dataKey,
        events: [],
        loading: false,
        error: error.message || 'Nie udało się pobrać wydarzeń kalendarza.',
      });

      setSelectedId(null);
    };

    try {
      unsubscribe =
        activeScope === 'all'
          ? subscribeUnitCalendarEvents(onData, onError)
          : subscribePersonalCalendarEvents(onData, onError);
    } catch (error) {
      onError(
        error instanceof Error
          ? error
          : new Error('Nie udało się pobrać kalendarza.')
      );
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [dataKey, activeScope, userId, accountType]);

  const events = useMemo(() => {
    if (!canView || data.key !== dataKey || data.error) return [];

    return data.events.filter((event) => {
      if (event.publicationStatus !== 'published') return false;

      return activeScope === 'all'
        ? isEventVisibleInUnitCalendar(event)
        : isEventVisibleInPersonalCalendar(event, {
            id: userId,
            accountType,
          });
    });
  }, [canView, data, dataKey, activeScope, userId, accountType]);

  const loading = canView && (data.key !== dataKey || data.loading);
  const error = canView && data.key === dataKey ? data.error : null;

  const range = useMemo(() => getCalendarRange(date, view), [date, view]);

  const displayRange = useMemo(
    () => (view === 'month' ? getCalendarMonthRange(date) : range),
    [date, view, range]
  );

  const filteredEvents = useMemo(
    () => filterCalendarEvents(events, filters),
    [events, filters]
  );

  const visibleEvents = useMemo(
    () =>
      filteredEvents.filter((event) => isEventInCalendarRange(event, range)),
    [filteredEvents, range]
  );

  const holidays = useMemo(
    () => (filters.showHolidays ? getCalendarHolidays(displayRange) : []),
    [displayRange, filters.showHolidays]
  );

  const cells = useMemo(
    () =>
      createCalendarCells(
        getCalendarDates(displayRange),
        filteredEvents,
        holidays,
        date,
        today
      ),
    [displayRange, filteredEvents, holidays, date, today]
  );

  const upcomingEvents = useMemo(
    () =>
      sortCalendarEvents(
        events.filter(
          (event) => getEventStart(event).getTime() >= today.getTime()
        )
      ).slice(0, 5),
    [events, today]
  );

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedId) ?? null,
    [events, selectedId]
  );

  useEffect(() => {
    if (
      selectedId &&
      !loading &&
      !events.some((event) => event.id === selectedId)
    ) {
      setSelectedId(null);
    }
  }, [selectedId, loading, events]);

  function move(direction: number) {
    if (!Number.isFinite(direction)) return;

    setDate((previous) => moveCalendarDate(previous, view, direction));
  }

  function goToday() {
    const currentDate = new Date();
    setDate(calendarStartOfDay(currentDate));
    setToday(currentDate);
  }

  function openDay(day: Date) {
    if (Number.isNaN(day.getTime())) return;

    setDate(calendarStartOfDay(day));
    setView('day');
  }

  function changeScope(value: CalendarScope) {
    if (!canView) return;
    if (value === 'all' && !canViewUnit) return;
    if (value !== 'personal' && value !== 'all') return;

    setSelectedId(null);
    setScope(value);
  }

  function updateFilters(values: Partial<CalendarFilters>) {
    setFilters((previous) => ({ ...previous, ...values }));
  }

  function resetFilters() {
    setFilters({ ...DEFAULT_CALENDAR_FILTERS });
  }

  function refresh() {
    if (!canView) return;
    setSelectedId(null);
    setVersion((previous) => previous + 1);
  }

  function openEvent(id: string) {
    if (!canView || loading || error) return;

    if (events.some((event) => event.id === id)) setSelectedId(id);
  }

  function closeEvent() {
    setSelectedId(null);
  }

  return {
    mode,
    ready,
    canView,
    canViewAll,
    canViewUnit,
    userId,
    accountType,
    view,
    setView,
    scope: activeScope,
    setScope: changeScope,
    date,
    setDate,
    today,
    title: formatCalendarTitle(date, view),
    range,
    displayRange,
    events,
    filteredEvents,
    visibleEvents,
    holidays,
    cells,
    upcomingEvents,
    selectedEvent,
    filters,
    updateFilters,
    resetFilters,
    loading,
    error,
    move,
    goToday,
    openDay,
    openEvent,
    closeEvent,
    refresh,
  };
}

export default useCalendar;

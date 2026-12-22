import { useEffect, useMemo, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS } from '../config/permissions';
import { subscribeMembers } from '../services/membersService';
import { subscribeAttendanceLists } from '../services/attendanceService';
import { subscribeEquipmentAssignments } from '../services/equipmentService';
import { subscribeAuditLogs } from '../services/auditService';
import {
  subscribeEvents,
  subscribePersonalCalendarEvents,
  subscribeUnitCalendarEvents,
} from '../services/eventsService';
import { isActiveEquipmentAssignment } from '../types/equipment';
import type { Member } from '../types/member';
import type { AttendanceList } from '../types/attendance';
import type { EquipmentAssignment } from '../types/equipment';
import type { EventRecord } from '../types/event';
import type { AuditLog } from '../types/audit';

export type HomeScope = 'personal' | 'unit';
export const HOME_TIME_ZONE = 'Europe/Warsaw';

type Resource<T> = {
  key: string;
  items: T[];
  loading: boolean;
  error: string | null;
};

type Subscribe<T> = (
  next: (items: T[]) => void,
  fail: (error: Error | string) => void
) => () => void;

function useResource<T>(key: string, subscribe: Subscribe<T>) {
  const [data, setData] = useState<Resource<T>>({
    key: '',
    items: [],
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!key) {
      setData({ key: '', items: [], loading: false, error: null });
      return;
    }

    let active = true;
    setData({ key, items: [], loading: true, error: null });

    const fail = (error: Error | string) => {
      if (active) {
        setData({
          key,
          items: [],
          loading: false,
          error: typeof error === 'string' ? error : error.message,
        });
      }
    };

    let stop: (() => void) | undefined;

    try {
      stop = subscribe((items) => {
        if (active) {
          setData({ key, items, loading: false, error: null });
        }
      }, fail);
    } catch (error) {
      fail(error instanceof Error ? error : String(error));
    }

    return () => {
      active = false;
      stop?.();
    };
  }, [key, subscribe]);

  return key && data.key === key
    ? data
    : { key, items: [] as T[], loading: Boolean(key), error: null };
}

function subscribeHomeActivity(
  next: (items: AuditLog[]) => void,
  fail: (error: Error | string) => void
) {
  return subscribeAuditLogs((page) => next(page.items.slice(0, 4)), fail, true);
}

function activityTargetName(log: AuditLog): string {
  if (log.targetName?.trim()) {
    return log.targetName;
  }

  switch (log.module) {
    case 'events':
      return 'Wydarzenie';
    case 'attendance':
      return 'Lista obecności';
    case 'equipment':
      return 'Wyposażenie';
    case 'members':
      return 'Dane członka';
    case 'users':
      return 'Konto użytkownika';
    case 'permissions':
      return 'Role i uprawnienia';
    case 'files':
      return 'Dokumenty';
    case 'settings':
      return 'Ustawienia';
    default:
      return 'System';
  }
}

export function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

const warsawDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: HOME_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const warsawTime = new Intl.DateTimeFormat('pl-PL', {
  timeZone: HOME_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function count<T>(resource: Resource<T>, value: number) {
  return resource.key && !resource.loading && !resource.error ? value : null;
}

export function useHome() {
  const a = useAuth();
  const p = usePermissions();

  const ready =
    a.initialized &&
    !a.loading &&
    !p.loading &&
    a.isAuthenticated &&
    a.isActive &&
    !a.error &&
    !p.error;

  const canView = ready && p.hasPermission(PERMISSIONS.HOME_VIEW);
  const id = canView ? a.user?.id ?? '' : '';

  const has = (permission: string) =>
    Boolean(
      id && p.hasPermission(permission as Parameters<typeof p.hasPermission>[0])
    );

  const access = {
    home: Boolean(id),
    statistics: has(PERMISSIONS.HOME_STATISTICS),
    activity: has(PERMISSIONS.HOME_ACTIVITY),
    members: has('members.view') && has('users.view'),
    events: has('events.view'),
    calendar: has('calendar.view'),
    attendance: has('attendance.view'),
    equipment: has('equipment.view'),
    audit: has('auditLogs.view'),
  };

  const canViewUnit =
    access.calendar && p.hasPermission(PERMISSIONS.CALENDAR_VIEW_ALL);

  const [requestedScope, setRequestedScope] = useState<HomeScope>('personal');

  useEffect(() => {
    setRequestedScope('personal');
  }, [id]);

  useEffect(() => {
    if (!canViewUnit) setRequestedScope('personal');
  }, [canViewUnit]);

  const setScope = (value: HomeScope) => {
    if (value === 'personal' || (value === 'unit' && canViewUnit)) {
      setRequestedScope(value);
    }
  };

  const scope = canViewUnit ? requestedScope : 'personal';

  const [version, setVersion] = useState(0);

  const key = (allowed: boolean) =>
    allowed && id ? `${id}:${a.user?.accountType ?? ''}:${version}` : '';

  const members = useResource<Member>(
    key(access.statistics && access.members),
    subscribeMembers
  );

  const personal = useResource<EventRecord>(
    key(access.calendar),
    subscribePersonalCalendarEvents
  );

  const unit = useResource<EventRecord>(
    key(canViewUnit && scope === 'unit'),
    subscribeUnitCalendarEvents
  );

  const managed = useResource<EventRecord>(
    key(access.events && !access.calendar),
    subscribeEvents
  );

  const events = access.calendar
    ? scope === 'unit'
      ? unit
      : personal
    : managed;

  const attendance = useResource<AttendanceList>(
    key(access.attendance && (access.statistics || access.calendar)),
    subscribeAttendanceLists
  );

  const equipment = useResource<EquipmentAssignment>(
    key(access.statistics && access.equipment),
    subscribeEquipmentAssignments
  );

  const audit = useResource<AuditLog>(
    key(access.activity),
    subscribeHomeActivity
  );

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const today = warsawDate.format(now);
  const time = warsawTime.format(now);
  const end = shiftDate(today, 6);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const monday = shiftDate(today, -((weekday + 6) % 7));
  const sunday = shiftDate(monday, 6);

  const published = useMemo(
    () => events.items.filter((e) => e.publicationStatus === 'published'),
    [events.items]
  );

  const upcoming = useMemo(
    () =>
      published
        .filter(
          (e) =>
            e.endDate > today ||
            (e.endDate === today &&
              (e.allDay || !e.endTime || e.endTime > time.slice(0, 5)))
        )
        .sort(
          (a, b) =>
            a.startDate.localeCompare(b.startDate) ||
            (a.startTime ?? '').localeCompare(b.startTime ?? '')
        ),
    [published, today, time]
  );

  const stats = access.statistics
    ? {
        members: count(
          members,
          members.items.filter((m) => m.status === 'active').length
        ),
        events: count(
          events,
          upcoming.filter((e) => e.startDate <= end).length
        ),
        attendance: count(
          attendance,
          attendance.items.filter((l) => l.date >= monday && l.date <= sunday)
            .length
        ),
        equipment: count(
          equipment,
          equipment.items.filter(isActiveEquipmentAssignment).length
        ),
      }
    : { members: null, events: null, attendance: null, equipment: null };

  const deadlines = upcoming
    .filter(
      (e) =>
        e.declarationsEnabled &&
        e.declarationsCloseAt &&
        e.declarationsCloseAt.toMillis() >= now.getTime()
    )
    .sort(
      (a, b) =>
        a.declarationsCloseAt!.toMillis() - b.declarationsCloseAt!.toMillis()
    );

  const activity = useMemo(() => {
    if (!access.activity) return [];

    const getPath = (log: AuditLog): string | null => {
      const targetId = log.targetId ? encodeURIComponent(log.targetId) : '';

      switch (log.module) {
        case 'events':
          if (access.events) {
            return targetId ? `/wydarzenia?eventId=${targetId}` : '/wydarzenia';
          }
          if (access.calendar) return '/kalendarz';
          break;

        case 'attendance':
          if (access.attendance) {
            return targetId ? `/obecnosci?listId=${targetId}` : '/obecnosci';
          }
          break;

        case 'equipment':
          if (access.equipment) return '/wyposazenie';
          break;

        case 'members':
          if (access.members) return '/czlonkowie';
          break;

        default:
          break;
      }

      return access.audit ? '/dziennik-zdarzen' : null;
    };

    return audit.items
      .filter((log) => Boolean(id && log.actorId === id))
      .map((log) => {
        const path = getPath(log);

        return {
          id: log.id,
          name: activityTargetName(log),
          type: log.description,
          date: log.createdAt.toMillis(),
          path: path ?? '/',
          canOpen: path !== null,
        };
      })
      .filter((log) => log.date > 0)
      .sort((a, b) => b.date - a.date || b.id.localeCompare(a.id))
      .slice(0, 4);
  }, [
    id,
    audit.items,
    access.activity,
    access.events,
    access.calendar,
    access.attendance,
    access.equipment,
    access.members,
    access.audit,
  ]);

  return {
    access,
    stats,
    now,
    today,
    time,
    scope,
    setScope,
    canViewUnit,
    published,
    upcoming,
    deadlines,
    activity,
    activityLoading: audit.loading,
    activityError: audit.error,
    events,
    attendance,
    members,
    equipment,
    refresh: () => setVersion((v) => v + 1),
  };
}

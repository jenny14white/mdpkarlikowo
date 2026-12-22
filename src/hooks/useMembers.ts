import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS } from '../config/permissions';
import { subscribeMembers } from '../services/membersService';
import type { Member, MemberFilters } from '../types/member';

const DEFAULT_FILTERS: MemberFilters = {
  search: '',
  type: 'all',
  status: 'all',
};

export function useMembers() {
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

  // Lista członków jest pobierana z kolekcji users.
  const canView = Boolean(
    ready &&
      p.hasPermission(PERMISSIONS.MEMBERS_VIEW) &&
      p.hasPermission(PERMISSIONS.USERS_VIEW)
  );

  // Poszczególne zakresy danych pozostają rozdzielone.
  const canViewMemberDetails =
    canView && p.hasPermission(PERMISSIONS.MEMBERS_VIEW_SENSITIVE);

  const canViewPrivateData =
    canViewMemberDetails &&
    p.hasPermission(PERMISSIONS.USERS_VIEW_PRIVATE_DATA);

  const canViewGuardianData =
    canViewMemberDetails &&
    p.hasPermission(PERMISSIONS.USERS_VIEW_GUARDIAN_DATA);

  // Obecny getMemberDetails pobiera wszystkie trzy dokumenty razem.
  // Zachowujemy warunek zgodności z aktualnym serwisem i interfejsem.
  const canSensitive =
    canViewMemberDetails && canViewPrivateData && canViewGuardianData;

  const canEdit =
    canSensitive &&
    p.hasPermission(PERMISSIONS.MEMBERS_EDIT) &&
    p.hasPermission(PERMISSIONS.MEMBERS_EDIT_SENSITIVE);

  const canExport = canView && p.hasPermission(PERMISSIONS.MEMBERS_EXPORT);

  const key = canView ? a.user?.id ?? '' : '';

  const [data, setData] = useState<{
    key: string;
    items: Member[];
    loading: boolean;
    error: string;
  }>({
    key: '',
    items: [],
    loading: true,
    error: '',
  });

  const [filters, setFilters] = useState<MemberFilters>({
    ...DEFAULT_FILTERS,
  });

  const [version, setVersion] = useState(0);

  useEffect(() => {
    setFilters({ ...DEFAULT_FILTERS });
  }, [key]);

  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;

    setData({
      key,
      items: [],
      loading: Boolean(key),
      error: '',
    });

    if (!key) return;

    const fail = (cause: unknown) => {
      if (!active) return;

      setData({
        key,
        items: [],
        loading: false,
        error:
          cause instanceof Error
            ? cause.message
            : 'Nie udało się pobrać członków.',
      });
    };

    try {
      stop = subscribeMembers((items) => {
        if (!active) return;

        setData({
          key,
          items,
          loading: false,
          error: '',
        });
      }, fail);
    } catch (cause) {
      fail(cause);
    }

    return () => {
      active = false;
      stop?.();
    };
  }, [key, version]);

  const members = canView && data.key === key && !data.error ? data.items : [];

  const q = filters.search.trim().toLocaleLowerCase('pl');

  const filtered = members
    .filter(
      (m) =>
        (filters.type === 'all' || m.accountType === filters.type) &&
        (filters.status === 'all' || m.status === filters.status) &&
        `${m.firstName} ${m.lastName} ${m.email}`
          .toLocaleLowerCase('pl')
          .includes(q)
    )
    .sort(
      (a, b) =>
        a.lastName.localeCompare(b.lastName, 'pl') ||
        a.firstName.localeCompare(b.firstName, 'pl')
    );

  return {
    members,
    filtered,
    filters,
    setFilters,
    canView,
    canSensitive,
    canViewMemberDetails,
    canViewPrivateData,
    canViewGuardianData,
    canEdit,
    canExport,
    loading:
      !a.initialized ||
      a.loading ||
      p.loading ||
      (canView && (data.key !== key || data.loading)),
    error: canView && data.key === key ? data.error : '',
    refresh: () => {
      if (canView) setVersion((v) => v + 1);
    },
  };
}

export default useMembers;

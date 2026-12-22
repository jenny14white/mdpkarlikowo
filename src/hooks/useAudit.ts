import { useEffect, useMemo, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS } from '../config/permissions';
import { getAuditPage, type AuditCursor } from '../services/auditService';
import {
  DEFAULT_AUDIT_FILTERS,
  filterAuditLogs,
  type AuditFilters,
  type AuditLog,
} from '../types/audit';

export function useAudit() {
  const auth = useAuth();
  const permissions = usePermissions();
  const ready = auth.initialized && !auth.loading && !permissions.loading;

  const canView = Boolean(
    ready &&
      auth.isAuthenticated &&
      auth.isActive &&
      !auth.error &&
      !permissions.error &&
      permissions.hasPermission(PERMISSIONS.AUDIT_LOGS_VIEW)
  );
  const canViewDetails =
    canView && permissions.hasPermission(PERMISSIONS.AUDIT_LOGS_VIEW_DETAILS);
  const canExport =
    canView && permissions.hasPermission(PERMISSIONS.AUDIT_LOGS_EXPORT);

  const userId = canView ? auth.user?.id ?? '' : '';
  const [version, setVersion] = useState(0);
  const [filters, setFilters] = useState<AuditFilters>({
    ...DEFAULT_AUDIT_FILTERS,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    key: string;
    items: AuditLog[];
    loading: boolean;
    error: string | null;
  }>({ key: '', items: [], loading: true, error: null });

  const key = userId ? JSON.stringify([userId, version]) : '';

  useEffect(() => {
    setFilters({ ...DEFAULT_AUDIT_FILTERS });
    setSelectedId(null);
    setPage(1);
  }, [userId]);

  useEffect(() => {
    if (!canViewDetails) setSelectedId(null);
  }, [canViewDetails]);

  useEffect(() => {
    if (!key) {
      setData({ key: '', items: [], loading: false, error: null });
      return;
    }

    let active = true;
    setData({ key, items: [], loading: true, error: null });

    async function load() {
      try {
        let cursor: AuditCursor | null = null;
        const items = new Map<string, AuditLog>();
        const seenCursors = new Set<string>();

        do {
          const result = await getAuditPage(cursor);

          if (!active) return;

          result.items.forEach((item) => items.set(item.id, item));

          if (!result.hasMore) {
            cursor = null;
          } else {
            if (!result.cursor || seenCursors.has(result.cursor.id)) {
              throw new Error(
                'Nie udało się przejść do następnej strony dziennika.'
              );
            }
            cursor = result.cursor;
            seenCursors.add(cursor.id);
          }
        } while (cursor && active);

        if (active) {
          setData({
            key,
            items: Array.from(items.values()),
            loading: false,
            error: null,
          });
        }
      } catch (error) {
        if (active) {
          setData({
            key,
            items: [],
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : 'Nie udało się pobrać dziennika.',
          });
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [key]);

  const current = Boolean(canView && key && data.key === key);

  const logs = useMemo(
    () => (current && !data.error ? data.items : []),
    [current, data.items, data.error]
  );

  const filteredLogs = useMemo(
    () => filterAuditLogs(logs, filters),
    [logs, filters]
  );

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const visibleLogs = filteredLogs.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const selectedLog = canViewDetails
    ? logs.find((log) => log.id === selectedId) ?? null
    : null;

  function updateFilters(values: Partial<AuditFilters>) {
    if (!canView) return;
    setFilters((previous) => ({ ...previous, ...values }));
    setPage(1);
    setSelectedId(null);
  }

  return {
    ready,
    canView,
    canViewDetails,
    canExport,
    loading: Boolean(key && (!current || data.loading)),
    error: current ? data.error : null,
    logs,
    filteredLogs,
    visibleLogs,
    filters,
    updateFilters,
    resetFilters: () => updateFilters(DEFAULT_AUDIT_FILTERS),
    page: currentPage,
    pageSize,
    totalPages,
    setPage: (value: number) => {
      if (!canView || !Number.isFinite(value)) return;
      setPage(Math.max(1, Math.min(totalPages, Math.trunc(value))));
    },
    selectedLog,
    openDetails: (id: string) => {
      if (canViewDetails && logs.some((log) => log.id === id)) {
        setSelectedId(id);
      }
    },
    closeDetails: () => setSelectedId(null),
    refresh: () => {
      if (!canView) return;
      setSelectedId(null);
      setVersion((value) => value + 1);
    },
  };
}

export type UseAuditReturn = ReturnType<typeof useAudit>;
export default useAudit;

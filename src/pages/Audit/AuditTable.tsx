import { ChevronLeft, ChevronRight, Eye, ClipboardList } from 'lucide-react';
import type { UseAuditReturn } from '../../hooks/useAudit';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_MODULE_LABELS,
  formatAuditDate,
} from '../../types/audit';

export function AuditTable({ h }: { h: UseAuditReturn }) {
  const total = h.filteredLogs.length;
  if (!total)
    return (
      <div className="audit-state" role="status">
        <ClipboardList size={30} />
        <h3>{h.logs.length ? 'Brak wyników' : 'Brak wpisów w dzienniku'}</h3>
        <p>
          {h.logs.length
            ? 'Zmień kryteria wyszukiwania.'
            : 'Zarejestrowane operacje pojawią się tutaj.'}
        </p>
        {h.logs.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.resetFilters}
          >
            Wyczyść filtry
          </button>
        )}
      </div>
    );
  return (
    <>
      <div
        className="audit-table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Tabela zdarzeń"
      >
        <table className="audit-table">
          <thead>
            <tr>
              <th>Data i godzina</th>
              <th>Operacja</th>
              <th>Użytkownik</th>
              <th>Moduł</th>
              {h.canViewDetails && <th>Szczegóły</th>}
            </tr>
          </thead>
          <tbody>
            {h.visibleLogs.map((log) => (
              <tr
                key={log.id}
                className={
                  h.selectedLog?.id === log.id ? 'is-selected' : undefined
                }
              >
                <td>{formatAuditDate(log.createdAt)}</td>
                <td>
                  <strong>{AUDIT_ACTION_LABELS[log.action]}</strong>
                  {log.targetName && <small>{log.targetName}</small>}
                </td>
                <td>{log.actorName}</td>
                <td>{AUDIT_MODULE_LABELS[log.module]}</td>
                {h.canViewDetails && (
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary audit-details-button"
                      aria-label={`Szczegóły: ${
                        AUDIT_ACTION_LABELS[log.action]
                      } ${log.targetName ?? ''}`}
                      onClick={() => h.openDetails(log.id)}
                    >
                      <Eye size={16} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer className="audit-pagination">
        <span>
          {(h.page - 1) * h.pageSize + 1}–{Math.min(h.page * h.pageSize, total)}{' '}
          z {total} wpisów
        </span>
        <div className="audit-pagination-controls">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.page <= 1}
            onClick={() => h.setPage(h.page - 1)}
            aria-label="Poprzednia strona"
          >
            <ChevronLeft size={16} />
          </button>
          <span>
            {h.page} / {h.totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.page >= h.totalPages}
            onClick={() => h.setPage(h.page + 1)}
            aria-label="Następna strona"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </footer>
    </>
  );
}

export default AuditTable;

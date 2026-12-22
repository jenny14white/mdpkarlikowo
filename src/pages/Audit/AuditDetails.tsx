import { useEffect, useRef } from 'react';
import { ClipboardList, X } from 'lucide-react';
import type { UseAuditReturn } from '../../hooks/useAudit';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_MODULE_LABELS,
  formatAuditDate,
} from '../../types/audit';

export function AuditDetails({ h }: { h: UseAuditReturn }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const log = h.canViewDetails ? h.selectedLog : null;
  useEffect(() => {
    if (!log) return;
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, [log?.id]);
  if (!log) return null;
  return (
    <aside
      className="panel audit-details"
      aria-labelledby="audit-details-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') h.closeDetails();
      }}
    >
      <header className="audit-details-header">
        <ClipboardList size={20} />
        <h2 id="audit-details-title">Szczegóły operacji</h2>
        <button
          ref={closeRef}
          type="button"
          className="btn btn-secondary audit-details-button"
          onClick={h.closeDetails}
          aria-label="Zamknij szczegóły"
        >
          <X size={18} />
        </button>
      </header>
      <dl className="audit-detail-fields">
        <div>
          <dt>Operacja</dt>
          <dd>{AUDIT_ACTION_LABELS[log.action]}</dd>
        </div>
        <div>
          <dt>Moduł</dt>
          <dd>{AUDIT_MODULE_LABELS[log.module]}</dd>
        </div>
        <div>
          <dt>Użytkownik</dt>
          <dd>{log.actorName}</dd>
        </div>
        <div>
          <dt>Data i godzina</dt>
          <dd>{formatAuditDate(log.createdAt)}</dd>
        </div>
        {log.targetName && (
          <div>
            <dt>Powiązany rekord</dt>
            <dd>{log.targetName}</dd>
          </div>
        )}
        {log.targetId && (
          <div>
            <dt>ID rekordu</dt>
            <dd className="audit-id">{log.targetId}</dd>
          </div>
        )}
        <div>
          <dt>Opis operacji</dt>
          <dd className="audit-description">
            {log.description || 'Brak dodatkowego opisu.'}
          </dd>
        </div>
        <div>
          <dt>ID wpisu</dt>
          <dd className="audit-id">{log.id}</dd>
        </div>
      </dl>
    </aside>
  );
}

export default AuditDetails;

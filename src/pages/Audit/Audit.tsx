import {
  ClipboardList,
  RefreshCw,
  ShieldAlert,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAudit } from '../../hooks/useAudit';
import { AuditFilters } from './AuditFilters';
import { AuditTable } from './AuditTable';
import { AuditDetails } from './AuditDetails';
import './Audit.css';

export function Audit() {
  const h = useAudit();
  if (!h.ready)
    return (
      <div className="panel audit-state" role="status">
        <Loader2 size={26} className="audit-spinner" />
        <p>Sprawdzanie uprawnień…</p>
      </div>
    );
  if (!h.canView)
    return (
      <div className="panel audit-state" role="alert">
        <ShieldAlert size={28} />
        <h2>Brak dostępu do dziennika</h2>
        <p>Nie masz uprawnień do przeglądania historii operacji.</p>
      </div>
    );
  return (
    <div className="audit-page" aria-busy={h.loading}>
      <header className="audit-header">
        <div className="audit-heading">
          <span className="audit-heading-icon">
            <ClipboardList size={25} />
          </span>
          <div>
            <h1>Dziennik zdarzeń</h1>
            <p>Historia operacji wykonywanych w systemie.</p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={h.refresh}
          disabled={h.loading}
        >
          <RefreshCw size={16} /> Odśwież
        </button>
      </header>
      <div className="audit-workspace">
        <section className="panel audit-register">
          <AuditFilters h={h} />
          {h.loading ? (
            <div className="audit-state" role="status">
              <Loader2 size={26} className="audit-spinner" />
              <p>Wczytywanie dziennika…</p>
            </div>
          ) : h.error ? (
            <div className="audit-state" role="alert">
              <AlertCircle size={26} />
              <p>{h.error}</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={h.refresh}
              >
                Spróbuj ponownie
              </button>
            </div>
          ) : (
            <AuditTable h={h} />
          )}
        </section>
        {h.selectedLog && h.canViewDetails && <AuditDetails h={h} />}
      </div>
    </div>
  );
}

export default Audit;

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  AlertCircle,
  ShieldAlert,
  RefreshCw,
  Loader2,
  Users,
} from 'lucide-react';
import { useYouth, YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import { useCalendar } from '../../../hooks/useCalendar';
import { CalendarHeader } from '../../Calendar/CalendarHeader';
import { CalendarMonth } from '../../Calendar/CalendarMonth';
import { CalendarWeek } from '../../Calendar/CalendarWeek';
import { CalendarDay } from '../../Calendar/CalendarDay';
import { CalendarAgenda } from '../../Calendar/CalendarAgenda';
import { CalendarDetails } from '../../Calendar/CalendarDetails';
import { CalendarUpcoming } from '../../Calendar/CalendarUpcoming';
import { CalendarLegend } from '../../Calendar/CalendarLegend';
import { CalendarExport } from '../../Calendar/CalendarExport';
import '../../Calendar/Calendar.css';
import '../Youth.css';

function CalendarContent() {
  const h = useCalendar('youth');
  const [exportOpen, setExportOpen] = useState(false);

  const canDisplayCalendar = h.ready && h.canView && !h.loading && !h.error;

  useEffect(() => {
    setExportOpen(false);
  }, [h.userId, h.accountType]);

  useEffect(() => {
    if (!canDisplayCalendar) setExportOpen(false);
  }, [canDisplayCalendar]);

  function handleOpenExport() {
    if (canDisplayCalendar) setExportOpen(true);
  }

  function handleRefresh() {
    setExportOpen(false);
    h.closeEvent();
    h.refresh();
  }

  if (!h.ready) {
    return (
      <div className="calendar-page">
        <div className="calendar-page-state" role="status" aria-live="polite">
          <Loader2 size={32} className="calendar-page-spinner" />
          <h3>Wczytywanie kalendarza MDP</h3>
          <p>Trwa sprawdzanie uprawnień użytkownika.</p>
        </div>
      </div>
    );
  }

  if (!h.canView) {
    return (
      <div className="calendar-page">
        <div className="calendar-page-state" role="alert">
          <div className="calendar-page-state-icon is-danger">
            <ShieldAlert size={32} />
          </div>
          <h3>Brak dostępu do kalendarza MDP</h3>
          <p>Skontaktuj się z administratorem systemu.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="calendar-page" aria-busy={h.loading}>
      <CalendarHeader h={h} onExport={handleOpenExport} />

      <div className="calendar-page-scope">
        <div className="calendar-page-scope-label">
          <Users size={15} />
          <strong>Kalendarz MDP</strong>
          <span>
            Opublikowane wydarzenia dostępne dla Twojego konta, Twojej grupy lub
            całej jednostki.
          </span>
        </div>

        {canDisplayCalendar && (
          <div className="calendar-page-period-count" aria-live="polite">
            <CalendarDays size={15} />
            <span>Wydarzenia w okresie: {h.visibleEvents.length}</span>
          </div>
        )}
      </div>

      {h.error ? (
        <div className="calendar-page-state" role="alert">
          <div className="calendar-page-state-icon is-danger">
            <AlertCircle size={32} />
          </div>
          <h3>Nie udało się wczytać kalendarza</h3>
          <p>{h.error}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleRefresh}
          >
            <RefreshCw size={16} />
            Spróbuj ponownie
          </button>
        </div>
      ) : h.loading ? (
        <div className="calendar-page-state" role="status" aria-live="polite">
          <Loader2 size={32} className="calendar-page-spinner" />
          <h3>Wczytywanie wydarzeń</h3>
          <p>Trwa pobieranie wydarzeń dostępnych dla Twojego konta.</p>
        </div>
      ) : canDisplayCalendar ? (
        <>
          <main className="calendar-page-workspace" aria-label="Kalendarz MDP">
            {h.view === 'month' && <CalendarMonth h={h} />}
            {h.view === 'week' && <CalendarWeek h={h} />}
            {h.view === 'day' && <CalendarDay h={h} />}
            {h.view === 'agenda' && <CalendarAgenda h={h} />}
          </main>
          <div className="calendar-page-bottom">
            <CalendarUpcoming h={h} />
            <CalendarLegend h={h} />
          </div>
        </>
      ) : null}

      {canDisplayCalendar && h.selectedEvent && (
        <CalendarDetails
          key={`${h.userId}:youth:${h.selectedEvent.id}`}
          h={h}
        />
      )}

      {exportOpen && canDisplayCalendar && (
        <CalendarExport
          key={`${h.userId}:${h.accountType}:youth`}
          h={h}
          onClose={() => setExportOpen(false)}
        />
      )}
    </div>
  );
}

export function YouthCalendar() {
  const youth = useYouth();

  return (
    <div className="youth-page">
      <div>
        <Link to={YOUTH_BASE_PATH} className="btn btn-secondary">
          <ArrowLeft size={16} />
          Dla druhów MDP
        </Link>
      </div>

      {!youth.ready ? (
        <div className="calendar-page-state" role="status" aria-live="polite">
          <Loader2 size={32} className="calendar-page-spinner" />
          <h3>Wczytywanie kalendarza MDP</h3>
          <p>Trwa sprawdzanie uprawnień użytkownika.</p>
        </div>
      ) : !youth.access.calendar ? (
        <div className="calendar-page-state" role="alert">
          <div className="calendar-page-state-icon is-danger">
            <ShieldAlert size={32} />
          </div>
          <h3>Brak dostępu</h3>
          <p>Nie masz uprawnień do kalendarza MDP.</p>
        </div>
      ) : (
        <CalendarContent />
      )}
    </div>
  );
}

export default YouthCalendar;

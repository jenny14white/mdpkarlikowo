import { useEffect, useState } from 'react';
import {
  CalendarDays,
  AlertCircle,
  ShieldAlert,
  RefreshCw,
  Loader2,
  User,
  Users,
} from 'lucide-react';
import { useCalendar } from '../../hooks/useCalendar';
import {
  getCalendarScopeLabel,
  getCalendarScopeDescription,
} from '../../types/calendar';
import { CalendarHeader } from './CalendarHeader';
import { CalendarMonth } from './CalendarMonth';
import { CalendarWeek } from './CalendarWeek';
import { CalendarDay } from './CalendarDay';
import { CalendarAgenda } from './CalendarAgenda';
import { CalendarDetails } from './CalendarDetails';
import { CalendarUpcoming } from './CalendarUpcoming';
import { CalendarLegend } from './CalendarLegend';
import { CalendarExport } from './CalendarExport';
import './Calendar.css';

export function Calendar() {
  const h = useCalendar();

  const [exportOpen, setExportOpen] = useState(false);

  const isPersonal = h.scope === 'personal';

  const ScopeIcon = isPersonal ? User : Users;

  const scopeLabel = getCalendarScopeLabel(h.scope);

  const scopeDescription = getCalendarScopeDescription(h.scope);

  const canDisplayCalendar =
    h.ready &&
    h.canView &&
    !h.loading &&
    !h.error &&
    (isPersonal || h.canViewUnit);

  const canExport = canDisplayCalendar;

  useEffect(() => {
    setExportOpen(false);
  }, [h.userId, h.accountType, h.scope]);

  useEffect(() => {
    if (!canExport) {
      setExportOpen(false);
    }
  }, [canExport]);

  function handleOpenExport() {
    if (!canExport) return;

    setExportOpen(true);
  }

  function handleCloseExport() {
    setExportOpen(false);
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

          <h3>Wczytywanie kalendarza</h3>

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

          <h3>Brak dostępu do kalendarza</h3>

          <p>
            Nie masz uprawnień do przeglądania tego modułu. Skontaktuj się z
            administratorem systemu.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="calendar-page" aria-busy={h.loading}>
      <CalendarHeader h={h} onExport={handleOpenExport} />

      <div className="calendar-page-scope">
        <div className="calendar-page-scope-label">
          <ScopeIcon size={15} />

          <strong>{scopeLabel}</strong>

          <span>{scopeDescription}</span>
        </div>

        {canDisplayCalendar && (
          <div className="calendar-page-period-count" aria-live="polite">
            <CalendarDays size={15} />

            <span>Wydarzenia w okresie: {h.visibleEvents.length}</span>
          </div>
        )}
      </div>

      {!isPersonal && !h.canViewUnit ? (
        <div className="calendar-page-state" role="alert">
          <div className="calendar-page-state-icon is-danger">
            <ShieldAlert size={32} />
          </div>

          <h3>Brak dostępu do kalendarza jednostki</h3>

          <p>Nie masz uprawnień do przeglądania kalendarza całej jednostki.</p>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => h.setScope('personal')}
          >
            <User size={16} />
            Przejdź do mojego kalendarza
          </button>
        </div>
      ) : h.error ? (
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

          <p>
            {isPersonal
              ? 'Trwa pobieranie wydarzeń utworzonych przez Ciebie oraz skierowanych do Ciebie, Twojej grupy lub całej jednostki.'
              : 'Trwa pobieranie opublikowanych wydarzeń skierowanych do całej jednostki.'}
          </p>
        </div>
      ) : canDisplayCalendar ? (
        <>
          <main className="calendar-page-workspace" aria-label={scopeLabel}>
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
          key={`${h.userId}:${h.scope}:${h.selectedEvent.id}`}
          h={h}
        />
      )}

      {exportOpen && canExport && (
        <CalendarExport
          key={`${h.userId}:${h.accountType}:${h.scope}`}
          h={h}
          onClose={handleCloseExport}
        />
      )}
    </div>
  );
}

export default Calendar;

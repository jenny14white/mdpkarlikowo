import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CalendarPlus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  X,
} from 'lucide-react';
import { useEvents } from '../../hooks/useEvents';
import { EventList } from './EventList';
import { EventDetails } from './EventDetails';
import { EventWizard } from './EventWizard';
import './Events.css';

export function Events() {
  const h = useEvents();

  const [searchParams, setSearchParams] = useSearchParams();

  const requestedEventId = searchParams.get('eventId')?.trim() || '';

  const handledEventId = useRef<string | null>(null);

  const [navigationError, setNavigationError] = useState('');

  const { ready, canView, loading, error, events, mode, saving, showDetails } =
    h;

  useEffect(() => {
    if (!requestedEventId) {
      handledEventId.current = null;
      return;
    }

    if (
      !ready ||
      !canView ||
      loading ||
      error ||
      saving ||
      mode === 'create' ||
      mode === 'edit'
    ) {
      return;
    }

    if (handledEventId.current === requestedEventId) {
      return;
    }

    handledEventId.current = requestedEventId;

    const event = events.find((item) => item.id === requestedEventId);

    if (event) {
      setNavigationError('');
      showDetails(event.id);

      window.dispatchEvent(new Event('mdp:scroll-to-top'));
    } else {
      setNavigationError(
        'Nie udało się otworzyć powiązanego wydarzenia. Wydarzenie nie istnieje lub nie masz do niego dostępu.'
      );
    }

    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);

        next.delete('eventId');

        return next;
      },
      { replace: true }
    );
  }, [
    requestedEventId,
    ready,
    canView,
    loading,
    error,
    saving,
    mode,
    events,
    showDetails,
    setSearchParams,
  ]);

  const selectedEvent = !h.loading && !h.error ? h.selectedEvent : null;

  const createDisabled =
    h.saving ||
    h.membersLoading ||
    Boolean(h.membersError) ||
    !h.author ||
    !h.canReadMembers ||
    !h.canManageAudience;

  const createTitle = h.membersError
    ? h.membersError
    : h.membersLoading
    ? 'Trwa pobieranie członków'
    : !h.canReadMembers || !h.canManageAudience
    ? 'Brak uprawnień do zarządzania odbiorcami'
    : !h.author
    ? 'Trwa pobieranie danych autora'
    : 'Dodaj nowe wydarzenie';

  function handleCreate() {
    if (!h.canCreate || createDisabled) return;

    setNavigationError('');

    h.startCreate();

    window.dispatchEvent(new Event('mdp:scroll-to-top'));
  }

  function handleRefresh() {
    if (h.saving || h.loading) return;

    setNavigationError('');

    h.refresh();
  }

  if (!h.ready) {
    return (
      <div className="events-page">
        <div className="events-state" role="status">
          <Loader2 size={32} className="events-spinner" />

          <strong>Ładowanie modułu</strong>

          <p>Trwa sprawdzanie dostępu do wydarzeń.</p>
        </div>
      </div>
    );
  }

  if (!h.canView) {
    return (
      <div className="events-page">
        <div className="events-state">
          <ShieldAlert size={36} />

          <strong>Brak dostępu</strong>

          <p>Nie masz uprawnień do przeglądania wydarzeń.</p>
        </div>
      </div>
    );
  }

  if (h.mode === 'create' || h.mode === 'edit') {
    return (
      <div className="events-page">
        <EventWizard h={h} />
      </div>
    );
  }

  return (
    <div className="events-page">
      <header className="events-header">
        <div className="events-header-title">
          <div className="events-header-icon">
            <CalendarDays size={25} />
          </div>

          <div>
            <h1>Wydarzenia</h1>

            <p>
              Zarządzaj wydarzeniami, planuj aktywności i wybieraj odbiorców.
            </p>
          </div>
        </div>

        <div className="events-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            title="Odśwież wydarzenia"
            disabled={h.saving || h.loading}
            onClick={handleRefresh}
          >
            <RefreshCw
              size={17}
              className={h.loading ? 'events-spinner' : ''}
            />
            Odśwież
          </button>

          {h.canCreate && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={createDisabled}
              title={createTitle}
              onClick={handleCreate}
            >
              <CalendarPlus size={18} />
              Dodaj wydarzenie
            </button>
          )}
        </div>
      </header>

      {requestedEventId && h.loading && (
        <div className="events-message" role="status">
          <Loader2 size={19} className="events-spinner" />

          <span>Trwa otwieranie powiązanego wydarzenia...</span>
        </div>
      )}

      {navigationError && (
        <div className="events-message error" role="alert">
          <AlertCircle size={19} />

          <span>{navigationError}</span>

          <button
            type="button"
            aria-label="Zamknij komunikat"
            title="Zamknij komunikat"
            onClick={() => setNavigationError('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {h.success && (
        <div className="events-message success" role="status">
          <CheckCircle2 size={19} />

          <span>{h.success}</span>

          <button
            type="button"
            aria-label="Zamknij komunikat"
            title="Zamknij komunikat"
            onClick={() => h.setSuccess('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {h.error && (
        <div className="events-message error" role="alert">
          <AlertCircle size={19} />

          <span>{h.error}</span>

          <button
            type="button"
            className="events-retry-button"
            disabled={h.saving || h.loading}
            onClick={handleRefresh}
          >
            Spróbuj ponownie
          </button>
        </div>
      )}

      {h.canCreate && h.membersError && h.membersError !== h.error && (
        <div className="events-message error" role="alert">
          <AlertCircle size={19} />

          <span>{h.membersError}</span>
        </div>
      )}

      {h.formError && h.formError !== h.error && (
        <div className="events-message error" role="alert">
          <AlertCircle size={19} />

          <span>{h.formError}</span>

          <button
            type="button"
            aria-label="Zamknij komunikat"
            title="Zamknij komunikat"
            onClick={() => h.setFormError('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      <div
        className={['events-workspace', selectedEvent ? 'has-details' : '']
          .filter(Boolean)
          .join(' ')}
      >
        <div className="events-main">
          <EventList h={h} />
        </div>

        {selectedEvent && (
          <div className="events-sidebar" aria-label="Podgląd wydarzenia">
            <EventDetails key={selectedEvent.id} h={h} />
          </div>
        )}
      </div>
    </div>
  );
}

export default Events;

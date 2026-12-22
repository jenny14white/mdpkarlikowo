import {
  ClipboardPlus,
  ClipboardPen,
  ClipboardList,
  CalendarPlus,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  X,
  CalendarDays,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { appRoutes } from '../../config/navigation';
import { useAttendance } from '../../hooks/useAttendance';
import { AttendanceList } from './AttendanceList';
import { AttendanceDetails } from './AttendanceDetails';
import { AttendanceWizard } from './AttendanceWizard';
import { AttendanceEventPicker } from './AttendanceEventPicker';
import './Attendance.css';

interface AttendanceErrorProps {
  title: string;
  message: string;
  busy?: boolean;
  onRetry?: () => void;
  onClose?: () => void;
}

function AttendanceError({
  title,
  message,
  busy = false,
  onRetry,
  onClose,
}: AttendanceErrorProps) {
  return (
    <div className="attendance-error" role="alert">
      <AlertCircle size={18} />

      <div className="attendance-message-content">
        <strong>{title}</strong>
        <span>{message}</span>
      </div>

      {onRetry && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={busy}
          onClick={onRetry}
        >
          <RefreshCw size={14} />
          Ponów
        </button>
      )}

      {onClose && (
        <button
          type="button"
          className="attendance-message-close"
          aria-label="Zamknij komunikat"
          disabled={busy}
          onClick={onClose}
        >
          <X size={17} />
        </button>
      )}
    </div>
  );
}

function AttendanceLoading({ message }: { message: string }) {
  return (
    <div className="attendance-loading" role="status" aria-live="polite">
      <Loader2 size={23} className="attendance-spinner" />
      <span>{message}</span>
    </div>
  );
}

export function Attendance() {
  const h = useAttendance();
  const navigate = useNavigate();

  const members = h.members ?? [];
  const lists = h.lists ?? [];
  const events = h.events ?? [];
  const recentLists = h.recentLists ?? [];
  const editableLists = h.editableLists ?? [];

  const selectedList = h.selectedList;

  const showEventPicker =
    h.isSelectingEvent && h.eventPickerPurpose !== null && h.isWizard;

  const showWizard = h.isWizard && !showEventPicker;

  const showHome = h.mode === 'home' && !showEventPicker && !showWizard;

  const showList = h.mode === 'list' && !showEventPicker && !showWizard;

  const showDetails = h.mode === 'details' && !showEventPicker && !showWizard;

  const createDisabled =
    h.busy ||
    !h.canCreate ||
    !h.membersReady ||
    !h.authorReady ||
    members.length === 0;

  const editDisabled =
    h.busy ||
    !h.canEdit ||
    !h.membersReady ||
    !h.authorReady ||
    !h.listsReady ||
    editableLists.length === 0;

  const createEventDisabled =
    createDisabled || !h.canCreateEvent || !h.eventsReady;

  const refreshDisabled = h.busy || h.listsLoading;

  const handleCancelWizard = () => {
    if (h.busy) return;

    const confirmed = window.confirm(
      'Opuścić formularz bez zapisywania zmian?'
    );

    if (!confirmed) return;

    h.cancelWizard();
  };

  const handleBack = () => {
    if (h.busy) return;

    if (showEventPicker) {
      h.closeEventPicker();
      return;
    }

    if (showWizard) {
      handleCancelWizard();
      return;
    }

    if (showDetails) {
      h.backToLists();
      return;
    }

    h.goHome();
  };

  const handleSelectEvent = (event: string | { id: string }) => {
    if (h.busy || !h.eventsReady) return;

    const eventId = typeof event === 'string' ? event : event.id;

    if (!eventId) return;

    if (h.eventPickerPurpose === 'create') {
      h.startCreateFromEvent(eventId);
      return;
    }

    if (h.eventPickerPurpose === 'link') {
      h.linkEvent(eventId, false, false);
    }
  };

  const handleOpenEvent = (eventId: string) => {
    if (
      h.busy ||
      !h.canReadEvents ||
      typeof eventId !== 'string' ||
      !eventId.trim()
    ) {
      return;
    }

    const normalizedEventId = eventId.trim();

    if (
      normalizedEventId.length > 128 ||
      normalizedEventId.includes('/') ||
      normalizedEventId === '.' ||
      normalizedEventId === '..'
    ) {
      return;
    }

    const params = new URLSearchParams({
      eventId: normalizedEventId,
    });

    navigate({
      pathname: appRoutes.events,
      search: `?${params.toString()}`,
    });
  };

  const handleEditSelectedList = () => {
    if (
      !selectedList ||
      h.busy ||
      !h.membersReady ||
      !h.authorReady ||
      !h.canEditList(selectedList)
    ) {
      return;
    }

    h.startEdit(selectedList.id);
  };

  const getPageTitle = () => {
    if (showEventPicker) {
      return 'Wybierz wydarzenie';
    }

    if (h.mode === 'create') {
      return 'Nowa lista obecności';
    }

    if (h.mode === 'createEvent') {
      return 'Lista obecności do wydarzenia';
    }

    if (h.mode === 'edit') {
      return 'Edycja listy obecności';
    }

    if (showList) {
      return h.isSelectingEditList
        ? 'Wybierz listę do edycji'
        : 'Listy obecności';
    }

    if (showDetails) {
      return 'Szczegóły listy obecności';
    }

    return 'Obecności';
  };

  const getPageDescription = () => {
    if (showWizard || showDetails || showEventPicker) {
      return '';
    }

    if (showList) {
      return h.isSelectingEditList
        ? 'Wybierz listę, którą chcesz edytować.'
        : 'Przeglądaj zapisane listy obecności.';
    }

    return 'Zarządzaj listami obecności członków jednostki.';
  };

  const getBackLabel = () => {
    if (showEventPicker) {
      return h.eventPickerPurpose === 'link' ? 'Wróć do formularza' : 'Wróć';
    }

    if (showDetails) {
      return 'Wróć do list';
    }

    return 'Wróć do obecności';
  };

  const getCreateDisabledReason = () => {
    if (!h.canCreate) {
      return 'Brak uprawnień do tworzenia list.';
    }

    if (h.busy) {
      return 'Trwa zapisywanie danych.';
    }

    if (h.membersLoading || h.authorLoading) {
      return 'Wczytywanie danych...';
    }

    if (h.membersError || h.authorError) {
      return 'Nie udało się pobrać danych.';
    }

    if (!h.membersReady || !h.authorReady) {
      return 'Wymagane dane są niedostępne.';
    }

    if (members.length === 0) {
      return 'Brak aktywnych członków.';
    }

    return undefined;
  };

  const getEditDisabledReason = () => {
    if (!h.canEdit) {
      return 'Brak uprawnień do edycji list.';
    }

    if (h.busy) {
      return 'Trwa zapisywanie danych.';
    }

    if (h.membersLoading || h.authorLoading || h.listsLoading) {
      return 'Wczytywanie danych...';
    }

    if (h.membersError || h.authorError || h.listsError) {
      return 'Nie udało się pobrać danych.';
    }

    if (!h.membersReady || !h.authorReady || !h.listsReady) {
      return 'Wymagane dane są niedostępne.';
    }

    if (editableLists.length === 0) {
      return 'Brak list dostępnych do edycji.';
    }

    return undefined;
  };

  const getCreateEventDisabledReason = () => {
    if (!h.canCreateEvent) {
      return 'Brak uprawnień do powiązania z wydarzeniem.';
    }

    if (createDisabled) {
      return getCreateDisabledReason();
    }

    if (h.eventsLoading) {
      return 'Wczytywanie wydarzeń...';
    }

    if (h.eventsError || !h.eventsReady) {
      return 'Wydarzenia są niedostępne.';
    }

    return undefined;
  };

  const showListsError = Boolean(h.listsError) && !showEventPicker;

  const showMembersError =
    Boolean(h.membersError) && (showHome || showWizard || showEventPicker);

  const showAuthorError =
    Boolean(h.authorError) &&
    (showHome || showEventPicker || (showWizard && h.step !== 1));

  const showEventsError = Boolean(h.eventsError) && h.canReadEvents && showHome;

  const showFormError = Boolean(h.formError) && !showWizard;

  const showSuccess = Boolean(h.success) && !showWizard && !showEventPicker;

  const hasMessages =
    showListsError ||
    showMembersError ||
    showAuthorError ||
    showEventsError ||
    showFormError ||
    showSuccess;

  const showBackButton =
    !showHome &&
    !showWizard &&
    !showEventPicker &&
    !(showDetails && !selectedList);

  const showRefreshButton = showHome || showList;

  const showHeaderActions = showBackButton || showRefreshButton;

  const canEditSelectedList =
    Boolean(selectedList) &&
    h.membersReady &&
    h.authorReady &&
    !h.busy &&
    (selectedList ? h.canEditList(selectedList) : false);

  const pageDescription = getPageDescription();

  const pageClassName = [
    'page-container',
    'attendance-page',
    showHome ? 'attendance-page-home' : '',
    showWizard ? 'attendance-page-wizard' : '',
    showEventPicker ? 'attendance-page-event-picker' : '',
    showList ? 'attendance-page-list' : '',
    showDetails ? 'attendance-page-details' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (h.loading && !h.canView) {
    return (
      <section className="panel">
        <AttendanceLoading message="Ładowanie modułu obecności..." />
      </section>
    );
  }

  if (!h.canView) {
    return (
      <section className="panel attendance-access-denied">
        <AlertCircle size={28} />

        <div>
          <strong>Brak dostępu</strong>

          <p>Nie masz uprawnień do przeglądania list obecności.</p>
        </div>
      </section>
    );
  }

  return (
    <div className={pageClassName}>
      <header className="page-header attendance-page-header">
        <div className="attendance-header-content">
          <div className="attendance-header-text">
            <h1>{getPageTitle()}</h1>

            {pageDescription && (
              <p className="page-description">{pageDescription}</p>
            )}
          </div>
        </div>

        {showHeaderActions && (
          <div className="attendance-header-actions">
            {showBackButton && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleBack}
                disabled={h.busy}
              >
                <ArrowLeft size={16} />
                {getBackLabel()}
              </button>
            )}

            {showRefreshButton && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={h.refresh}
                disabled={refreshDisabled}
              >
                <RefreshCw
                  size={16}
                  className={h.listsLoading ? 'attendance-spinner' : undefined}
                />
                Odśwież
              </button>
            )}
          </div>
        )}
      </header>

      {hasMessages && (
        <div className="attendance-messages">
          {showListsError && h.listsError && (
            <AttendanceError
              title="Listy obecności są niedostępne"
              message={h.listsError}
              busy={h.busy}
              onRetry={h.refresh}
            />
          )}

          {showMembersError && h.membersError && (
            <AttendanceError
              title="Nie udało się pobrać członków"
              message={h.membersError}
              busy={h.busy}
              onRetry={h.refresh}
            />
          )}

          {showAuthorError && h.authorError && (
            <AttendanceError
              title="Nie udało się pobrać danych autora"
              message={h.authorError}
              busy={h.busy}
              onRetry={h.refresh}
            />
          )}

          {showEventsError && h.eventsError && (
            <AttendanceError
              title="Wydarzenia są niedostępne"
              message={h.eventsError}
              busy={h.busy}
              onRetry={h.refresh}
            />
          )}

          {showFormError && h.formError && (
            <AttendanceError
              title="Sprawdź dane"
              message={h.formError}
              busy={h.busy}
              onClose={h.clearFormError}
            />
          )}

          {showSuccess && h.success && (
            <div
              className="attendance-success"
              role="status"
              aria-live="polite"
            >
              <CheckCircle2 size={19} />

              <div className="attendance-message-content">
                <strong>{h.success}</strong>
              </div>

              <button
                type="button"
                className="attendance-message-close"
                aria-label="Zamknij komunikat"
                onClick={h.clearSuccess}
              >
                <X size={17} />
              </button>
            </div>
          )}
        </div>
      )}

      {showHome && (
        <>
          <div className="attendance-menu">
            {h.canCreate && (
              <button
                type="button"
                className="attendance-menu-card attendance-menu-card-primary"
                disabled={createDisabled}
                title={getCreateDisabledReason()}
                onClick={() => h.startCreate()}
              >
                <div className="attendance-menu-icon">
                  <ClipboardPlus size={24} />
                </div>

                <div className="attendance-menu-card-content">
                  <strong>Nowa lista obecności</strong>

                  <span>Utwórz niezależną listę.</span>
                </div>

                <ArrowRight size={17} className="attendance-menu-arrow" />
              </button>
            )}

            {h.canEdit && (
              <button
                type="button"
                className="attendance-menu-card"
                disabled={editDisabled}
                title={getEditDisabledReason()}
                onClick={h.showEditLists}
              >
                <div className="attendance-menu-icon">
                  <ClipboardPen size={24} />
                </div>

                <div className="attendance-menu-card-content">
                  <strong>Edytuj listę</strong>

                  <span>Zmień dane zapisanej listy.</span>
                </div>

                <ArrowRight size={17} className="attendance-menu-arrow" />
              </button>
            )}

            {h.canCreate && (
              <button
                type="button"
                className="attendance-menu-card"
                disabled={createEventDisabled}
                title={getCreateEventDisabledReason()}
                onClick={h.startCreateEvent}
              >
                <div className="attendance-menu-icon">
                  <CalendarPlus size={24} />
                </div>

                <div className="attendance-menu-card-content">
                  <strong>Lista z wydarzenia</strong>

                  <span>Wykorzystaj dane wydarzenia.</span>
                </div>

                <ArrowRight size={17} className="attendance-menu-arrow" />
              </button>
            )}

            <button
              type="button"
              className="attendance-menu-card"
              disabled={h.busy}
              onClick={h.showLists}
            >
              <div className="attendance-menu-icon">
                <ClipboardList size={24} />
              </div>

              <div className="attendance-menu-card-content">
                <strong>Wszystkie listy</strong>

                <span>Przeglądaj, drukuj i eksportuj.</span>
              </div>

              <ArrowRight size={17} className="attendance-menu-arrow" />
            </button>
          </div>

          <section className="panel attendance-recent">
            <div className="attendance-section-header">
              <div className="attendance-section-heading">
                <h2>Ostatnie listy obecności</h2>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={h.showLists}
                disabled={h.busy}
              >
                Zobacz wszystkie
                <ArrowRight size={15} />
              </button>
            </div>

            {h.listsLoading ? (
              <AttendanceLoading message="Wczytywanie list..." />
            ) : h.listsError ? (
              <div className="attendance-empty">
                <AlertCircle size={28} />

                <strong>Listy są niedostępne</strong>

                <p>Odśwież dane, aby spróbować ponownie.</p>
              </div>
            ) : recentLists.length === 0 ? (
              <div className="attendance-empty">
                <ClipboardList size={32} />

                <strong>Brak list obecności</strong>

                <p>Nie utworzono jeszcze żadnej listy.</p>

                {h.canCreate && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={createDisabled}
                    onClick={() => h.startCreate()}
                  >
                    <ClipboardPlus size={16} />
                    Dodaj pierwszą listę
                  </button>
                )}
              </div>
            ) : (
              <div className="attendance-recent-list">
                {recentLists.map((list) => (
                  <button
                    key={list.id}
                    type="button"
                    className="attendance-recent-item"
                    disabled={h.busy}
                    onClick={() => h.showDetails(list.id)}
                  >
                    <div className="attendance-date-tile">
                      <strong>{list.date.slice(8, 10)}</strong>

                      <span>
                        {list.date.slice(5, 7)}.{list.date.slice(0, 4)}
                      </span>
                    </div>

                    <div className="attendance-recent-info">
                      <strong>{list.name}</strong>

                      <div className="attendance-recent-meta">
                        <span>{list.createdByName}</span>

                        {list.eventId && list.eventName && (
                          <span className="attendance-recent-event">
                            <CalendarDays size={13} />

                            {list.eventName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="attendance-recent-statistics">
                      <span className="attendance-recent-count">
                        <Users size={15} />

                        {h.canStatistics
                          ? `${list.statistics.present} / ${list.statistics.total}`
                          : list.entries.length}
                      </span>

                      {h.canStatistics && (
                        <small>{list.statistics.percentage}% obecności</small>
                      )}
                    </div>

                    <ArrowRight size={17} className="attendance-recent-arrow" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {showEventPicker && (
        <AttendanceEventPicker
          events={events}
          lists={lists}
          loading={h.eventsLoading || h.listsLoading}
          error={h.eventsError || h.listsError}
          busy={h.busy}
          onSelect={handleSelectEvent}
          onBack={h.closeEventPicker}
          onRefresh={h.refresh}
        />
      )}

      {showWizard && <AttendanceWizard h={h} onCancel={handleCancelWizard} />}

      {showList && <AttendanceList h={h} editOnly={h.isSelectingEditList} />}

      {showDetails && selectedList && (
        <AttendanceDetails
          key={selectedList.id}
          list={selectedList}
          canEdit={canEditSelectedList}
          canExport={h.canExport}
          canStatistics={h.canStatistics}
          onEdit={handleEditSelectedList}
          onBack={h.backToLists}
          onOpenEvent={h.canReadEvents && !h.busy ? handleOpenEvent : undefined}
        />
      )}

      {showDetails && !selectedList && (
        <section className="panel attendance-details-state">
          {h.listsLoading ? (
            <AttendanceLoading message="Wczytywanie listy obecności..." />
          ) : (
            <div className="attendance-empty">
              <AlertCircle size={30} />

              <strong>Lista jest niedostępna</strong>

              <p>Nie udało się wczytać wybranej listy.</p>

              <div className="attendance-state-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={h.backToLists}
                  disabled={h.busy}
                >
                  <ArrowLeft size={16} />
                  Wróć do list
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={h.refresh}
                  disabled={refreshDisabled}
                >
                  <RefreshCw
                    size={16}
                    className={
                      h.listsLoading ? 'attendance-spinner' : undefined
                    }
                  />
                  Odśwież
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default Attendance;

import {
  ClipboardList,
  CalendarDays,
  CalendarCheck,
  AlignLeft,
  Link2,
  AlertCircle,
  Loader2,
  LockKeyhole,
  RefreshCw,
} from 'lucide-react';
import type { useAttendance } from '../../hooks/useAttendance';
import {
  ATTENDANCE_LIMITS,
  validateAttendanceDetails,
} from '../../types/attendance';
import './AttendanceForm.css';

interface AttendanceFormProps {
  h: ReturnType<typeof useAttendance>;
}

interface AttendanceEventOption {
  value: string;
  label: string;
}

export function AttendanceForm({ h }: AttendanceFormProps) {
  const editing = h.mode === 'edit';

  const creatingFromEvent = h.mode === 'createEvent';

  const validation = validateAttendanceDetails(h.form, creatingFromEvent);

  const errors = validation.errors;

  const showValidation = Boolean(h.formError);

  const nameLength = h.form.name.length;

  const descriptionLength = h.form.description.length;

  const hasLinkedEvent = Boolean(h.form.eventId);

  const canReadEvents = h.canReadEvents === true;

  const eventsLoading = h.eventsLoading === true;

  const eventsReady = h.eventsReady === true;

  const eventsError = h.eventsError;

  const canChangeEvent =
    !creatingFromEvent &&
    canReadEvents &&
    eventsReady &&
    !eventsLoading &&
    !eventsError &&
    !h.busy;

  const eventOptionsMap = new Map<string, AttendanceEventOption>();

  if (canReadEvents && Array.isArray(h.eventOptions)) {
    h.eventOptions.forEach((option) => {
      if (
        !option ||
        typeof option.value !== 'string' ||
        typeof option.label !== 'string' ||
        !option.value.trim() ||
        !option.label.trim() ||
        ['all', 'none', 'linked', 'unlinked'].includes(option.value)
      ) {
        return;
      }

      eventOptionsMap.set(option.value, {
        value: option.value,
        label: option.label,
      });
    });
  }

  if (h.form.eventId && !eventOptionsMap.has(h.form.eventId)) {
    const historicalEventName =
      h.selectedList?.eventId === h.form.eventId
        ? h.selectedList.eventName
        : null;

    eventOptionsMap.set(h.form.eventId, {
      value: h.form.eventId,
      label: historicalEventName || 'Powiązane wydarzenie',
    });
  }

  const eventOptions = Array.from(eventOptionsMap.values());

  const selectedEvent = h.form.eventId
    ? eventOptionsMap.get(h.form.eventId) || null
    : null;

  const eventName =
    selectedEvent?.label ||
    (h.selectedList?.eventId === h.form.eventId
      ? h.selectedList?.eventName
      : null) ||
    'Powiązane wydarzenie';

  const handleEventChange = (value: string) => {
    if (!canChangeEvent) {
      return;
    }

    if (!value) {
      h.updateForm({
        eventId: null,
      });

      return;
    }

    if (!eventOptionsMap.has(value)) {
      return;
    }

    h.updateForm({
      eventId: value,
    });
  };

  const getEventHelp = () => {
    if (creatingFromEvent) {
      return 'Lista zostanie przypisana do wybranego wydarzenia.';
    }

    if (!canReadEvents) {
      return hasLinkedEvent
        ? 'Istniejące powiązanie zostanie zachowane.'
        : 'Możesz utworzyć listę niezależną od wydarzenia.';
    }

    if (eventsLoading) {
      return 'Trwa pobieranie wydarzeń.';
    }

    if (eventsError) {
      return 'Dotychczasowe powiązanie pozostanie bez zmian.';
    }

    if (!eventsReady) {
      return 'Dane wydarzeń nie są jeszcze dostępne.';
    }

    return 'Wybranie wydarzenia nie zmienia pozostałych danych listy.';
  };

  const getDescription = () => {
    if (editing) {
      return 'Zaktualizuj podstawowe informacje dotyczące listy obecności.';
    }

    if (creatingFromEvent) {
      return 'Sprawdź i dostosuj informacje pobrane z wydarzenia.';
    }

    return 'Wydarzenie i opis są opcjonalne.';
  };

  return (
    <div className="attendance-form" aria-busy={h.busy}>
      <section className="panel attendance-form-settings">
        <header className="attendance-form-section-header">
          <div className="attendance-form-section-icon">
            <ClipboardList size={23} />
          </div>

          <div className="attendance-form-section-heading">
            <h2>Nazwij listę i wybierz datę</h2>

            <p>{getDescription()}</p>
          </div>
        </header>

        <div className="attendance-form-fields">
          {creatingFromEvent && hasLinkedEvent && (
            <div className="attendance-form-event-banner">
              <div className="attendance-form-event-banner-icon">
                <CalendarCheck size={21} />
              </div>

              <div className="attendance-form-event-banner-content">
                <strong>Lista na podstawie wydarzenia</strong>

                <span>{eventName}</span>

                <p>
                  Dane zostały wstępnie uzupełnione. Uczestników możesz zmienić
                  w kolejnym etapie.
                </p>
              </div>
            </div>
          )}
          {creatingFromEvent && !hasLinkedEvent && (
            <div
              className="attendance-error attendance-form-error"
              role="alert"
            >
              <AlertCircle size={19} />

              <div>
                <strong>Nie wybrano wydarzenia</strong>

                <p>
                  Wróć do wyboru wydarzenia, aby kontynuować tworzenie listy.
                </p>
              </div>
            </div>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="attendance-name">
              <ClipboardList size={15} />
              Nazwa listy
              <span className="form-required">*</span>
            </label>

            <input
              id="attendance-name"
              type="text"
              className={[
                'form-input',
                showValidation && errors.name ? 'is-invalid' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              placeholder="Np. Ćwiczenia MDP"
              value={h.form.name}
              minLength={2}
              maxLength={ATTENDANCE_LIMITS.name}
              required
              disabled={h.busy}
              autoComplete="off"
              aria-invalid={showValidation && Boolean(errors.name)}
              aria-describedby={[
                'attendance-name-help',
                showValidation && errors.name ? 'attendance-name-error' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onChange={(event) =>
                h.updateForm({
                  name: event.target.value,
                })
              }
            />

            <div
              id="attendance-name-help"
              className="attendance-form-field-footer"
            >
              <span className="form-help">
                Nazwa identyfikująca listę obecności.
              </span>

              <span
                className={[
                  'attendance-form-character-count',
                  nameLength >= ATTENDANCE_LIMITS.name ? 'is-limit' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {nameLength} / {ATTENDANCE_LIMITS.name}
              </span>
            </div>

            {showValidation && errors.name && (
              <span
                id="attendance-name-error"
                className="attendance-form-field-error"
                role="alert"
              >
                <AlertCircle size={14} />

                {errors.name}
              </span>
            )}
          </div>
          <div className="attendance-form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="attendance-date">
                <CalendarDays size={15} />
                Data listy obecności
                <span className="form-required">*</span>
              </label>

              <input
                id="attendance-date"
                type="date"
                className={[
                  'form-input',
                  showValidation && errors.date ? 'is-invalid' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                value={h.form.date}
                min="1900-01-01"
                max="2099-12-31"
                required
                disabled={h.busy}
                aria-invalid={showValidation && Boolean(errors.date)}
                aria-describedby={
                  showValidation && errors.date
                    ? 'attendance-date-error'
                    : undefined
                }
                onChange={(event) =>
                  h.updateForm({
                    date: event.target.value,
                  })
                }
              />

              {showValidation && errors.date && (
                <span
                  id="attendance-date-error"
                  className="attendance-form-field-error"
                  role="alert"
                >
                  <AlertCircle size={14} />

                  {errors.date}
                </span>
              )}
            </div>

            <div className="form-group">
              <label
                className="form-label"
                htmlFor={
                  creatingFromEvent || !canReadEvents
                    ? undefined
                    : 'attendance-event'
                }
              >
                <Link2 size={15} />
                Powiązane wydarzenie
                {creatingFromEvent ? (
                  <span className="form-required">*</span>
                ) : (
                  <span className="attendance-form-optional">Opcjonalnie</span>
                )}
              </label>

              {creatingFromEvent || !canReadEvents ? (
                <div className="attendance-form-linked-event">
                  <div className="attendance-form-linked-event-icon">
                    {creatingFromEvent ? (
                      hasLinkedEvent ? (
                        <CalendarCheck size={18} />
                      ) : (
                        <AlertCircle size={18} />
                      )
                    ) : (
                      <LockKeyhole size={18} />
                    )}
                  </div>

                  <div className="attendance-form-linked-event-content">
                    <strong>
                      {hasLinkedEvent
                        ? eventName
                        : creatingFromEvent
                          ? 'Nie wybrano wydarzenia'
                          : 'Brak powiązania'}
                    </strong>
                  </div>

                  {hasLinkedEvent && (
                    <LockKeyhole
                      size={14}
                      className="attendance-form-event-lock"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ) : (
                <select
                  id="attendance-event"
                  className={[
                    'form-select',
                    showValidation && errors.eventId ? 'is-invalid' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  value={h.form.eventId || ''}
                  disabled={!canChangeEvent}
                  aria-invalid={showValidation && Boolean(errors.eventId)}
                  aria-describedby={[
                    'attendance-event-help',
                    showValidation && errors.eventId
                      ? 'attendance-event-error'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onChange={(event) => handleEventChange(event.target.value)}
                >
                  <option value="">Brak powiązanego wydarzenia</option>

                  {eventOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              )}

              <span id="attendance-event-help" className="form-help">
                {getEventHelp()}
              </span>

              {showValidation && errors.eventId && (
                <span
                  id="attendance-event-error"
                  className="attendance-form-field-error"
                  role="alert"
                >
                  <AlertCircle size={14} />

                  {errors.eventId}
                </span>
              )}
            </div>
          </div>
          {canReadEvents && eventsLoading && !creatingFromEvent && (
            <div className="attendance-form-loading" role="status">
              <Loader2 size={17} className="attendance-spinner" />

              <span>Wczytywanie wydarzeń...</span>
            </div>
          )}
          {canReadEvents && eventsError && !creatingFromEvent && (
            <div className="attendance-form-event-error" role="alert">
              <AlertCircle size={19} />

              <div className="attendance-form-event-error-content">
                <strong>Nie udało się pobrać wydarzeń</strong>

                <span>{eventsError}</span>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={h.busy || eventsLoading}
                onClick={h.refresh}
              >
                <RefreshCw size={14} />
                Ponów
              </button>
            </div>
          )}
          <details
            className="aw-extra"
            open={!!h.form.description || !!errors.description}
          >
            <summary>Opis i uwagi do listy</summary>{' '}
            <div className="form-group">
              <label className="form-label" htmlFor="attendance-description">
                <AlignLeft size={15} />
                Opis listy
                <span className="attendance-form-optional">Opcjonalnie</span>
              </label>

              <textarea
                id="attendance-description"
                className={[
                  'form-input',
                  'attendance-description',
                  showValidation && errors.description ? 'is-invalid' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                placeholder="Dodatkowe informacje dotyczące listy obecności..."
                value={h.form.description}
                maxLength={ATTENDANCE_LIMITS.description}
                rows={5}
                disabled={h.busy}
                aria-invalid={showValidation && Boolean(errors.description)}
                aria-describedby={[
                  'attendance-description-help',
                  showValidation && errors.description
                    ? 'attendance-description-error'
                    : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onChange={(event) =>
                  h.updateForm({
                    description: event.target.value,
                  })
                }
              />

              <div
                id="attendance-description-help"
                className="attendance-form-field-footer"
              >
                <span className="form-help">
                  Dodatkowe informacje lub uwagi ogólne.
                </span>

                <span
                  className={[
                    'attendance-form-character-count',
                    descriptionLength >= ATTENDANCE_LIMITS.description
                      ? 'is-limit'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {descriptionLength} / {ATTENDANCE_LIMITS.description}
                </span>
              </div>

              {showValidation && errors.description && (
                <span
                  id="attendance-description-error"
                  className="attendance-form-field-error"
                  role="alert"
                >
                  <AlertCircle size={14} />

                  {errors.description}
                </span>
              )}
            </div>
          </details>{' '}
          {h.authorError && (
            <div className="attendance-form-event-error" role="alert">
              <AlertCircle size={19} />

              <div className="attendance-form-event-error-content">
                <strong>Nie udało się pobrać danych autora</strong>

                <span>{h.authorError}</span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
export default AttendanceForm;

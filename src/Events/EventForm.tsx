import {
  CalendarDays,
  Clock,
  MapPin,
  AlignLeft,
  ClipboardCheck,
  Info,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import { DatePicker } from '../../components/DatePicker';
import { parseCalendarDate } from '../../types/calendar';
import {
  EVENT_LIMITS,
  EVENT_TYPE_OPTIONS,
  EVENT_TYPES,
  getEventDate,
  isValidEventDate,
  type EventType,
  type EventFormValues,
} from '../../types/event';
import './EventForm.css';

const MIN_EVENT_DATE = new Date(1900, 0, 1);
const MAX_EVENT_DATE = new Date(2099, 11, 31);

function readEventDate(value: string): Date | null {
  return isValidEventDate(value) ? parseCalendarDate(value) : null;
}

interface EventFormProps {
  value: EventFormValues;
  onChange: (changes: Partial<EventFormValues>) => void;
  disabled?: boolean;
}

export function EventForm({
  value,
  onChange,
  disabled = false,
}: EventFormProps) {
  const definition = EVENT_TYPES[value.type];

  const declarationsEnabled = value.declarationsEnabled === true;

  return (
    <div className="event-form">
      <div className="event-form-heading">
        <CalendarDays size={23} />

        <div>
          <h2>Dane wydarzenia</h2>

          <p>Wprowadź podstawowe informacje o organizowanym wydarzeniu.</p>
        </div>
      </div>

      <div className="event-form-section">
        <h3>INFORMACJE PODSTAWOWE</h3>

        <div className="form-group">
          <label className="form-label" htmlFor="event-name">
            Nazwa wydarzenia
            <span className="form-required"> *</span>
          </label>

          <input
            id="event-name"
            className="form-input"
            value={value.name}
            maxLength={EVENT_LIMITS.name}
            placeholder="Np. Ćwiczenia MDP"
            disabled={disabled}
            onChange={(event) =>
              onChange({
                name: event.target.value,
              })
            }
          />

          <span className="event-form-counter">
            {value.name.length}/{EVENT_LIMITS.name}
          </span>
        </div>

        <Dropdown
          label="Typ wydarzenia"
          value={value.type}
          options={EVENT_TYPE_OPTIONS}
          disabled={disabled}
          onChange={(type) =>
            onChange({
              type: type as EventType,
            })
          }
        />

        <div
          className="event-form-type-preview"
          style={{
            borderLeftColor: definition.color,
          }}
        >
          <span
            className="event-form-type-dot"
            style={{
              background: definition.color,
            }}
          />

          <div>
            <strong>{definition.label}</strong>

            <p>{definition.description}</p>
          </div>
        </div>
      </div>

      <div className="event-form-section">
        <h3>
          <Clock size={16} />
          TERMIN WYDARZENIA
        </h3>

        <label className="event-form-checkbox">
          <input
            type="checkbox"
            checked={value.allDay}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                allDay: event.target.checked,
              })
            }
          />

          <div>
            <strong>Wydarzenie całodniowe</strong>

            <span>Wydarzenie bez określonych godzin.</span>
          </div>
        </label>

        <div className="event-form-grid">
          <DatePicker
            label="Data rozpoczęcia *"
            value={readEventDate(value.startDate)}
            minDate={MIN_EVENT_DATE}
            maxDate={MAX_EVENT_DATE}
            disabled={disabled}
            inline
            onChange={(date) => {
              const startDate = getEventDate(date);

              onChange({
                startDate,
                endDate: value.endDate < startDate ? startDate : value.endDate,
              });
            }}
          />

          <DatePicker
            label="Data zakończenia *"
            value={readEventDate(value.endDate)}
            minDate={readEventDate(value.startDate) ?? MIN_EVENT_DATE}
            maxDate={MAX_EVENT_DATE}
            disabled={disabled}
            inline
            onChange={(date) =>
              onChange({
                endDate: getEventDate(date),
              })
            }
          />

          {!value.allDay && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="event-start-time">
                  Godzina rozpoczęcia *
                </label>

                <input
                  id="event-start-time"
                  type="time"
                  className="form-input"
                  value={value.startTime}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange({
                      startTime: event.target.value,
                    })
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="event-end-time">
                  Godzina zakończenia *
                </label>

                <input
                  id="event-end-time"
                  type="time"
                  className="form-input"
                  value={value.endTime}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange({
                      endTime: event.target.value,
                    })
                  }
                />
              </div>
            </>
          )}
        </div>
      </div>

      <div className="event-form-section">
        <h3>
          <MapPin size={16} />
          LOKALIZACJA
        </h3>

        <div className="form-group">
          <label className="form-label" htmlFor="event-location">
            Miejsce wydarzenia *
          </label>

          <input
            id="event-location"
            className="form-input"
            value={value.location}
            maxLength={EVENT_LIMITS.location}
            placeholder="Np. Remiza OSP Karlikowo"
            disabled={disabled}
            onChange={(event) =>
              onChange({
                location: event.target.value,
              })
            }
          />
        </div>
      </div>

      <div className="event-form-section">
        <h3>
          <AlignLeft size={16} />
          DODATKOWE INFORMACJE
        </h3>

        <div className="form-group">
          <label className="form-label" htmlFor="event-description">
            Opis wydarzenia
          </label>

          <textarea
            id="event-description"
            className="form-input event-form-description"
            value={value.description}
            maxLength={EVENT_LIMITS.description}
            placeholder="Wprowadź dodatkowe informacje, wymagania lub plan wydarzenia..."
            disabled={disabled}
            onChange={(event) =>
              onChange({
                description: event.target.value,
              })
            }
          />

          <span className="event-form-counter">
            {value.description.length}/{EVENT_LIMITS.description}
          </span>
        </div>
      </div>

      <div className="event-form-section">
        <h3>
          <ClipboardCheck size={16} />
          DEKLARACJE UDZIAŁU
          <span className="event-form-optional">Opcjonalne</span>
        </h3>

        <div
          className={[
            'event-form-declarations',
            declarationsEnabled ? 'is-enabled' : '',
            disabled ? 'is-disabled' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <label className="event-form-declarations-toggle">
            <div className="event-form-declarations-icon">
              <ClipboardCheck size={23} />
            </div>

            <div className="event-form-declarations-content">
              <strong>Włącz deklaracje udziału</strong>

              <span>
                Pozwól zaproszonym odbiorcom zadeklarować, czy planują
                uczestniczyć w wydarzeniu.
              </span>
            </div>

            <span className="event-form-switch">
              <input
                id="event-declarations-enabled"
                type="checkbox"
                role="switch"
                checked={declarationsEnabled}
                disabled={disabled}
                aria-label="Włącz deklaracje udziału"
                aria-describedby="event-declarations-info"
                onChange={(event) =>
                  onChange({
                    declarationsEnabled: event.target.checked,
                  })
                }
              />

              <span className="event-form-switch-track" aria-hidden="true" />
            </span>
          </label>

          <div className="event-form-declarations-status" aria-live="polite">
            <span
              className={
                declarationsEnabled
                  ? 'event-form-declarations-badge is-enabled'
                  : 'event-form-declarations-badge is-disabled'
              }
            >
              <span className="event-form-declarations-status-dot" />

              {declarationsEnabled
                ? 'Deklaracje włączone'
                : 'Deklaracje wyłączone'}
            </span>
          </div>

          {declarationsEnabled && (
            <div className="event-form-declarations-details">
              <div className="event-form-declarations-preview">
                <span className="event-form-declarations-preview-label">
                  Dostępne odpowiedzi
                </span>

                <div className="event-form-declarations-options">
                  <div className="event-form-declarations-option is-yes">
                    <CheckCircle2 size={19} />

                    <strong>Będę</strong>
                  </div>

                  <div className="event-form-declarations-option is-no">
                    <XCircle size={19} />

                    <strong>Nie będzie mnie</strong>
                  </div>
                </div>
              </div>

              <div className="event-form-declarations-rules">
                <div>
                  <CheckCircle2 size={15} />

                  <span>Odpowiedzi są dobrowolne.</span>
                </div>

                <div>
                  <CheckCircle2 size={15} />

                  <span>
                    Deklaracje są dostępne po opublikowaniu wydarzenia.
                  </span>
                </div>

                <div>
                  <CheckCircle2 size={15} />

                  <span>
                    Odpowiedź można zmienić lub wycofać do rozpoczęcia
                    wydarzenia.
                  </span>
                </div>

                <div>
                  <CheckCircle2 size={15} />

                  <span>
                    Organizator i administrator mają dostęp do odpowiedzi
                    zaproszonych odbiorców.
                  </span>
                </div>
              </div>
            </div>
          )}

          <div
            id="event-declarations-info"
            className="event-form-declarations-info"
          >
            <Info size={18} />

            <div>
              <strong>Informacja dla organizatora</strong>

              <p>
                Deklaracje udziału mają charakter wyłącznie informacyjny. Nie
                wpływają na listę obecności, frekwencję ani statystyki członków.
              </p>

              <p>
                Lista obecności nadal będzie tworzona na podstawie zapisanych
                uczestników wydarzenia, niezależnie od udzielonych odpowiedzi.
              </p>
            </div>
          </div>
        </div>
      </div>

      <p className="event-form-required-info">* Pola wymagane</p>
    </div>
  );
}

export default EventForm;

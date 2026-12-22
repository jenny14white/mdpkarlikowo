import { CalendarDays, Clock, MapPin, ChevronRight, Flag } from 'lucide-react';
import { useCalendar } from '../../hooks/useCalendar';
import { EVENT_TYPES } from '../../types/event';
import {
  formatCalendarFullDate,
  type CalendarCell,
} from '../../types/calendar';
import './CalendarAgenda.css';

interface CalendarAgendaProps {
  h: ReturnType<typeof useCalendar>;
}

function getAgendaTime(
  event: CalendarCell['events'][number],
  key: string
): string {
  if (event.allDay) {
    return 'Cały dzień';
  }

  const start = event.startDate === key ? event.startTime ?? '00:00' : '00:00';

  const end = event.endDate === key ? event.endTime ?? '24:00' : '24:00';

  return `${start}–${end}`;
}

export function CalendarAgenda({ h }: CalendarAgendaProps) {
  const activeCells = h.cells.filter(
    (cell) => cell.events.length > 0 || cell.holidays.length > 0
  );

  return (
    <section className="calendar-agenda">
      <div className="calendar-agenda-header">
        <div>
          <h3>Lista wydarzeń</h3>
          <p>{h.title}</p>
        </div>

        <span className="calendar-agenda-total">
          Liczba wydarzeń: {h.visibleEvents.length}
        </span>
      </div>

      {activeCells.length === 0 ? (
        <div className="calendar-agenda-empty">
          <CalendarDays size={38} />

          <h4>Brak wydarzeń</h4>

          <p>
            W wybranym okresie nie znaleziono wydarzeń odpowiadających aktualnym
            filtrom.
          </p>
        </div>
      ) : (
        <div className="calendar-agenda-days">
          {activeCells.map((cell) => (
            <div
              className={`calendar-agenda-day ${cell.today ? 'is-today' : ''}`}
              key={cell.key}
            >
              <div className="calendar-agenda-date">
                <button
                  type="button"
                  className="calendar-agenda-date-number"
                  onClick={() => h.openDay(cell.date)}
                >
                  {cell.date.getDate()}
                </button>

                <div>
                  <strong>{formatCalendarFullDate(cell.date)}</strong>

                  <span>
                    {cell.today
                      ? 'Dzisiaj'
                      : `Liczba wydarzeń: ${cell.events.length}`}
                  </span>
                </div>
              </div>

              <div className="calendar-agenda-items">
                {cell.holidays.map((holiday) => (
                  <div key={holiday.id} className="calendar-agenda-holiday">
                    <Flag size={16} />
                    {holiday.name}
                  </div>
                ))}

                {cell.events.map((event) => {
                  const definition = EVENT_TYPES[event.type];

                  return (
                    <button
                      type="button"
                      key={event.id}
                      className="calendar-agenda-event"
                      onClick={() => h.openEvent(event.id)}
                    >
                      <span
                        className="calendar-agenda-event-marker"
                        style={{
                          backgroundColor: definition.color,
                        }}
                      />

                      <div className="calendar-agenda-event-time">
                        <Clock size={14} />
                        {getAgendaTime(event, cell.key)}
                      </div>

                      <div className="calendar-agenda-event-main">
                        <strong>{event.name}</strong>

                        <span>
                          <MapPin size={13} />
                          {event.location}
                        </span>

                        {event.startDate !== event.endDate && (
                          <small>Wydarzenie wielodniowe</small>
                        )}
                      </div>

                      <span
                        className="calendar-agenda-event-type"
                        style={{
                          color: definition.color,
                          backgroundColor: `${definition.color}18`,
                        }}
                      >
                        {definition.label}
                      </span>

                      <ChevronRight
                        size={17}
                        className="calendar-agenda-arrow"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default CalendarAgenda;

import { CalendarDays, Clock, MapPin, ChevronRight, Flag } from 'lucide-react';
import { useCalendar } from '../../hooks/useCalendar';
import { EVENT_TYPES } from '../../types/event';
import {
  formatCalendarFullDate,
  type CalendarCell,
} from '../../types/calendar';
import './CalendarDay.css';

interface CalendarDayProps {
  h: ReturnType<typeof useCalendar>;
}

function getDayEventTime(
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

export function CalendarDay({ h }: CalendarDayProps) {
  const cell = h.cells[0];

  if (!cell) {
    return null;
  }

  const allDayEvents = cell.events.filter((event) => event.allDay);

  const timedEvents = cell.events.filter((event) => !event.allDay);

  function renderEvent(event: CalendarCell['events'][number]) {
    const definition = EVENT_TYPES[event.type];

    return (
      <button
        type="button"
        key={event.id}
        className="calendar-day-event"
        style={{
          borderLeftColor: definition.color,
        }}
        onClick={() => h.openEvent(event.id)}
      >
        <div
          className="calendar-day-event-time"
          style={{ color: definition.color }}
        >
          <Clock size={15} />
          <span>{getDayEventTime(event, cell.key)}</span>
        </div>

        <div className="calendar-day-event-content">
          <div className="calendar-day-event-title">
            <strong>{event.name}</strong>

            <span
              className="calendar-day-type"
              style={{
                color: definition.color,
                backgroundColor: `${definition.color}18`,
              }}
            >
              {definition.label}
            </span>
          </div>

          <div className="calendar-day-event-meta">
            <span>
              <MapPin size={14} />
              {event.location}
            </span>

            {event.startDate !== event.endDate && (
              <span>
                <CalendarDays size={14} />
                Wydarzenie wielodniowe
              </span>
            )}
          </div>

          {event.description && <p>{event.description}</p>}
        </div>

        <ChevronRight size={18} className="calendar-day-event-arrow" />
      </button>
    );
  }

  return (
    <section className="calendar-day">
      <div className="calendar-day-header">
        <div className={`calendar-day-date ${cell.today ? 'is-today' : ''}`}>
          {cell.date.getDate()}
        </div>

        <div className="calendar-day-heading">
          <h3>{formatCalendarFullDate(cell.date)}</h3>

          <p>
            Liczba wydarzeń: {cell.events.length}
            {cell.today ? ' · Dzisiaj' : ''}
          </p>
        </div>
      </div>

      {cell.holidays.length > 0 && (
        <div className="calendar-day-holidays">
          {cell.holidays.map((holiday) => (
            <div key={holiday.id}>
              <Flag size={17} />
              <span>{holiday.name}</span>
            </div>
          ))}
        </div>
      )}

      {allDayEvents.length > 0 && (
        <div className="calendar-day-section">
          <h4>Wydarzenia całodniowe</h4>

          <div className="calendar-day-events">
            {allDayEvents.map(renderEvent)}
          </div>
        </div>
      )}

      {timedEvents.length > 0 && (
        <div className="calendar-day-section">
          <h4>Harmonogram dnia</h4>

          <div className="calendar-day-events">
            {timedEvents.map(renderEvent)}
          </div>
        </div>
      )}

      {cell.events.length === 0 && (
        <div className="calendar-day-empty">
          <CalendarDays size={38} />

          <h4>Brak wydarzeń</h4>

          <p>Na ten dzień nie ma wydarzeń odpowiadających aktualnym filtrom.</p>
        </div>
      )}
    </section>
  );
}

export default CalendarDay;

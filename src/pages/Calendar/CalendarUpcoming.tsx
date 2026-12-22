import { CalendarDays, Clock, MapPin, ChevronRight } from 'lucide-react';
import { useCalendar } from '../../hooks/useCalendar';
import { EVENT_TYPES, formatEventTimeRange } from '../../types/event';
import { parseCalendarDate, calendarDateKey } from '../../types/calendar';
import './CalendarUpcoming.css';

interface CalendarUpcomingProps {
  h: ReturnType<typeof useCalendar>;
}

function getRelativeDate(value: string, today: Date): string {
  const date = parseCalendarDate(value);

  const difference = Math.round(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
      86400000
  );

  if (difference === 0) {
    return 'Dzisiaj';
  }

  if (difference === 1) {
    return 'Jutro';
  }

  if (difference > 1) {
    return `Za ${difference} dni`;
  }

  return calendarDateKey(date);
}

export function CalendarUpcoming({ h }: CalendarUpcomingProps) {
  return (
    <section className="calendar-upcoming">
      <div className="calendar-upcoming-header">
        <div className="calendar-upcoming-header-icon">
          <CalendarDays size={19} />
        </div>

        <div>
          <h3>Najbliższe wydarzenia</h3>

          <p>
            {h.scope === 'personal'
              ? 'Twój nadchodzący harmonogram'
              : 'Nadchodzący harmonogram jednostki'}
          </p>
        </div>
      </div>

      {h.loading ? (
        <div className="calendar-upcoming-empty">Wczytywanie wydarzeń...</div>
      ) : h.upcomingEvents.length === 0 ? (
        <div className="calendar-upcoming-empty">
          <CalendarDays size={30} />

          <strong>Brak nadchodzących wydarzeń</strong>

          <p>Nowe opublikowane wydarzenia pojawią się tutaj automatycznie.</p>
        </div>
      ) : (
        <div className="calendar-upcoming-list">
          {h.upcomingEvents.map((event) => {
            const definition = EVENT_TYPES[event.type];
            const date = parseCalendarDate(event.startDate);

            return (
              <button
                type="button"
                key={event.id}
                className="calendar-upcoming-event"
                onClick={() => h.openEvent(event.id)}
              >
                <div
                  className="calendar-upcoming-date"
                  style={{
                    color: definition.color,
                    backgroundColor: `${definition.color}12`,
                    borderColor: `${definition.color}30`,
                  }}
                >
                  <strong>{date.getDate()}</strong>

                  <span>
                    {date.toLocaleDateString('pl-PL', {
                      month: 'short',
                    })}
                  </span>
                </div>

                <div className="calendar-upcoming-content">
                  <div className="calendar-upcoming-title">
                    <strong>{event.name}</strong>

                    <span
                      className="calendar-upcoming-relative"
                      style={{ color: definition.color }}
                    >
                      {getRelativeDate(event.startDate, h.today)}
                    </span>
                  </div>

                  <div className="calendar-upcoming-meta">
                    <span>
                      <Clock size={12} />
                      {formatEventTimeRange(event)}
                    </span>

                    <span>
                      <MapPin size={12} />
                      {event.location}
                    </span>
                  </div>
                </div>

                <ChevronRight size={17} className="calendar-upcoming-arrow" />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default CalendarUpcoming;

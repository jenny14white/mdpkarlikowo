import { Clock, MapPin } from 'lucide-react';
import { useCalendar } from '../../hooks/useCalendar';
import { EVENT_TYPES } from '../../types/event';
import { CALENDAR_WEEKDAYS, isCalendarWeekend } from '../../types/calendar';
import './CalendarWeek.css';

interface CalendarWeekProps {
  h: ReturnType<typeof useCalendar>;
}

interface TimelineEvent {
  id: string;
  name: string;
  location: string;
  color: string;
  start: number;
  end: number;
  column: number;
  columns: number;
}

const HOUR_HEIGHT = 56;
const DAY_HEIGHT = HOUR_HEIGHT * 24;

function timeToMinutes(value: string | null): number {
  if (!value) return 0;

  const [hours, minutes] = value.split(':').map(Number);

  return hours * 60 + minutes;
}

function formatMinutes(value: number): string {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}`;
}

function layoutTimelineEvents(
  events: Omit<TimelineEvent, 'column' | 'columns'>[]
): TimelineEvent[] {
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end);

  const groups: (typeof sorted)[] = [];
  let groupEnd = -1;

  for (const event of sorted) {
    if (!groups.length || event.start >= groupEnd) {
      groups.push([event]);
      groupEnd = event.end;
    } else {
      groups[groups.length - 1].push(event);
      groupEnd = Math.max(groupEnd, event.end);
    }
  }

  return groups.flatMap((group) => {
    const columnEnds: number[] = [];

    const positioned = group.map((event) => {
      let column = columnEnds.findIndex((end) => end <= event.start);

      if (column === -1) {
        column = columnEnds.length;
      }

      columnEnds[column] = event.end;

      return {
        ...event,
        column,
      };
    });

    return positioned.map((event) => ({
      ...event,
      columns: columnEnds.length,
    }));
  });
}

export function CalendarWeek({ h }: CalendarWeekProps) {
  const currentMinutes = h.today.getHours() * 60 + h.today.getMinutes();

  return (
    <div className="calendar-week">
      <div className="calendar-week-scroll">
        <div className="calendar-week-content">
          <div className="calendar-week-header">
            <div className="calendar-week-timezone">
              <Clock size={15} />
            </div>

            {h.cells.map((cell, index) => (
              <button
                type="button"
                key={cell.key}
                className={[
                  'calendar-week-day-heading',
                  cell.today ? 'is-today' : '',
                  isCalendarWeekend(cell.date) ? 'is-weekend' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => h.openDay(cell.date)}
              >
                <span>{CALENDAR_WEEKDAYS[index]}</span>
                <strong>{cell.date.getDate()}</strong>
              </button>
            ))}
          </div>

          <div className="calendar-week-all-day">
            <div className="calendar-week-all-day-label">Cały dzień</div>

            {h.cells.map((cell) => (
              <div key={cell.key} className="calendar-week-all-day-cell">
                {cell.holidays.map((holiday) => (
                  <div className="calendar-week-holiday" key={holiday.id}>
                    {holiday.name}
                  </div>
                ))}

                {cell.events
                  .filter((event) => event.allDay)
                  .map((event) => {
                    const color = EVENT_TYPES[event.type].color;

                    return (
                      <button
                        type="button"
                        key={event.id}
                        className="calendar-week-all-day-event"
                        style={{
                          color,
                          backgroundColor: `${color}18`,
                          borderLeftColor: color,
                        }}
                        onClick={() => h.openEvent(event.id)}
                      >
                        {event.name}
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>

          <div className="calendar-week-timeline-scroll">
            <div className="calendar-week-timeline">
              <div className="calendar-week-hours">
                {Array.from({ length: 24 }, (_, hour) => (
                  <div
                    className="calendar-week-hour-label"
                    key={hour}
                    style={{ height: HOUR_HEIGHT }}
                  >
                    {String(hour).padStart(2, '0')}:00
                  </div>
                ))}
              </div>

              {h.cells.map((cell) => {
                const timelineEvents = layoutTimelineEvents(
                  cell.events
                    .filter((event) => !event.allDay)
                    .map((event) => ({
                      id: event.id,
                      name: event.name,
                      location: event.location,
                      color: EVENT_TYPES[event.type].color,
                      start:
                        event.startDate === cell.key
                          ? timeToMinutes(event.startTime)
                          : 0,
                      end:
                        event.endDate === cell.key
                          ? timeToMinutes(event.endTime)
                          : 1440,
                    }))
                    .filter((event) => event.end > event.start)
                );

                return (
                  <div
                    key={cell.key}
                    className={`calendar-week-day-column ${
                      cell.today ? 'is-today' : ''
                    }`}
                    style={{ height: DAY_HEIGHT }}
                  >
                    {Array.from({ length: 24 }, (_, hour) => (
                      <div
                        key={hour}
                        className="calendar-week-hour-cell"
                        style={{ height: HOUR_HEIGHT }}
                      />
                    ))}

                    {timelineEvents.map((event) => {
                      const top = (event.start / 60) * HOUR_HEIGHT;

                      const height =
                        ((event.end - event.start) / 60) * HOUR_HEIGHT;

                      return (
                        <button
                          type="button"
                          key={event.id}
                          className="calendar-week-timed-event"
                          title={`${event.name} ${formatMinutes(
                            event.start
                          )}–${formatMinutes(event.end)}`}
                          style={{
                            top,
                            height: Math.max(2, height - 2),
                            left: `calc(${
                              (event.column / event.columns) * 100
                            }% + 2px)`,
                            width: `calc(${100 / event.columns}% - 4px)`,
                            color: event.color,
                            backgroundColor: `${event.color}25`,
                            borderLeftColor: event.color,
                          }}
                          onClick={() => h.openEvent(event.id)}
                        >
                          <span className="calendar-week-event-time">
                            {formatMinutes(event.start)}–
                            {formatMinutes(event.end)}
                          </span>

                          <strong>{event.name}</strong>

                          {height >= 65 && event.location && (
                            <span className="calendar-week-event-location">
                              <MapPin size={11} />
                              {event.location}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {cell.today && (
                      <div
                        className="calendar-week-current-time"
                        style={{
                          top: (currentMinutes / 60) * HOUR_HEIGHT,
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CalendarWeek;

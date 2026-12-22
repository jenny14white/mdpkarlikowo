import { useCalendar } from '../../hooks/useCalendar';
import { EVENT_TYPES } from '../../types/event';
import {
  CALENDAR_WEEKDAYS_SHORT,
  isCalendarWeekend,
} from '../../types/calendar';
import './CalendarMonth.css';

interface CalendarMonthProps {
  h: ReturnType<typeof useCalendar>;
}

export function CalendarMonth({ h }: CalendarMonthProps) {
  return (
    <div className="calendar-month">
      <p className="calendar-month-hint">
        Wybierz dzień, aby zobaczyć szczegóły. Liczba pod datą oznacza liczbę
        wydarzeń.
      </p>
      <div className="calendar-month-scroll">
        <div className="calendar-month-grid">
          {CALENDAR_WEEKDAYS_SHORT.map((day, index) => (
            <div
              key={day}
              className={`calendar-month-weekday ${
                index >= 5 ? 'is-weekend' : ''
              }`}
            >
              {day}
            </div>
          ))}

          {h.cells.map((cell) => {
            const visibleEvents = cell.events.slice(0, 3);
            const remaining = cell.events.length - 3;

            return (
              <div
                key={cell.key}
                className={[
                  'calendar-month-cell',
                  !cell.currentMonth ? 'is-outside' : '',
                  cell.today ? 'is-today' : '',
                  isCalendarWeekend(cell.date) ? 'is-weekend' : '',
                  cell.holidays.length ? 'is-holiday' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="calendar-month-cell-header">
                  <button
                    type="button"
                    className="calendar-month-day-number"
                    onClick={() => h.openDay(cell.date)}
                    aria-label={[
                      `Otwórz dzień ${cell.key}`,
                      ...cell.holidays.map((day) => day.name),
                      `Liczba wydarzeń: ${cell.events.length}`,
                    ].join(', ')}
                  >
                    {cell.date.getDate()}
                  </button>

                  {cell.events.length > 0 && (
                    <span className="calendar-month-count">
                      {cell.events.length}
                    </span>
                  )}
                </div>

                <div className="calendar-month-holidays">
                  {cell.holidays.map((holiday) => (
                    <span key={holiday.id} title={holiday.name}>
                      {holiday.name}
                    </span>
                  ))}
                </div>

                <div className="calendar-month-events">
                  {visibleEvents.map((event) => {
                    const definition = EVENT_TYPES[event.type];
                    const firstDay = event.startDate === cell.key;
                    const lastDay = event.endDate === cell.key;
                    const multiDay = event.startDate !== event.endDate;

                    return (
                      <button
                        type="button"
                        key={event.id}
                        className={[
                          'calendar-month-event',
                          multiDay ? 'is-multiday' : '',
                          !firstDay ? 'is-continuation' : '',
                          !lastDay ? 'is-continuing' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        style={{
                          color: definition.color,
                          backgroundColor: `${definition.color}18`,
                          borderLeftColor: definition.color,
                        }}
                        title={event.name}
                        onClick={() => h.openEvent(event.id)}
                      >
                        {!event.allDay && firstDay && event.startTime && (
                          <span className="calendar-month-event-time">
                            {event.startTime}
                          </span>
                        )}

                        <span className="calendar-month-event-name">
                          {event.name}
                        </span>
                      </button>
                    );
                  })}

                  {remaining > 0 && (
                    <button
                      type="button"
                      className="calendar-month-more"
                      onClick={() => h.openDay(cell.date)}
                    >
                      +{remaining} więcej
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default CalendarMonth;

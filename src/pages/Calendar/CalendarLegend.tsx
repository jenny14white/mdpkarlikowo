import { List, Flag, CalendarDays } from 'lucide-react';
import { useCalendar } from '../../hooks/useCalendar';
import { EVENT_TYPES, type EventType } from '../../types/event';
import { EVENT_ICONS } from '../Events/EventLegend';
import './CalendarLegend.css';

interface CalendarLegendProps {
  h: ReturnType<typeof useCalendar>;
}

export function CalendarLegend({ h }: CalendarLegendProps) {
  const types = Object.entries(EVENT_TYPES) as [
    EventType,
    (typeof EVENT_TYPES)[EventType]
  ][];

  return (
    <section className="calendar-legend">
      <div className="calendar-legend-header">
        <div className="calendar-legend-header-icon">
          <List size={19} />
        </div>

        <div>
          <h3>Legenda kalendarza</h3>
          <p>Kliknij typ, aby filtrować wydarzenia</p>
        </div>
      </div>

      <div className="calendar-legend-content">
        <div className="calendar-legend-grid">
          {types.map(([type, definition]) => {
            const Icon = EVENT_ICONS[type];
            const active = h.filters.type === type;
            const dimmed = h.filters.type !== 'all' && !active;

            return (
              <button
                type="button"
                key={type}
                className={[
                  'calendar-legend-item',
                  active ? 'is-active' : '',
                  dimmed ? 'is-dimmed' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{
                  borderColor: active ? `${definition.color}70` : undefined,
                }}
                aria-pressed={active}
                onClick={() =>
                  h.updateFilters({
                    type: active ? 'all' : type,
                  })
                }
              >
                <div
                  className="calendar-legend-icon"
                  style={{
                    color: definition.color,
                    backgroundColor: `${definition.color}15`,
                  }}
                >
                  <Icon size={17} />
                </div>

                <div className="calendar-legend-label">
                  <strong>{definition.label}</strong>

                  <span>{definition.description}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="calendar-legend-extra">
          <button
            type="button"
            className={`calendar-legend-holiday ${
              h.filters.showHolidays ? 'is-active' : ''
            }`}
            aria-pressed={h.filters.showHolidays}
            onClick={() =>
              h.updateFilters({
                showHolidays: !h.filters.showHolidays,
              })
            }
          >
            <Flag size={17} />

            <span>Polskie święta ustawowe</span>

            <small>{h.filters.showHolidays ? 'Widoczne' : 'Ukryte'}</small>
          </button>

          <div className="calendar-legend-today">
            <CalendarDays size={17} />
            <span>Czerwone wyróżnienie – dzisiejszy dzień</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CalendarLegend;

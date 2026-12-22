import {
  Flame,
  Users,
  Trophy,
  GraduationCap,
  ClipboardCheck,
  CalendarDays,
  Tent,
  Calendar,
  List,
} from 'lucide-react';
import { EVENT_TYPES, type EventType } from '../../types/event';
import './EventLegend.css';

export const EVENT_ICONS = {
  exercise: Flame,
  meeting: Users,
  competition: Trophy,
  training: GraduationCap,
  test: ClipboardCheck,
  celebration: CalendarDays,
  camp: Tent,
  other: Calendar,
};

export function EventLegend() {
  const types = Object.entries(EVENT_TYPES) as [
    EventType,
    (typeof EVENT_TYPES)[EventType]
  ][];

  return (
    <section className="event-legend">
      <div className="event-legend-header">
        <h2>
          <List size={17} />
          Legenda wydarzeń
        </h2>
      </div>

      <div className="event-legend-grid">
        {types.map(([type, definition]) => {
          const Icon = EVENT_ICONS[type];

          return (
            <div
              className="event-legend-item"
              key={type}
              title={definition.description}
            >
              <div
                className="event-legend-icon"
                style={{
                  color: definition.color,
                  background: `${definition.color}15`,
                  borderColor: `${definition.color}30`,
                }}
              >
                <Icon size={16} />
              </div>

              <span>{definition.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default EventLegend;

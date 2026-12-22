import {
  CalendarDays,
  CalendarClock,
  CalendarCheck,
  BarChart3,
} from 'lucide-react';
import type { EventStatistics as Statistics } from '../../types/event';
import './EventStatistics.css';

interface EventStatisticsProps {
  statistics: Statistics;
  monthLabel: string;
  loading?: boolean;
}

export function EventStatistics({
  statistics,
  monthLabel,
  loading = false,
}: EventStatisticsProps) {
  const items = [
    {
      id: 'total',
      label: 'Wydarzenia w tym miesiącu',
      value: statistics.total,
      icon: CalendarDays,
      color: '#ff3028',
      background: 'rgba(255, 48, 40, 0.09)',
    },
    {
      id: 'upcoming',
      label: 'Nadchodzące w tym miesiącu',
      value: statistics.upcoming,
      icon: CalendarClock,
      color: '#22c55e',
      background: 'rgba(34, 197, 94, 0.09)',
    },
    {
      id: 'completed',
      label: 'Zakończone w tym miesiącu',
      value: statistics.completed,
      icon: CalendarCheck,
      color: '#eab308',
      background: 'rgba(234, 179, 8, 0.09)',
    },
  ];

  return (
    <section className="event-statistics">
      <div className="event-statistics-header">
        <h2>
          <BarChart3 size={17} />
          Statystyki wydarzeń
        </h2>

        <span className="event-statistics-month">{monthLabel}</span>
      </div>

      <div className="event-statistics-grid">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <div className="event-statistics-card" key={item.id}>
              <div className="event-statistics-card-top">
                <div
                  className="event-statistics-icon"
                  style={{
                    color: item.color,
                    background: item.background,
                  }}
                >
                  <Icon size={21} />
                </div>

                <strong
                  className="event-statistics-value"
                  style={{ color: item.color }}
                >
                  {loading ? '—' : item.value}
                </strong>
              </div>

              <span className="event-statistics-label">{item.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default EventStatistics;

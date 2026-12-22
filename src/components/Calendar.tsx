import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Calendar.css';

type CalendarProps = {
  onSelect?: (date: Date) => void;
  compact?: boolean;
  selectedDate?: Date | null;
  minDate?: Date;
  maxDate?: Date;
  events?: readonly { startDate: string; endDate: string }[];
  attendance?: readonly { date: string }[];
};

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

export function Calendar({
  onSelect,
  compact = false,
  selectedDate,
  minDate,
  maxDate,
  events = [],
  attendance = [],
}: CalendarProps) {
  const valid = (value?: Date | null): value is Date =>
    Boolean(value && !Number.isNaN(value.getTime()));
  const minimum = valid(minDate) ? dateKey(minDate) : null;
  const maximum = valid(maxDate) ? dateKey(maxDate) : null;

  const isAllowed = (value: Date) => {
    const key = dateKey(value);
    return (!minimum || key >= minimum) && (!maximum || key <= maximum);
  };

  const [date, setDate] = useState(() => {
    const initial = valid(selectedDate) ? selectedDate : new Date();
    if (valid(minDate) && minimum && dateKey(initial) < minimum) return minDate;
    if (valid(maxDate) && maximum && dateKey(initial) > maximum) return maxDate;
    return initial;
  });
  const [internalSelected, select] = useState(new Date());
  const selected = selectedDate === undefined ? internalSelected : selectedDate;
  const [mode, setMode] = useState('Miesiąc');
  const view = compact ? 'Miesiąc' : mode;
  const y = date.getFullYear();
  const m = date.getMonth();
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7;
  const start =
    view === 'Tydzień'
      ? new Date(y, m, date.getDate() - ((date.getDay() + 6) % 7))
      : view === 'Dzień'
      ? date
      : new Date(y, m, 1 - offset);
  const count =
    view === 'Dzień'
      ? 1
      : view === 'Tydzień'
      ? 7
      : Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7;

  function canMove(n: number): boolean {
    if (!compact || (!minimum && !maximum)) return true;
    const first = dateKey(new Date(y, m + n, 1));
    const last = dateKey(new Date(y, m + n + 1, 0));
    return (!minimum || last >= minimum) && (!maximum || first <= maximum);
  }

  function move(n: number) {
    if (!canMove(n)) return;
    setDate(
      view === 'Miesiąc'
        ? new Date(y, m + n, 1)
        : new Date(y, m, date.getDate() + n * (view === 'Tydzień' ? 7 : 1))
    );
  }

  return (
    <div className="calendar">
      <div className="calendar-toolbar">
        <button
          type="button"
          aria-label="Poprzedni okres"
          disabled={!canMove(-1)}
          onClick={() => move(-1)}
        >
          <ChevronLeft size={15} />
        </button>
        <button
          type="button"
          aria-label="Następny okres"
          disabled={!canMove(1)}
          onClick={() => move(1)}
        >
          <ChevronRight size={15} />
        </button>
        <button
          type="button"
          disabled={!isAllowed(new Date())}
          onClick={() => {
            const today = new Date();
            if (!isAllowed(today)) return;
            setDate(today);
            select(today);
            if (compact) onSelect?.(today);
          }}
        >
          Dzisiaj
        </button>
        <strong>
          {date.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}
        </strong>
      </div>
      {!compact && (
        <div className="calendar-modes">
          {['Miesiąc', 'Tydzień', 'Dzień'].map((v) => (
            <button
              type="button"
              className={view === v ? 'active' : ''}
              aria-pressed={view === v}
              key={v}
              onClick={() => setMode(v)}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      <div
        className="calendar-grid"
        style={{ gridTemplateColumns: view === 'Dzień' ? '1fr' : undefined }}
      >
        {view !== 'Dzień' &&
          ['PN', 'WT', 'ŚR', 'CZ', 'PT', 'SO', 'ND'].map((d) => (
            <small key={d}>{d}</small>
          ))}
        {Array.from({ length: count }, (_, i) => {
          const d = new Date(
            start.getFullYear(),
            start.getMonth(),
            start.getDate() + i
          );
          const key = dateKey(d);
          const hasEvent = events.some(
            (event) => event.startDate <= key && event.endDate >= key
          );
          const hasAttendance = attendance.some((list) => list.date === key);
          const isSelected = valid(selected) && key === dateKey(selected);
          const isToday = key === dateKey(new Date());
          const disabled = !isAllowed(d);
          return (
            <button
              type="button"
              key={key}
              className={`${d.getMonth() !== m ? 'muted' : ''} ${
                isSelected ? 'selected' : ''
              }`}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              disabled={disabled}
              aria-label={`${d.toLocaleDateString('pl-PL')}${
                hasEvent ? ', wydarzenie' : ''
              }${hasAttendance ? ', lista obecności' : ''}`}
              onClick={() => {
                if (disabled) return;
                select(d);
                setDate(d);
                onSelect?.(d);
              }}
            >
              <span>{d.getDate()}</span>
              <span className="calendar-day-dots" aria-hidden="true">
                {hasEvent && <i className="calendar-event-dot" />}
                {hasAttendance && <i className="calendar-attendance-dot" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

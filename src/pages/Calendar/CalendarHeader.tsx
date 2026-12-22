import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Search,
  RefreshCw,
  X,
  Download,
} from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import type { useCalendar } from '../../hooks/useCalendar';
import {
  CALENDAR_VIEWS,
  CALENDAR_SCOPES,
  DEFAULT_CALENDAR_FILTERS,
  getCalendarScopeDescription,
  isCalendarScope,
} from '../../types/calendar';
import { EVENT_TYPE_OPTIONS, isEventType } from '../../types/event';
import './CalendarHeader.css';

interface CalendarHeaderProps {
  h: ReturnType<typeof useCalendar>;
  onExport: () => void;
}

export function CalendarHeader({ h, onExport }: CalendarHeaderProps) {
  const canExport =
    h.ready &&
    h.canView &&
    !h.loading &&
    !h.error &&
    (h.scope === 'personal' || h.canViewUnit);

  const canRefresh = h.ready && h.canView && !h.loading;

  const scopeOptions = CALENDAR_SCOPES.filter(
    (item) => item.value === 'personal' || h.canViewUnit
  ).map((item) => ({
    value: item.value,
    label: item.label,
  }));

  const hasActiveFilters =
    h.filters.search !== DEFAULT_CALENDAR_FILTERS.search ||
    h.filters.type !== DEFAULT_CALENDAR_FILTERS.type ||
    h.filters.showHolidays !== DEFAULT_CALENDAR_FILTERS.showHolidays;

  function handleScopeChange(value: string) {
    if (!isCalendarScope(value)) return;

    if (value === 'all' && !h.canViewUnit) {
      return;
    }

    h.setScope(value);
  }

  function handleTypeChange(value: string) {
    if (value !== 'all' && !isEventType(value)) {
      return;
    }

    h.updateFilters({
      type: value,
    });
  }

  function handleExport() {
    if (!canExport) return;

    onExport();
  }

  function handleRefresh() {
    if (!canRefresh) return;

    h.refresh();
  }

  return (
    <header className="calendar-page-header">
      <div className="calendar-header-top">
        <div className="calendar-heading">
          <div className="calendar-heading-icon">
            <CalendarDays size={25} />
          </div>

          <div>
            <h1>Kalendarz</h1>

            <p>Harmonogram wydarzeń MDP Karlikowo</p>
          </div>
        </div>

        <div className="calendar-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleRefresh}
            disabled={!canRefresh}
            title="Odśwież kalendarz"
          >
            <RefreshCw
              size={16}
              className={h.loading ? 'calendar-page-spinner' : undefined}
            />

            {h.loading ? 'Wczytywanie...' : 'Odśwież'}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExport}
            disabled={!canExport}
            title={
              h.scope === 'personal'
                ? 'Eksportuj wydarzenia z mojego kalendarza'
                : 'Eksportuj wydarzenia całej jednostki'
            }
          >
            <Download size={16} />
            Eksportuj
          </button>
        </div>
      </div>

      <div className="calendar-header-toolbar">
        <div className="calendar-navigation">
          <button
            type="button"
            className="btn btn-secondary calendar-nav-button"
            aria-label="Poprzedni okres"
            title="Poprzedni okres"
            disabled={!h.canView}
            onClick={() => h.move(-1)}
          >
            <ChevronLeft size={19} />
          </button>

          <button
            type="button"
            className="btn btn-secondary calendar-nav-button"
            aria-label="Następny okres"
            title="Następny okres"
            disabled={!h.canView}
            onClick={() => h.move(1)}
          >
            <ChevronRight size={19} />
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={!h.canView}
            onClick={h.goToday}
          >
            Dzisiaj
          </button>

          <h2 aria-live="polite">{h.title}</h2>
        </div>

        <div
          className="calendar-view-switch"
          role="group"
          aria-label="Widok kalendarza"
        >
          {CALENDAR_VIEWS.map((item) => (
            <button
              type="button"
              key={item.value}
              className={h.view === item.value ? 'active' : ''}
              aria-pressed={h.view === item.value}
              disabled={!h.canView}
              onClick={() => h.setView(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="calendar-header-filters">
        <div className="calendar-search">
          <Search size={17} />

          <input
            type="search"
            value={h.filters.search}
            placeholder="Szukaj wydarzenia..."
            aria-label="Szukaj wydarzenia"
            title="Szukaj według nazwy, lokalizacji, opisu, autora lub odbiorców"
            disabled={!h.canView}
            onChange={(event) =>
              h.updateFilters({
                search: event.target.value,
              })
            }
          />

          {h.filters.search && (
            <button
              type="button"
              aria-label="Wyczyść wyszukiwanie"
              title="Wyczyść wyszukiwanie"
              disabled={!h.canView}
              onClick={() =>
                h.updateFilters({
                  search: '',
                })
              }
            >
              <X size={15} />
            </button>
          )}
        </div>

        <Dropdown
          label="Typ wydarzenia"
          value={h.filters.type}
          options={[
            {
              value: 'all',
              label: 'Wszystkie typy',
            },
            ...EVENT_TYPE_OPTIONS,
          ]}
          disabled={!h.canView}
          onChange={handleTypeChange}
        />

        {h.canViewUnit && (
          <div title={getCalendarScopeDescription(h.scope)}>
            <Dropdown
              label="Zakres kalendarza"
              value={h.scope}
              options={scopeOptions}
              disabled={!h.canView}
              onChange={handleScopeChange}
            />
          </div>
        )}

        <label className="calendar-holiday-toggle">
          <input
            type="checkbox"
            checked={h.filters.showHolidays}
            disabled={!h.canView}
            onChange={(event) =>
              h.updateFilters({
                showHolidays: event.target.checked,
              })
            }
          />
          Polskie święta
        </label>

        <button
          type="button"
          className="btn btn-ghost"
          disabled={!h.canView || !hasActiveFilters}
          onClick={h.resetFilters}
          title="Przywróć domyślne filtry"
        >
          Wyczyść filtry
        </button>
      </div>
    </header>
  );
}

export default CalendarHeader;

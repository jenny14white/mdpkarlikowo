import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  Search,
  MapPin,
  Users,
  ClipboardList,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  Loader2,
  FilterX,
  Info,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { EventType } from '../../types/event';
import type { AttendanceEvent, AttendanceList } from '../../types/attendance';
import {
  EVENT_TYPES,
  EVENT_TYPE_OPTIONS,
  EVENT_STATUS_LABELS,
  EVENT_STATUS_COLORS,
} from '../../types/event';
import './AttendanceEventPicker.css';

interface AttendanceEventPickerProps {
  events: readonly AttendanceEvent[];
  lists: readonly AttendanceList[];
  loading?: boolean;
  error?: string | null;
  busy?: boolean;
  onSelect: (event: AttendanceEvent) => void;
  onBack: () => void;
  onRefresh?: () => void;
}

type EventTypeFilter = 'all' | EventType;

type EventAttendanceFilter = 'all' | 'withLists' | 'withoutLists';

type EventStatusFilter = 'all' | 'upcoming' | 'ongoing' | 'completed';

type EventSort = 'newest' | 'oldest' | 'name';

interface EventPickerFilters {
  search: string;
  type: EventTypeFilter;
  status: EventStatusFilter;
  dateFrom: string;
  dateTo: string;
  attendance: EventAttendanceFilter;
  sort: EventSort;
}

const DEFAULT_FILTERS: EventPickerFilters = {
  search: '',
  type: 'all',
  status: 'all',
  dateFrom: '',
  dateTo: '',
  attendance: 'all',
  sort: 'newest',
};

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const EMPTY_EVENTS: readonly AttendanceEvent[] = [];

const EMPTY_LISTS: readonly AttendanceList[] = [];

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('pl-PL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ');
}

function matchesSearch(value: string, search: string): boolean {
  const normalizedValue = normalizeSearch(value);

  const words = normalizeSearch(search).split(' ').filter(Boolean);

  return words.every((word) => normalizedValue.includes(word));
}

function getToday(): string {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(now.getMonth() + 1).padStart(2, '0');

  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function formatDate(value: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Brak daty';
  }

  const [year, month, day] = value.split('-');

  return `${day}.${month}.${year}`;
}

function formatDateRange(event: AttendanceEvent): string {
  const start = formatDate(event.date);

  const endDate = event.endDate || event.date;

  if (event.date === endDate) {
    return start;
  }

  return `${start} – ${formatDate(endDate)}`;
}

function getAttendanceEventStatus(
  event: AttendanceEvent,
  today: string
): Exclude<EventStatusFilter, 'all'> {
  const endDate = event.endDate || event.date;

  if (event.date > today) {
    return 'upcoming';
  }

  if (endDate < today) {
    return 'completed';
  }

  return 'ongoing';
}

function getAttendanceListLabel(count: number): string {
  if (count === 1) {
    return '1 lista obecności';
  }

  const lastDigit = count % 10;

  const lastTwoDigits = count % 100;

  if (
    lastDigit >= 2 &&
    lastDigit <= 4 &&
    !(lastTwoDigits >= 12 && lastTwoDigits <= 14)
  ) {
    return `${count} listy obecności`;
  }

  return `${count} list obecności`;
}

function getParticipantLabel(count: number): string {
  if (count === 1) {
    return '1 uczestnik';
  }

  return `${count} uczestników`;
}

function getParticipantCount(event: AttendanceEvent): number {
  if (Array.isArray(event.participantIds)) {
    return new Set(event.participantIds).size;
  }

  if (Array.isArray(event.participants)) {
    return event.participants.length;
  }

  return 0;
}

export function AttendanceEventPicker({
  events = EMPTY_EVENTS,
  lists = EMPTY_LISTS,
  loading = false,
  error = '',
  busy = false,
  onSelect,
  onBack,
  onRefresh,
}: AttendanceEventPickerProps) {
  const [filters, setFilters] = useState<EventPickerFilters>({
    ...DEFAULT_FILTERS,
  });

  const [page, setPage] = useState(1);

  const [pageSize, setPageSize] = useState(10);

  const today = getToday();

  const safeEvents = Array.isArray(events) ? events : EMPTY_EVENTS;

  const safeLists = Array.isArray(lists) ? lists : EMPTY_LISTS;

  const dataUnavailable = !Array.isArray(events) || !Array.isArray(lists);

  const effectiveError =
    error ||
    (dataUnavailable ? 'Dane wydarzeń lub list obecności są niedostępne.' : '');

  const attendanceCounts = useMemo(() => {
    const counts = new Map<string, number>();

    safeLists.forEach((list) => {
      if (!list || !list.eventId) {
        return;
      }

      counts.set(list.eventId, (counts.get(list.eventId) || 0) + 1);
    });

    return counts;
  }, [safeLists]);

  const availableEvents = useMemo(() => {
    const uniqueEvents = new Map<string, AttendanceEvent>();

    safeEvents.forEach((event) => {
      if (
        !event ||
        typeof event.id !== 'string' ||
        !event.id ||
        typeof event.title !== 'string' ||
        typeof event.date !== 'string'
      ) {
        return;
      }

      if (
        'publicationStatus' in event &&
        event.publicationStatus !== undefined &&
        event.publicationStatus !== 'published'
      ) {
        return;
      }

      uniqueEvents.set(event.id, event);
    });

    return Array.from(uniqueEvents.values());
  }, [safeEvents]);

  const filteredEvents = useMemo(() => {
    const result = availableEvents.filter((event) => {
      const attendanceCount = attendanceCounts.get(event.id) || 0;

      const endDate = event.endDate || event.date;

      const status = getAttendanceEventStatus(event, today);

      const searchable = [
        event.title,
        event.location || '',
        event.description || '',
        event.type ? EVENT_TYPES[event.type]?.label || '' : '',
        event.date,
        endDate,
        formatDateRange(event),
      ].join(' ');

      if (!matchesSearch(searchable, filters.search)) {
        return false;
      }

      if (filters.type !== 'all' && event.type !== filters.type) {
        return false;
      }

      if (filters.status !== 'all' && status !== filters.status) {
        return false;
      }

      if (filters.dateFrom && endDate < filters.dateFrom) {
        return false;
      }

      if (filters.dateTo && event.date > filters.dateTo) {
        return false;
      }

      if (filters.attendance === 'withLists' && attendanceCount === 0) {
        return false;
      }

      if (filters.attendance === 'withoutLists' && attendanceCount > 0) {
        return false;
      }

      return true;
    });

    return result.sort((a, b) => {
      if (filters.sort === 'name') {
        return (
          a.title.localeCompare(b.title, 'pl') ||
          b.date.localeCompare(a.date) ||
          a.id.localeCompare(b.id)
        );
      }

      if (filters.sort === 'oldest') {
        return (
          a.date.localeCompare(b.date) ||
          a.title.localeCompare(b.title, 'pl') ||
          a.id.localeCompare(b.id)
        );
      }

      return (
        b.date.localeCompare(a.date) ||
        a.title.localeCompare(b.title, 'pl') ||
        a.id.localeCompare(b.id)
      );
    });
  }, [availableEvents, attendanceCounts, filters, today]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize));

  const currentPage = Math.max(1, Math.min(page, totalPages));

  const firstIndex = (currentPage - 1) * pageSize;

  const visibleEvents = filteredEvents.slice(firstIndex, firstIndex + pageSize);

  const invalidDateRange = Boolean(
    filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo
  );

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.type !== 'all' ||
    filters.status !== 'all' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.attendance !== 'all' ||
    filters.sort !== 'newest';

  const withListsCount = availableEvents.filter(
    (event) => (attendanceCounts.get(event.id) || 0) > 0
  ).length;

  const withoutListsCount = availableEvents.length - withListsCount;

  const controlsDisabled = loading || busy;

  const canDisplayResults = !loading && !effectiveError && !invalidDateRange;

  const updateFilters = (values: Partial<EventPickerFilters>) => {
    setFilters((previous) => ({
      ...previous,
      ...values,
    }));

    setPage(1);
  };

  const clearFilters = () => {
    setFilters({
      ...DEFAULT_FILTERS,
    });

    setPage(1);
  };

  const handleSelect = (event: AttendanceEvent) => {
    if (
      busy ||
      loading ||
      effectiveError ||
      invalidDateRange ||
      typeof onSelect !== 'function'
    ) {
      return;
    }

    if (!availableEvents.some((item) => item.id === event.id)) {
      return;
    }

    onSelect(event);
  };

  return (
    <div className="attendance-event-picker" aria-busy={loading || busy}>
      <section className="panel attendance-event-picker-header">
        <div className="attendance-event-picker-heading">
          <div className="attendance-event-picker-heading-icon">
            <CalendarPlus size={27} />
          </div>

          <div className="attendance-event-picker-heading-content">
            <h2>Wybierz wydarzenie</h2>

            <p>Wybierz wydarzenie, z którym chcesz powiązać listę obecności.</p>
          </div>

          {onRefresh && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onRefresh}
              disabled={controlsDisabled}
            >
              <RefreshCw
                size={16}
                className={loading ? 'attendance-spinner' : undefined}
              />
              Odśwież
            </button>
          )}
        </div>

        <div className="attendance-event-picker-information">
          <Info size={20} />

          <div>
            <strong>Listy obecności powiązane z wydarzeniami</strong>

            <p>
              Podczas tworzenia nowej listy z wydarzenia jego nazwa, data, opis
              oraz zapisani uczestnicy zostaną wykorzystani do przygotowania
              formularza.
            </p>

            <p>
              Do jednego wydarzenia można utworzyć kilka niezależnych list
              obecności. Deklaracje udziału nie wpływają na oznaczenie
              rzeczywistej obecności członków.
            </p>
          </div>
        </div>
      </section>

      {!loading && !effectiveError && (
        <div className="attendance-event-picker-statistics">
          <div className="attendance-event-picker-stat">
            <div className="attendance-event-picker-stat-icon is-all">
              <CalendarDays size={23} />
            </div>

            <div className="attendance-event-picker-stat-content">
              <span>Dostępne wydarzenia</span>

              <strong>{availableEvents.length}</strong>
            </div>
          </div>

          <div className="attendance-event-picker-stat">
            <div className="attendance-event-picker-stat-icon is-linked">
              <ClipboardList size={23} />
            </div>

            <div className="attendance-event-picker-stat-content">
              <span>Z listami obecności</span>

              <strong>{withListsCount}</strong>
            </div>
          </div>

          <div className="attendance-event-picker-stat">
            <div className="attendance-event-picker-stat-icon is-unlinked">
              <CalendarPlus size={23} />
            </div>

            <div className="attendance-event-picker-stat-content">
              <span>Bez list obecności</span>

              <strong>{withoutListsCount}</strong>
            </div>
          </div>
        </div>
      )}

      <section className="panel attendance-event-picker-filters">
        <div className="attendance-event-picker-filters-header">
          <div>
            <h3>Wyszukiwanie i filtrowanie</h3>

            <p>Zawęź listę, aby szybciej znaleźć wydarzenie.</p>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={clearFilters}
            disabled={!hasActiveFilters || controlsDisabled}
          >
            <FilterX size={15} />
            Wyczyść filtry
          </button>
        </div>

        <div className="attendance-event-picker-filter-grid">
          <div className="form-group attendance-event-picker-search-group">
            <label className="form-label" htmlFor="attendance-event-search">
              Szukaj wydarzenia
            </label>

            <div className="attendance-event-picker-search">
              <Search size={17} />

              <input
                id="attendance-event-search"
                type="search"
                className="form-input"
                value={filters.search}
                placeholder="Nazwa, miejsce, opis..."
                disabled={controlsDisabled}
                onChange={(event) =>
                  updateFilters({
                    search: event.target.value,
                  })
                }
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="attendance-event-type">
              Rodzaj wydarzenia
            </label>

            <select
              id="attendance-event-type"
              className="form-select"
              value={filters.type}
              disabled={controlsDisabled}
              onChange={(event) =>
                updateFilters({
                  type: event.target.value as EventTypeFilter,
                })
              }
            >
              <option value="all">Wszystkie rodzaje</option>

              {EVENT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="attendance-event-status">
              Status wydarzenia
            </label>

            <select
              id="attendance-event-status"
              className="form-select"
              value={filters.status}
              disabled={controlsDisabled}
              onChange={(event) =>
                updateFilters({
                  status: event.target.value as EventStatusFilter,
                })
              }
            >
              <option value="all">Wszystkie statusy</option>

              <option value="upcoming">Nadchodzące</option>

              <option value="ongoing">W trakcie terminu</option>

              <option value="completed">Zakończone</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="attendance-event-date-from">
              Data od
            </label>

            <input
              id="attendance-event-date-from"
              type="date"
              className="form-input"
              value={filters.dateFrom}
              max={filters.dateTo || undefined}
              disabled={controlsDisabled}
              onChange={(event) =>
                updateFilters({
                  dateFrom: event.target.value,
                })
              }
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="attendance-event-date-to">
              Data do
            </label>

            <input
              id="attendance-event-date-to"
              type="date"
              className="form-input"
              value={filters.dateTo}
              min={filters.dateFrom || undefined}
              disabled={controlsDisabled}
              onChange={(event) =>
                updateFilters({
                  dateTo: event.target.value,
                })
              }
            />
          </div>

          <div className="form-group">
            <label
              className="form-label"
              htmlFor="attendance-event-attendance-filter"
            >
              Listy obecności
            </label>

            <select
              id="attendance-event-attendance-filter"
              className="form-select"
              value={filters.attendance}
              disabled={controlsDisabled}
              onChange={(event) =>
                updateFilters({
                  attendance: event.target.value as EventAttendanceFilter,
                })
              }
            >
              <option value="all">Wszystkie wydarzenia</option>

              <option value="withLists">Z listami obecności</option>

              <option value="withoutLists">Bez list obecności</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="attendance-event-sort">
              Sortowanie
            </label>

            <select
              id="attendance-event-sort"
              className="form-select"
              value={filters.sort}
              disabled={controlsDisabled}
              onChange={(event) =>
                updateFilters({
                  sort: event.target.value as EventSort,
                })
              }
            >
              <option value="newest">Od najnowszej daty</option>

              <option value="oldest">Od najstarszej daty</option>

              <option value="name">Alfabetycznie</option>
            </select>
          </div>
        </div>

        {invalidDateRange && (
          <div className="attendance-event-picker-error" role="alert">
            <AlertCircle size={18} />
            Data początkowa nie może być późniejsza niż data końcowa.
          </div>
        )}
      </section>

      <section className="panel attendance-event-picker-results">
        <div className="attendance-event-picker-results-header">
          <div>
            <h3>Dostępne wydarzenia</h3>

            {canDisplayResults && (
              <p>
                Znaleziono {filteredEvents.length} z {availableEvents.length}{' '}
                wydarzeń
              </p>
            )}
          </div>

          {canDisplayResults && (
            <div className="attendance-event-picker-page-size">
              <label htmlFor="attendance-event-page-size">Pokaż:</label>

              <select
                id="attendance-event-page-size"
                className="form-select"
                value={pageSize}
                disabled={busy}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));

                  setPage(1);
                }}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {loading && (
          <div className="attendance-event-picker-empty" role="status">
            <Loader2 size={34} className="attendance-spinner" />

            <strong>Ładowanie wydarzeń...</strong>

            <p>Trwa pobieranie dostępnych wydarzeń i list obecności.</p>
          </div>
        )}

        {!loading && effectiveError && (
          <div className="attendance-event-picker-empty is-error" role="alert">
            <AlertCircle size={34} />

            <strong>Nie udało się pobrać wydarzeń</strong>

            <p>{effectiveError}</p>

            {onRefresh && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onRefresh}
                disabled={busy}
              >
                <RefreshCw size={16} />
                Spróbuj ponownie
              </button>
            )}
          </div>
        )}

        {!loading && !effectiveError && invalidDateRange && (
          <div className="attendance-event-picker-empty">
            <AlertCircle size={34} />

            <strong>Nieprawidłowy zakres dat</strong>

            <p>Popraw zakres dat w ustawieniach filtrowania.</p>
          </div>
        )}

        {canDisplayResults && availableEvents.length === 0 && (
          <div className="attendance-event-picker-empty">
            <CalendarDays size={36} />

            <strong>Brak dostępnych wydarzeń</strong>

            <p>
              Nie znaleziono opublikowanych wydarzeń, do których można przypisać
              listę obecności.
            </p>
          </div>
        )}

        {canDisplayResults &&
          availableEvents.length > 0 &&
          filteredEvents.length === 0 && (
            <div className="attendance-event-picker-empty">
              <Search size={35} />

              <strong>Nie znaleziono wydarzeń</strong>

              <p>
                Żadne wydarzenie nie spełnia wybranych kryteriów wyszukiwania.
              </p>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={clearFilters}
                disabled={busy}
              >
                <FilterX size={16} />
                Wyczyść filtry
              </button>
            </div>
          )}

        {canDisplayResults && visibleEvents.length > 0 && (
          <div className="attendance-event-picker-list">
            {visibleEvents.map((event) => {
              const type = event.type ? EVENT_TYPES[event.type] : undefined;

              const status = getAttendanceEventStatus(event, today);

              const statusColor = EVENT_STATUS_COLORS[status];

              const attendanceCount = attendanceCounts.get(event.id) || 0;

              const participantCount = getParticipantCount(event);

              const typeColor = type?.color || '#94a3b8';

              return (
                <article
                  key={event.id}
                  className="attendance-event-picker-item"
                >
                  <div className="attendance-event-picker-date">
                    <span>{event.date.slice(0, 4)}</span>

                    <strong>{event.date.slice(8, 10)}</strong>

                    <span>{event.date.slice(5, 7)}</span>
                  </div>

                  <div className="attendance-event-picker-item-content">
                    <div className="attendance-event-picker-item-tags">
                      <span
                        className="attendance-event-picker-type"
                        style={{
                          color: typeColor,
                          borderColor: `${typeColor}40`,
                          backgroundColor: `${typeColor}12`,
                        }}
                      >
                        {type?.label || 'Wydarzenie'}
                      </span>

                      <span
                        className="attendance-event-picker-status"
                        style={{
                          color: statusColor,
                        }}
                      >
                        <span
                          className="attendance-event-picker-status-dot"
                          style={{
                            backgroundColor: statusColor,
                          }}
                        />

                        {status === 'ongoing'
                          ? 'W trakcie terminu'
                          : EVENT_STATUS_LABELS[status]}
                      </span>
                    </div>

                    <h4>{event.title}</h4>

                    <div className="attendance-event-picker-item-meta">
                      <span>
                        <CalendarDays size={15} />

                        {formatDateRange(event)}
                      </span>

                      {event.location && (
                        <span>
                          <MapPin size={15} />

                          {event.location}
                        </span>
                      )}

                      <span>
                        <Users size={15} />

                        {getParticipantLabel(participantCount)}
                      </span>
                    </div>

                    {event.description && (
                      <p className="attendance-event-picker-description">
                        {event.description}
                      </p>
                    )}

                    <div className="attendance-event-picker-item-bottom">
                      <span
                        className={[
                          'attendance-event-picker-list-count',
                          attendanceCount > 0 ? 'has-lists' : 'has-no-lists',
                        ].join(' ')}
                      >
                        <ClipboardList size={15} />

                        {attendanceCount > 0
                          ? getAttendanceListLabel(attendanceCount)
                          : 'Brak list obecności'}
                      </span>
                    </div>
                  </div>

                  <div className="attendance-event-picker-item-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy || typeof onSelect !== 'function'}
                      aria-label={`Wybierz wydarzenie: ${event.title}`}
                      onClick={() => handleSelect(event)}
                    >
                      <CalendarPlus size={17} />
                      Wybierz
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {canDisplayResults && filteredEvents.length > 0 && (
          <footer className="attendance-event-picker-pagination">
            <span className="attendance-event-picker-pagination-info">
              Wyświetlono {firstIndex + 1}–
              {Math.min(firstIndex + pageSize, filteredEvents.length)} z{' '}
              {filteredEvents.length} wydarzeń
            </span>

            <div className="attendance-event-picker-pagination-controls">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Poprzednia strona"
                disabled={currentPage <= 1 || busy}
                onClick={() => setPage(Math.max(1, currentPage - 1))}
              >
                <ChevronLeft size={17} />
              </button>

              <span>
                Strona <strong>{currentPage}</strong> z {totalPages}
              </span>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="Następna strona"
                disabled={currentPage >= totalPages || busy}
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </footer>
        )}
      </section>

      <div className="attendance-event-picker-footer">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || typeof onBack !== 'function'}
          onClick={onBack}
        >
          <ArrowLeft size={17} />
          Wróć
        </button>

        <span>
          Wybierz wydarzenie, aby kontynuować przygotowywanie listy obecności.
        </span>
      </div>
    </div>
  );
}

export default AttendanceEventPicker;

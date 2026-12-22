import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  CalendarDays,
  CalendarCheck,
  User,
  UserCheck,
  UserX,
  Clock,
  Search,
  FilterX,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  AlertCircle,
  Loader2,
  Link2,
  Unlink,
  Lock,
  ListFilter,
  ArrowDownUp,
  Info,
  FileText,
} from 'lucide-react';
import type { useAttendance } from '../../hooks/useAttendance';
import {
  type AttendanceList as AttendanceRecord,
  type AttendanceFilters,
  DEFAULT_ATTENDANCE_FILTERS,
  formatAttendanceDate,
  filterAttendanceLists,
} from '../../types/attendance';
import './AttendanceList.css';

interface AttendanceListProps {
  h: ReturnType<typeof useAttendance>;
  selectionMode?: boolean;
  editOnly?: boolean;
  onBack?: () => void;
  onCreate?: () => void;
  onSelect?: (list: AttendanceRecord) => void;
  onEdit?: (list: AttendanceRecord) => void;
  onRefresh?: () => void;
}

type SortMode =
  | 'newest'
  | 'oldest'
  | 'name'
  | 'attendanceHigh'
  | 'attendanceLow'
  | 'members';

const PAGE_SIZES = [10, 20, 50];

function formatPercentage(value: number): string {
  return `${value.toLocaleString('pl-PL', {
    maximumFractionDigits: 1,
  })}%`;
}

export function AttendanceList({
  h,
  selectionMode,
  editOnly,
  onBack,
  onCreate,
  onSelect,
  onEdit,
  onRefresh,
}: AttendanceListProps) {
  const selecting = editOnly ?? selectionMode ?? h.isSelectingEditList;

  const [filters, setFilters] = useState<AttendanceFilters>({
    ...DEFAULT_ATTENDANCE_FILTERS,
  });

  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const [page, setPage] = useState(1);

  const [pageSize, setPageSize] = useState(10);

  const [advancedFilters, setAdvancedFilters] = useState(false);
  const [showLegend, setShowLegend] = useState(false);

  const canEditList = (list: AttendanceRecord): boolean => h.canEditList(list);

  const availableLists = selecting ? h.editableLists : h.lists;

  const authorOptions = useMemo(() => {
    const authors = new Map<string, string>();

    availableLists.forEach((list) => {
      if (!authors.has(list.createdBy)) {
        authors.set(list.createdBy, list.createdByName);
      }
    });

    return Array.from(authors.entries())
      .map(([value, label]) => ({
        value,
        label,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pl'));
  }, [availableLists]);

  const eventOptions = useMemo(() => {
    const events = new Map<string, string>();

    availableLists.forEach((list) => {
      if (list.eventId && !events.has(list.eventId)) {
        events.set(list.eventId, list.eventName || 'Powiązane wydarzenie');
      }
    });

    return Array.from(events.entries())
      .map(([value, label]) => ({
        value,
        label,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pl'));
  }, [availableLists]);

  const invalidDateRange =
    Boolean(filters.dateFrom) &&
    Boolean(filters.dateTo) &&
    filters.dateFrom > filters.dateTo;

  const filteredLists = useMemo(() => {
    if (invalidDateRange) {
      return [];
    }

    const result = [...filterAttendanceLists(availableLists, filters)];

    return result.sort((a, b) => {
      switch (sortMode) {
        case 'oldest':
          return (
            a.date.localeCompare(b.date) ||
            (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0)
          );

        case 'name':
          return a.name.localeCompare(b.name, 'pl');

        case 'attendanceHigh':
          return (
            b.statistics.percentage - a.statistics.percentage ||
            b.date.localeCompare(a.date)
          );

        case 'attendanceLow':
          return (
            a.statistics.percentage - b.statistics.percentage ||
            b.date.localeCompare(a.date)
          );

        case 'members':
          return (
            b.statistics.total - a.statistics.total ||
            b.date.localeCompare(a.date)
          );

        case 'newest':
        default:
          return (
            b.date.localeCompare(a.date) ||
            (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
          );
      }
    });
  }, [availableLists, filters, sortMode, invalidDateRange]);

  const statistics = useMemo(() => {
    const total = availableLists.length;

    const linked = availableLists.filter((list) =>
      Boolean(list.eventId)
    ).length;

    const editable = availableLists.filter((list) =>
      h.canEditList(list)
    ).length;

    const entries = availableLists.reduce(
      (sum, list) => sum + list.statistics.total,
      0
    );

    const present = availableLists.reduce(
      (sum, list) => sum + list.statistics.present,
      0
    );

    return {
      total,
      linked,
      manual: total - linked,
      editable,
      entries,
      present,
      percentage: entries > 0 ? Math.round((present / entries) * 1000) / 10 : 0,
    };
  }, [availableLists, h.canEditList]);

  const activeFilters = [
    Boolean(filters.search.trim()),
    Boolean(filters.dateFrom),
    Boolean(filters.dateTo),
    filters.authorId !== 'all',
    filters.eventId !== 'all',
  ].filter(Boolean).length;

  const totalPages = Math.max(1, Math.ceil(filteredLists.length / pageSize));

  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * pageSize;

  const visibleLists = filteredLists.slice(startIndex, startIndex + pageSize);

  const firstResult = filteredLists.length > 0 ? startIndex + 1 : 0;

  const lastResult = Math.min(startIndex + pageSize, filteredLists.length);

  const pageNumbers = useMemo(() => {
    const first = Math.max(1, Math.min(currentPage - 2, totalPages - 4));

    const last = Math.min(totalPages, first + 4);

    return Array.from(
      { length: last - first + 1 },
      (_, index) => first + index
    );
  }, [currentPage, totalPages]);

  const updateFilters = (values: Partial<AttendanceFilters>) => {
    setFilters((previous) => ({
      ...previous,
      ...values,
    }));

    setPage(1);
  };

  const clearFilters = () => {
    setFilters({
      ...DEFAULT_ATTENDANCE_FILTERS,
    });

    setSortMode('newest');
    setPage(1);
  };

  const handleSelect = (list: AttendanceRecord) => {
    if (h.busy || !h.canView) {
      return;
    }

    if (selecting) {
      if (!canEditList(list) || !h.membersReady || !h.authorReady) {
        return;
      }

      if (onEdit) {
        onEdit(list);
      } else {
        if (onSelect) onSelect(list);
        else h.startEdit(list.id);
      }

      return;
    }

    if (onSelect) onSelect(list);
    else h.showDetails(list.id);
  };

  const handleEdit = (list: AttendanceRecord) => {
    if (h.busy || !h.membersReady || !h.authorReady || !canEditList(list)) {
      return;
    }

    if (onEdit) onEdit(list);
    else h.startEdit(list.id);
  };

  const changePage = (value: number) => {
    setPage(Math.max(1, Math.min(totalPages, value)));
  };

  const statisticCards = [
    {
      label: selecting ? 'Listy do edycji' : 'Wszystkie listy',
      value: statistics.total,
      icon: ClipboardList,
      className: 'total',
    },
    {
      label: 'Listy z wydarzeń',
      value: statistics.linked,
      icon: CalendarCheck,
      className: 'linked',
    },
    {
      label: 'Samodzielne',
      value: statistics.manual,
      icon: FileText,
      className: 'manual',
    },
    {
      label: 'Łączna frekwencja',
      value:
        statistics.entries > 0 ? formatPercentage(statistics.percentage) : '—',
      icon: UserCheck,
      className: 'percentage',
    },
  ];

  if (!h.canView) {
    return (
      <section className="panel attendance-list-access">
        <Lock size={38} />

        <h3>Brak dostępu</h3>

        <p>Nie posiadasz uprawnień do przeglądania list obecności.</p>

        {onBack && (
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} />
            Wróć
          </button>
        )}
      </section>
    );
  }

  return (
    <div className="attendance-list-page" aria-busy={h.listsLoading || h.busy}>
      {selecting && (
        <div className="attendance-list-selection-information">
          <Info size={18} />
          <div>
            <strong>Wybierz listę do edycji</strong>
            <p>Zmiany zostaną zapisane po zatwierdzeniu kreatora.</p>
          </div>
        </div>
      )}

      {!h.listsLoading && !h.listsError && (
        <div className="attendance-list-statistics">
          {statisticCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.className}
                className={[
                  'panel attendance-list-stat-card',
                  item.className,
                ].join(' ')}
              >
                <div className="attendance-list-stat-icon">
                  <Icon size={20} />
                </div>

                <div className="attendance-list-stat-content">
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <section className="panel attendance-list-panel">
        <div className="attendance-list-panel-header">
          <div className="attendance-list-panel-title">
            <ClipboardList size={21} />

            <div>
              <h3>
                {selecting
                  ? 'Dostępne listy do edycji'
                  : 'Rejestr list obecności'}
              </h3>
            </div>
          </div>

          <div className="attendance-list-heading-actions">
            {onBack && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={h.busy}
                onClick={onBack}
                title="Wróć"
              >
                <ArrowLeft size={16} /> Wróć
              </button>
            )}
            {!selecting && h.canCreate && onCreate && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={h.busy}
                onClick={onCreate}
              >
                <Plus size={16} /> Utwórz listę
              </button>
            )}
            {onRefresh && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={h.listsLoading || h.busy}
                onClick={onRefresh}
                title="Odśwież"
                aria-label="Odśwież"
              >
                <RefreshCw
                  size={16}
                  className={
                    h.listsLoading ? 'attendance-list-spinning' : undefined
                  }
                />
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              title="Legenda oznaczeń"
              aria-label="Legenda oznaczeń"
              aria-expanded={showLegend}
              aria-controls="attendance-list-legend"
              onClick={() => setShowLegend((value) => !value)}
            >
              <Info size={17} />
            </button>
          </div>
        </div>

        {showLegend && (
          <section
            id="attendance-list-legend"
            className="attendance-list-legend"
          >
            <div className="attendance-list-legend-heading">
              <Info size={18} />
              <strong>Legenda oznaczeń</strong>
            </div>

            <div className="attendance-list-legend-items">
              <div className="present">
                <UserCheck size={17} />
                <span>Obecni</span>
              </div>

              <div className="absent">
                <UserX size={17} />
                <span>Nieobecni</span>
              </div>

              <div className="excused">
                <Clock size={17} />
                <span>Nieobecności usprawiedliwione</span>
              </div>

              <div className="linked">
                <CalendarCheck size={17} />
                <span>Lista z wydarzenia</span>
              </div>

              <div className="manual">
                <ClipboardList size={17} />
                <span>Lista bez wydarzenia</span>
              </div>

              {h.canEdit && (
                <div className="editable">
                  <Pencil size={17} />
                  <span>Możliwość edycji</span>
                </div>
              )}
            </div>
          </section>
        )}

        <div className="attendance-list-toolbar">
          <div className="attendance-list-search">
            <label className="form-label" htmlFor="attendance-list-search">
              Wyszukaj listę
            </label>

            <div className="attendance-list-input-icon">
              <Search size={17} />

              <input
                id="attendance-list-search"
                type="search"
                className="form-input"
                placeholder="Nazwa, autor, wydarzenie..."
                value={filters.search}
                disabled={h.busy}
                autoComplete="off"
                onChange={(event) =>
                  updateFilters({
                    search: event.target.value,
                  })
                }
              />
            </div>
          </div>

          <div className="attendance-list-filter-field">
            <label className="form-label" htmlFor="attendance-list-event">
              Powiązanie z wydarzeniem
            </label>

            <select
              id="attendance-list-event"
              className="form-select"
              value={filters.eventId}
              disabled={h.busy}
              onChange={(event) =>
                updateFilters({
                  eventId: event.target.value,
                })
              }
            >
              <option value="all">Wszystkie listy</option>

              <option value="linked">Powiązane z wydarzeniem</option>

              <option value="unlinked">Bez wydarzenia</option>

              {eventOptions.length > 0 && (
                <optgroup label="Wydarzenia">
                  {eventOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="attendance-list-filter-field">
            <label className="form-label" htmlFor="attendance-list-sort">
              <ArrowDownUp size={13} />
              Sortowanie
            </label>

            <select
              id="attendance-list-sort"
              className="form-select"
              value={sortMode}
              disabled={h.busy}
              onChange={(event) => {
                setSortMode(event.target.value as SortMode);

                setPage(1);
              }}
            >
              <option value="newest">Od najnowszych</option>

              <option value="oldest">Od najstarszych</option>

              <option value="name">Nazwa A–Z</option>

              <option value="attendanceHigh">Najwyższa frekwencja</option>

              <option value="attendanceLow">Najniższa frekwencja</option>

              <option value="members">Najwięcej uczestników</option>
            </select>
          </div>

          <button
            type="button"
            className={[
              'btn btn-secondary',
              'attendance-list-filter-button',
              advancedFilters ? 'is-active' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            disabled={h.busy}
            aria-expanded={advancedFilters}
            aria-controls="attendance-list-advanced"
            onClick={() => setAdvancedFilters((previous) => !previous)}
          >
            <ListFilter size={17} />
            Filtry
            {activeFilters > 0 && (
              <span className="attendance-list-filter-count">
                {activeFilters}
              </span>
            )}
          </button>
        </div>

        {advancedFilters && (
          <div
            id="attendance-list-advanced"
            className="attendance-list-advanced"
          >
            <div className="attendance-list-filter-field">
              <label className="form-label" htmlFor="attendance-list-date-from">
                <CalendarDays size={14} />
                Data od
              </label>

              <input
                id="attendance-list-date-from"
                type="date"
                className="form-input"
                value={filters.dateFrom}
                max={filters.dateTo || undefined}
                disabled={h.busy}
                onChange={(event) =>
                  updateFilters({
                    dateFrom: event.target.value,
                  })
                }
              />
            </div>

            <div className="attendance-list-filter-field">
              <label className="form-label" htmlFor="attendance-list-date-to">
                <CalendarDays size={14} />
                Data do
              </label>

              <input
                id="attendance-list-date-to"
                type="date"
                className="form-input"
                value={filters.dateTo}
                min={filters.dateFrom || undefined}
                disabled={h.busy}
                onChange={(event) =>
                  updateFilters({
                    dateTo: event.target.value,
                  })
                }
              />
            </div>

            <div className="attendance-list-filter-field">
              <label className="form-label" htmlFor="attendance-list-author">
                <User size={14} />
                Autor listy
              </label>

              <select
                id="attendance-list-author"
                className="form-select"
                value={filters.authorId}
                disabled={h.busy}
                onChange={(event) =>
                  updateFilters({
                    authorId: event.target.value,
                  })
                }
              >
                <option value="all">Wszyscy autorzy</option>

                {authorOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-secondary attendance-list-clear-button"
              disabled={
                h.busy || (activeFilters === 0 && sortMode === 'newest')
              }
              onClick={clearFilters}
            >
              <FilterX size={16} />
              Wyczyść filtry
            </button>
          </div>
        )}

        {invalidDateRange && (
          <div className="attendance-list-warning" role="alert">
            <AlertCircle size={18} />

            <span>
              Data końcowa nie może być wcześniejsza od daty początkowej.
            </span>
          </div>
        )}

        {!h.listsLoading && !h.listsError && (
          <div className="attendance-list-results-bar">
            <div className="attendance-list-results-count">
              Znaleziono: <strong>{filteredLists.length}</strong>
              {' z '}
              {availableLists.length}
              {' list'}
            </div>

            {activeFilters > 0 && (
              <button
                type="button"
                className="attendance-list-reset-link"
                disabled={h.busy}
                onClick={clearFilters}
              >
                <FilterX size={14} />
                Usuń filtry
              </button>
            )}
          </div>
        )}

        {h.listsLoading ? (
          <div className="attendance-list-state">
            <Loader2 size={38} className="attendance-list-spinning" />

            <h3>Wczytywanie list obecności</h3>

            <p>Trwa pobieranie zapisanych list obecności.</p>
          </div>
        ) : h.listsError ? (
          <div className="attendance-list-state error">
            <AlertCircle size={40} />

            <h3>Nie udało się pobrać list</h3>

            <p>{h.listsError}</p>

            {onRefresh && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.busy}
                onClick={onRefresh}
              >
                <RefreshCw size={16} />
                Spróbuj ponownie
              </button>
            )}
          </div>
        ) : visibleLists.length === 0 ? (
          <div className="attendance-list-state">
            {selecting && availableLists.length === 0 ? (
              <Lock size={40} />
            ) : (
              <ClipboardList size={40} />
            )}

            <h3>
              {invalidDateRange
                ? 'Nieprawidłowy zakres dat'
                : availableLists.length === 0
                ? selecting
                  ? 'Brak list do edycji'
                  : 'Brak list obecności'
                : 'Nie znaleziono list'}
            </h3>

            <p>
              {invalidDateRange
                ? 'Popraw zakres dat w ustawieniach filtrowania.'
                : availableLists.length === 0
                ? selecting
                  ? 'Nie ma zapisanych list, które możesz obecnie edytować.'
                  : 'Nie utworzono jeszcze żadnej listy obecności.'
                : 'Żadna lista nie spełnia aktualnych kryteriów wyszukiwania.'}
            </p>

            {activeFilters > 0 ? (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.busy}
                onClick={clearFilters}
              >
                <FilterX size={16} />
                Wyczyść filtry
              </button>
            ) : !selecting && h.canCreate && onCreate ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={h.busy}
                onClick={onCreate}
              >
                <Plus size={17} />
                Utwórz pierwszą listę
              </button>
            ) : null}
          </div>
        ) : (
          <div className="table-wrapper attendance-list-table-wrapper">
            <table className="data-table attendance-list-table">
              <thead>
                <tr>
                  <th>Nazwa listy</th>
                  <th>Obecność</th>
                  <th>Frekwencja</th>
                  <th>{selecting ? 'Wybór' : 'Akcje'}</th>
                </tr>
              </thead>

              <tbody>
                {visibleLists.map((list) => {
                  const editable = canEditList(list);

                  const stats = list.statistics;

                  const percentage = Math.max(
                    0,
                    Math.min(100, stats.percentage)
                  );

                  return (
                    <tr key={list.id} className="attendance-list-row">
                      <td>
                        <div className="attendance-list-name-cell">
                          <div
                            className={[
                              'attendance-list-record-icon',
                              list.eventId ? 'linked' : 'manual',
                            ].join(' ')}
                          >
                            {list.eventId ? (
                              <CalendarCheck size={20} />
                            ) : (
                              <ClipboardList size={20} />
                            )}
                          </div>

                          <div className="attendance-list-name-content">
                            <strong>{list.name}</strong>
                            <span className="attendance-list-date-cell">
                              <CalendarDays size={13} />{' '}
                              {formatAttendanceDate(list.date)}
                            </span>

                            {list.eventId ? (
                              <span className="attendance-list-event-name">
                                <Link2 size={12} />

                                {list.eventName || 'Powiązane wydarzenie'}
                              </span>
                            ) : (
                              <span className="attendance-list-manual-label">
                                <Unlink size={12} />
                                Bez wydarzenia
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="attendance-list-status-counts">
                          <span className="present" title="Obecni">
                            <UserCheck size={14} />

                            {stats.present}
                          </span>

                          <span className="absent" title="Nieobecni">
                            <UserX size={14} />

                            {stats.absent}
                          </span>

                          <span className="excused" title="Usprawiedliwieni">
                            <Clock size={14} />

                            {stats.excused}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div
                          className="attendance-list-rate-cell"
                          style={{
                            color:
                              percentage >= 75
                                ? '#4ade80'
                                : percentage >= 50
                                ? '#eab308'
                                : '#f87171',
                          }}
                        >
                          <strong style={{ color: 'inherit' }}>
                            {formatPercentage(percentage)}
                          </strong>

                          <div
                            className="attendance-list-rate-track"
                            role="progressbar"
                            aria-label={`Frekwencja: ${list.name}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={percentage}
                          >
                            <div
                              className="attendance-list-rate-fill"
                              style={{
                                width: `${percentage}%`,
                                background:
                                  percentage >= 75
                                    ? '#22c55e'
                                    : percentage >= 50
                                    ? '#eab308'
                                    : '#ef4444',
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      <td>
                        {selecting ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm attendance-list-select-button"
                            disabled={
                              h.busy ||
                              !editable ||
                              !h.membersReady ||
                              !h.authorReady
                            }
                            onClick={() => handleSelect(list)}
                          >
                            Wybierz
                            <ArrowRight size={15} />
                          </button>
                        ) : (
                          <div className="attendance-list-row-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm attendance-list-action-button"
                              title="Zobacz szczegóły"
                              aria-label={`Zobacz szczegóły: ${list.name}`}
                              disabled={h.busy}
                              onClick={() => handleSelect(list)}
                            >
                              <Eye size={16} />
                            </button>

                            {editable && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm attendance-list-action-button edit"
                                title="Edytuj listę"
                                aria-label={`Edytuj: ${list.name}`}
                                disabled={
                                  h.busy || !h.membersReady || !h.authorReady
                                }
                                onClick={() => handleEdit(list)}
                              >
                                <Pencil size={15} />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!h.listsLoading && !h.listsError && filteredLists.length > 0 && (
          <div className="attendance-list-pagination">
            <div className="attendance-list-pagination-information">
              Wyświetlono{' '}
              <strong>
                {firstResult}–{lastResult}
              </strong>
              {' z '}
              {filteredLists.length}
            </div>

            <div className="attendance-list-page-size">
              <label htmlFor="attendance-list-page-size">Na stronie:</label>

              <select
                id="attendance-list-page-size"
                className="form-select"
                value={pageSize}
                disabled={h.busy}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));

                  setPage(1);
                }}
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>

            <div className="attendance-list-pagination-buttons">
              <button
                type="button"
                className="attendance-list-page-button"
                title="Pierwsza strona"
                aria-label="Pierwsza strona"
                disabled={currentPage === 1 || h.busy}
                onClick={() => changePage(1)}
              >
                <ChevronsLeft size={17} />
              </button>

              <button
                type="button"
                className="attendance-list-page-button"
                title="Poprzednia strona"
                aria-label="Poprzednia strona"
                disabled={currentPage === 1 || h.busy}
                onClick={() => changePage(currentPage - 1)}
              >
                <ChevronLeft size={17} />
              </button>

              {pageNumbers.map((number) => (
                <button
                  key={number}
                  type="button"
                  className={[
                    'attendance-list-page-button',
                    currentPage === number ? 'is-active' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-label={`Strona ${number}`}
                  aria-current={currentPage === number ? 'page' : undefined}
                  disabled={h.busy}
                  onClick={() => changePage(number)}
                >
                  {number}
                </button>
              ))}

              <button
                type="button"
                className="attendance-list-page-button"
                title="Następna strona"
                aria-label="Następna strona"
                disabled={currentPage === totalPages || h.busy}
                onClick={() => changePage(currentPage + 1)}
              >
                <ChevronRight size={17} />
              </button>

              <button
                type="button"
                className="attendance-list-page-button"
                title="Ostatnia strona"
                aria-label="Ostatnia strona"
                disabled={currentPage === totalPages || h.busy}
                onClick={() => changePage(totalPages)}
              >
                <ChevronsRight size={17} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default AttendanceList;

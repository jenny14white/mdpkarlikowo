import { useEffect, useMemo, useState } from 'react';

import {
  History,
  Search,
  SlidersHorizontal,
  RotateCcw,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  Package,
  PackagePlus,
  PackageMinus,
  PackageCheck,
  UserRound,
  Users,
  Tags,
  Pencil,
  Archive,
  ArchiveRestore,
  CalendarDays,
  Clock,
  AlertCircle,
  ClipboardList,
  ArrowLeftRight,
  Settings2,
  X,
  Info,
} from 'lucide-react';

import type { UseEquipmentReturn } from '../../hooks/useEquipment';

import {
  type EquipmentHistory,
  type EquipmentHistoryFilters,
  type EquipmentOperationType,
  EQUIPMENT_OPERATION_LABELS,
  EQUIPMENT_CONDITION_LABELS,
  EQUIPMENT_ASSIGNMENT_STATUS_LABELS,
  EQUIPMENT_ITEM_STATUS_LABELS,
  EQUIPMENT_OPERATION_OPTIONS,
  formatEquipmentDate,
  formatEquipmentTimestamp,
  formatEquipmentQuantity,
  hasEquipmentHistoryFilters,
} from '../../types/equipment';

import './EquipmentHistory.css';

interface Props {
  h: UseEquipmentReturn;
  panel?: boolean;
}

interface FilterOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}

const PAGE_SIZES = [10, 20, 50, 100];

function getOperationAppearance(operation: EquipmentOperationType) {
  switch (operation) {
    case 'category_created':
      return {
        icon: Tags,
        tone: 'purple',
      };

    case 'category_updated':
      return {
        icon: Pencil,
        tone: 'purple',
      };

    case 'category_archived':
    case 'item_archived':
      return {
        icon: Archive,
        tone: 'muted',
      };

    case 'category_restored':
    case 'item_restored':
      return {
        icon: ArchiveRestore,
        tone: 'green',
      };

    case 'item_created':
      return {
        icon: PackagePlus,
        tone: 'green',
      };

    case 'item_updated':
    case 'assignment_updated':
      return {
        icon: Pencil,
        tone: 'blue',
      };

    case 'stock_received':
      return {
        icon: PackagePlus,
        tone: 'green',
      };

    case 'stock_removed':
      return {
        icon: PackageMinus,
        tone: 'orange',
      };

    case 'stock_corrected':
      return {
        icon: Settings2,
        tone: 'orange',
      };

    case 'assigned':
      return {
        icon: PackageCheck,
        tone: 'blue',
      };

    case 'returned':
      return {
        icon: PackageMinus,
        tone: 'green',
      };

    case 'transferred':
      return {
        icon: ArrowLeftRight,
        tone: 'purple',
      };

    case 'condition_changed':
      return {
        icon: Settings2,
        tone: 'orange',
      };

    case 'pending_return':
      return {
        icon: Clock,
        tone: 'orange',
      };

    case 'lost':
      return {
        icon: AlertCircle,
        tone: 'red',
      };

    case 'retained':
      return {
        icon: UserRound,
        tone: 'orange',
      };

    case 'withdrawn':
      return {
        icon: Archive,
        tone: 'red',
      };

    default:
      return {
        icon: History,
        tone: 'muted',
      };
  }
}

function getStatusLabel(status: string | null): string {
  if (!status) {
    return '—';
  }

  const assignmentLabels = EQUIPMENT_ASSIGNMENT_STATUS_LABELS as Record<
    string,
    string
  >;

  const itemLabels = EQUIPMENT_ITEM_STATUS_LABELS as Record<string, string>;

  return assignmentLabels[status] || itemLabels[status] || status;
}

function getHistoryQuantity(h: UseEquipmentReturn, entry: EquipmentHistory) {
  if (entry.quantity <= 0) {
    return '—';
  }

  const assignment = h.assignments.find(
    (item) => item.id === entry.assignmentId
  );

  const item = h.items.find((item) => item.id === entry.itemId);

  const unit = assignment?.unit || item?.unit;

  return unit
    ? formatEquipmentQuantity(entry.quantity, unit)
    : String(entry.quantity);
}

function OperationBadge({ operation }: { operation: EquipmentOperationType }) {
  const appearance = getOperationAppearance(operation);

  const Icon = appearance.icon;

  return (
    <span className={`equipment-history-operation-badge is-${appearance.tone}`}>
      <Icon size={14} />

      <span>{EQUIPMENT_OPERATION_LABELS[operation] || operation}</span>
    </span>
  );
}

function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  return (
    <label className="equipment-history-field">
      <span>{label}</span>

      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function HistoryList({ h }: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [page, setPage] = useState(1);

  const [pageSize, setPageSize] = useState(20);

  const filters = h.historyFilters;

  const filteredHistory = h.filteredHistory;

  const hasFilters = hasEquipmentHistoryFilters(filters);

  const updateFilters = (changes: Partial<EquipmentHistoryFilters>) => {
    h.updateHistoryFilters(changes);
    setPage(1);
  };

  const resetFilters = () => {
    h.resetHistoryFilters();
    setPage(1);
  };

  const memberOptions = useMemo(() => {
    const members = new Map<string, string>();

    h.members.forEach((member) => {
      members.set(
        member.id,
        member.displayName || `${member.firstName} ${member.lastName}`
      );
    });

    h.history.forEach((entry) => {
      if (entry.memberId && entry.memberName && !members.has(entry.memberId)) {
        members.set(entry.memberId, entry.memberName);
      }

      if (
        entry.targetMemberId &&
        entry.targetMemberName &&
        !members.has(entry.targetMemberId)
      ) {
        members.set(entry.targetMemberId, entry.targetMemberName);
      }
    });

    return [
      {
        value: 'all',
        label: 'Wszyscy członkowie',
      },
      ...Array.from(members.entries())
        .map(([value, label]) => ({
          value,
          label,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pl')),
    ];
  }, [h.members, h.history]);

  const categoryOptions = useMemo(() => {
    const categories = new Map<string, string>();

    h.categories.forEach((category) => {
      categories.set(category.id, category.name);
    });

    h.history.forEach((entry) => {
      if (
        entry.categoryId &&
        entry.categoryName &&
        !categories.has(entry.categoryId)
      ) {
        categories.set(entry.categoryId, entry.categoryName);
      }
    });

    return [
      {
        value: 'all',
        label: 'Wszystkie kategorie',
      },
      ...Array.from(categories.entries())
        .map(([value, label]) => ({
          value,
          label,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pl')),
    ];
  }, [h.categories, h.history]);

  const itemOptions = useMemo(() => {
    const items = new Map<string, string>();

    h.items.forEach((item) => {
      if (
        filters.categoryId === 'all' ||
        item.categoryId === filters.categoryId
      ) {
        items.set(item.id, item.name);
      }
    });

    h.history.forEach((entry) => {
      if (
        entry.itemId &&
        entry.itemName &&
        !items.has(entry.itemId) &&
        (filters.categoryId === 'all' ||
          entry.categoryId === filters.categoryId)
      ) {
        items.set(entry.itemId, entry.itemName);
      }
    });

    return [
      {
        value: 'all',
        label: 'Wszystkie przedmioty',
      },
      ...Array.from(items.entries())
        .map(([value, label]) => ({
          value,
          label,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pl')),
    ];
  }, [h.items, h.history, filters.categoryId]);

  const authorOptions = useMemo(() => {
    const authors = new Map<string, string>();

    h.history.forEach((entry) => {
      if (entry.createdBy) {
        authors.set(
          entry.createdBy,
          entry.createdByName || 'Nieznany użytkownik'
        );
      }
    });

    return [
      {
        value: 'all',
        label: 'Wszyscy autorzy',
      },
      ...Array.from(authors.entries())
        .map(([value, label]) => ({
          value,
          label,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pl')),
    ];
  }, [h.history]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / pageSize));

  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * pageSize;

  const visibleHistory = filteredHistory.slice(
    startIndex,
    startIndex + pageSize
  );

  const dateRangeInvalid = Boolean(
    filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo
  );

  useEffect(() => {
    setPage(1);
  }, [
    filters.search,
    filters.operation,
    filters.memberId,
    filters.categoryId,
    filters.itemId,
    filters.authorId,
    filters.dateFrom,
    filters.dateTo,
    pageSize,
  ]);

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  return (
    <div className="equipment-history">
      <div className="equipment-history-card">
        <div className="equipment-history-heading">
          <div className="equipment-history-heading-icon">
            <History size={25} />
          </div>

          <div className="equipment-history-heading-text">
            <h2>Historia wyposażenia</h2>

            <p>
              Rejestr wszystkich operacji związanych z wyposażeniem jednostki.
            </p>
          </div>

          {h.canExport && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => h.openExport('history')}
              disabled={h.busy || !h.historyReady || h.history.length === 0}
            >
              <Download size={17} />
              Eksportuj historię
            </button>
          )}
        </div>

        <div className="equipment-history-toolbar">
          <div className="equipment-history-search">
            <Search size={18} />

            <input
              type="search"
              value={filters.search}
              placeholder="Szukaj operacji, członka, przedmiotu..."
              aria-label="Szukaj w historii"
              onChange={(event) =>
                updateFilters({
                  search: event.target.value,
                })
              }
            />

            {filters.search && (
              <button
                type="button"
                onClick={() =>
                  updateFilters({
                    search: '',
                  })
                }
                aria-label="Wyczyść wyszukiwanie"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={[
              'btn',
              'btn-secondary',
              filtersOpen || hasFilters ? 'is-active' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => setFiltersOpen((current) => !current)}
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal size={17} />
            Filtry
            {hasFilters && <span className="equipment-history-filter-dot" />}
          </button>

          {hasFilters && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetFilters}
            >
              <RotateCcw size={16} />
              Wyczyść
            </button>
          )}
        </div>

        {filtersOpen && (
          <div className="equipment-history-filters">
            <FilterSelect
              label="Rodzaj operacji"
              value={filters.operation}
              options={EQUIPMENT_OPERATION_OPTIONS}
              onChange={(value) =>
                updateFilters({
                  operation: value as EquipmentHistoryFilters['operation'],
                })
              }
            />

            <FilterSelect
              label="Członek jednostki"
              value={filters.memberId}
              options={memberOptions}
              onChange={(value) =>
                updateFilters({
                  memberId: value,
                })
              }
            />

            <FilterSelect
              label="Kategoria wyposażenia"
              value={filters.categoryId}
              options={categoryOptions}
              onChange={(value) =>
                updateFilters({
                  categoryId: value,
                  itemId: 'all',
                })
              }
            />

            <FilterSelect
              label="Przedmiot"
              value={filters.itemId}
              options={itemOptions}
              onChange={(value) =>
                updateFilters({
                  itemId: value,
                })
              }
            />

            <FilterSelect
              label="Autor operacji"
              value={filters.authorId}
              options={authorOptions}
              onChange={(value) =>
                updateFilters({
                  authorId: value,
                })
              }
            />

            <label className="equipment-history-field">
              <span>Data od</span>

              <input
                type="date"
                value={filters.dateFrom}
                max={filters.dateTo || undefined}
                onChange={(event) =>
                  updateFilters({
                    dateFrom: event.target.value,
                  })
                }
              />
            </label>

            <label className="equipment-history-field">
              <span>Data do</span>

              <input
                type="date"
                value={filters.dateTo}
                min={filters.dateFrom || undefined}
                onChange={(event) =>
                  updateFilters({
                    dateTo: event.target.value,
                  })
                }
              />
            </label>
          </div>
        )}

        {dateRangeInvalid && (
          <div className="equipment-history-notice is-danger" role="alert">
            <AlertCircle size={18} />

            <p>Data końcowa nie może być wcześniejsza od daty początkowej.</p>
          </div>
        )}

        <div className="equipment-history-information">
          <Info size={18} />

          <div>
            <strong>Rejestr operacji wyposażenia</strong>

            <p>
              Historia przedstawia zapisane operacje wraz z datą, autorem oraz
              zmianami stanów wyposażenia. Zapisane wpisy nie podlegają edycji
              ani usuwaniu z poziomu tego modułu.
            </p>
          </div>
        </div>

        {dateRangeInvalid ? null : filteredHistory.length === 0 ? (
          <div className="equipment-history-empty">
            {hasFilters ? <Search size={40} /> : <History size={42} />}

            <h3>
              {hasFilters
                ? 'Nie znaleziono operacji'
                : 'Brak historii wyposażenia'}
            </h3>

            <p>
              {hasFilters
                ? 'Zmień kryteria wyszukiwania lub wyczyść aktywne filtry.'
                : 'Operacje będą pojawiały się tutaj po zapisaniu zmian w ewidencji wyposażenia.'}
            </p>

            {hasFilters && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetFilters}
              >
                <RotateCcw size={16} />
                Wyczyść filtry
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="equipment-history-table-wrapper">
              <table className="equipment-history-table">
                <thead>
                  <tr>
                    <th>Data operacji</th>
                    <th>Rodzaj operacji</th>
                    <th>Przedmiot / kategoria</th>
                    <th>Członek jednostki</th>
                    <th>Ilość</th>
                    <th>Autor</th>
                    <th>Akcje</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleHistory.map((entry) => (
                    <tr
                      key={entry.id}
                      className={
                        h.selectedHistory?.id === entry.id ? 'is-selected' : ''
                      }
                    >
                      <td>
                        <div className="equipment-history-date-cell">
                          <strong>{formatEquipmentDate(entry.date)}</strong>

                          <span>
                            {formatEquipmentTimestamp(entry.createdAt)}
                          </span>
                        </div>
                      </td>

                      <td>
                        <OperationBadge operation={entry.operation} />
                      </td>

                      <td>
                        <div className="equipment-history-item-cell">
                          <strong>
                            {entry.itemName || entry.categoryName || '—'}
                          </strong>

                          {entry.variantName && (
                            <span>{entry.variantName}</span>
                          )}

                          {entry.itemName && entry.categoryName && (
                            <span>{entry.categoryName}</span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="equipment-history-member-cell">
                          {entry.memberName ? (
                            <span>
                              <UserRound size={14} />

                              {entry.memberName}
                            </span>
                          ) : (
                            <span>—</span>
                          )}

                          {entry.targetMemberName && (
                            <span className="equipment-history-target-member">
                              <ArrowRight size={14} />

                              {entry.targetMemberName}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <strong className="equipment-history-quantity">
                          {getHistoryQuantity(h, entry)}
                        </strong>
                      </td>

                      <td>
                        <span className="equipment-history-author">
                          {entry.createdByName || '—'}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="equipment-history-details-button"
                          onClick={() => h.showHistory(entry.id)}
                          disabled={h.busy}
                          title="Szczegóły operacji"
                          aria-label="Szczegóły operacji"
                        >
                          <ArrowUpRight size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="equipment-history-pagination">
              <span>
                Wyświetlono {startIndex + 1}–
                {Math.min(startIndex + pageSize, filteredHistory.length)} z{' '}
                {filteredHistory.length} operacji
              </span>

              <div className="equipment-history-pagination-actions">
                <label>
                  <span>Na stronie:</span>

                  <select
                    value={pageSize}
                    aria-label="Liczba operacji na stronie"
                    onChange={(event) =>
                      setPageSize(Number(event.target.value))
                    }
                  >
                    {PAGE_SIZES.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  className="equipment-history-details-button"
                  onClick={() => setPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage <= 1}
                  aria-label="Poprzednia strona"
                >
                  <ChevronLeft size={17} />
                </button>

                <span className="equipment-history-page-number">
                  {currentPage} / {totalPages}
                </span>

                <button
                  type="button"
                  className="equipment-history-details-button"
                  onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage >= totalPages}
                  aria-label="Następna strona"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | number | null;
}) {
  return (
    <div className="equipment-history-detail-row">
      <span>{label}</span>

      <strong>{value === null || value === '' ? '—' : value}</strong>
    </div>
  );
}

function StockChange({
  label,
  before,
  after,
}: {
  label: string;
  before: number | null;
  after: number | null;
}) {
  if (before === null && after === null) {
    return null;
  }

  const difference = before !== null && after !== null ? after - before : null;

  return (
    <div className="equipment-history-stock-change">
      <div className="equipment-history-stock-change-heading">
        <strong>{label}</strong>

        {difference !== null && (
          <span
            className={[
              'equipment-history-stock-difference',
              difference > 0
                ? 'is-positive'
                : difference < 0
                ? 'is-negative'
                : 'is-neutral',
            ].join(' ')}
          >
            {difference > 0 ? `+${difference}` : difference}
          </span>
        )}
      </div>

      <div className="equipment-history-stock-values">
        <div>
          <span>Przed operacją</span>

          <strong
            className={before !== null && before < 0 ? 'is-negative' : ''}
          >
            {before ?? '—'}
          </strong>
        </div>

        <ArrowRight size={19} />

        <div>
          <span>Po operacji</span>

          <strong className={after !== null && after < 0 ? 'is-negative' : ''}>
            {after ?? '—'}
          </strong>
        </div>
      </div>
    </div>
  );
}

function TextChange({
  label,
  before,
  after,
}: {
  label: string;
  before: string;
  after: string;
}) {
  return (
    <div className="equipment-history-text-change">
      <strong>{label}</strong>

      <div>
        <span>{before}</span>

        <ArrowRight size={17} />

        <span>{after}</span>
      </div>
    </div>
  );
}

function HistoryDetails({ h }: Props) {
  const entry = h.selectedHistory;

  if (!entry || !h.canViewHistory) {
    return (
      <div className="equipment-history-empty">
        <AlertCircle size={35} />

        <h3>Operacja niedostępna</h3>

        <p>
          Nie znaleziono wpisu historii lub nie posiadasz wymaganych uprawnień.
        </p>
      </div>
    );
  }

  const appearance = getOperationAppearance(entry.operation);

  const Icon = appearance.icon;

  const hasStockChanges = [
    entry.stockBefore,
    entry.stockAfter,
    entry.availableBefore,
    entry.availableAfter,
    entry.assignedBefore,
    entry.assignedAfter,
  ].some((value) => value !== null);

  const hasConditionChanges =
    entry.conditionBefore !== null || entry.conditionAfter !== null;

  const hasStatusChanges =
    entry.statusBefore !== null || entry.statusAfter !== null;

  const hasItemInformation = Boolean(
    entry.itemName || entry.categoryName || entry.variantName
  );

  const hasMemberInformation = Boolean(
    entry.memberName || entry.targetMemberName
  );

  const itemExists = h.items.some((item) => item.id === entry.itemId);

  const memberExists = h.members.some((member) => member.id === entry.memberId);

  const assignmentExists = h.assignments.some(
    (assignment) => assignment.id === entry.assignmentId
  );

  return (
    <div className="equipment-history-panel">
      <div className="equipment-history-profile">
        <div className={`equipment-history-profile-icon is-${appearance.tone}`}>
          <Icon size={29} />
        </div>

        <div>
          <h3>{EQUIPMENT_OPERATION_LABELS[entry.operation]}</h3>

          <span>{formatEquipmentDate(entry.date)}</span>

          <OperationBadge operation={entry.operation} />
        </div>
      </div>

      <section className="equipment-history-section">
        <h3>
          <ClipboardList size={17} />
          Informacje o operacji
        </h3>

        <div className="equipment-history-section-content">
          <DetailRow
            label="Rodzaj operacji"
            value={EQUIPMENT_OPERATION_LABELS[entry.operation]}
          />

          <DetailRow
            label="Data operacji"
            value={formatEquipmentDate(entry.date)}
          />

          <DetailRow label="Ilość" value={getHistoryQuantity(h, entry)} />
        </div>
      </section>

      {hasItemInformation && (
        <section className="equipment-history-section">
          <h3>
            <Package size={17} />
            Wyposażenie
          </h3>

          <div className="equipment-history-section-content">
            {entry.itemName && (
              <DetailRow label="Przedmiot" value={entry.itemName} />
            )}

            {entry.categoryName && (
              <DetailRow label="Kategoria" value={entry.categoryName} />
            )}

            {entry.variantName && (
              <DetailRow label="Wariant / rozmiar" value={entry.variantName} />
            )}

            {itemExists && entry.itemId && (
              <button
                type="button"
                className="btn btn-secondary equipment-history-full-button"
                onClick={() => h.showItem(entry.itemId!)}
                disabled={h.busy}
              >
                <Package size={16} />
                Otwórz przedmiot
                <ArrowUpRight size={15} />
              </button>
            )}
          </div>
        </section>
      )}

      {hasMemberInformation && (
        <section className="equipment-history-section">
          <h3>
            <Users size={17} />
            Członkowie jednostki
          </h3>

          <div className="equipment-history-section-content">
            {entry.memberName && (
              <div className="equipment-history-member-profile">
                <div className="equipment-history-member-icon">
                  <UserRound size={21} />
                </div>

                <div>
                  <span>
                    {entry.targetMemberName
                      ? 'Przekazujący'
                      : 'Członek jednostki'}
                  </span>

                  <strong>{entry.memberName}</strong>
                </div>
              </div>
            )}

            {entry.targetMemberName && (
              <>
                <div className="equipment-history-transfer-arrow">
                  <ArrowRight size={19} />
                </div>

                <div className="equipment-history-member-profile">
                  <div className="equipment-history-member-icon is-green">
                    <UserRound size={21} />
                  </div>

                  <div>
                    <span>Odbierający</span>

                    <strong>{entry.targetMemberName}</strong>
                  </div>
                </div>
              </>
            )}

            {memberExists && entry.memberId && h.canReadMembers && (
              <button
                type="button"
                className="btn btn-secondary equipment-history-full-button"
                onClick={() => h.showMember(entry.memberId!)}
                disabled={h.busy}
              >
                <UserRound size={16} />
                Otwórz kartę członka
                <ArrowUpRight size={15} />
              </button>
            )}

            {entry.targetMemberId &&
              h.canReadMembers &&
              h.members.some(
                (member) => member.id === entry.targetMemberId
              ) && (
                <button
                  type="button"
                  className="btn btn-secondary equipment-history-full-button"
                  onClick={() => h.showMember(entry.targetMemberId!)}
                  disabled={h.busy}
                >
                  <UserRound size={16} />
                  Otwórz kartę odbierającego
                  <ArrowUpRight size={15} />
                </button>
              )}
          </div>
        </section>
      )}

      {hasStockChanges && (
        <section className="equipment-history-section">
          <h3>
            <Package size={17} />
            Zmiany stanów wyposażenia
          </h3>

          <div className="equipment-history-section-content">
            <StockChange
              label="Stan ewidencyjny"
              before={entry.stockBefore}
              after={entry.stockAfter}
            />

            <StockChange
              label="Dostępne w magazynie"
              before={entry.availableBefore}
              after={entry.availableAfter}
            />

            <StockChange
              label="Wydane wyposażenie"
              before={entry.assignedBefore}
              after={entry.assignedAfter}
            />
          </div>
        </section>
      )}

      {(hasConditionChanges || hasStatusChanges) && (
        <section className="equipment-history-section">
          <h3>
            <Settings2 size={17} />
            Zmiany stanu i statusu
          </h3>

          <div className="equipment-history-section-content">
            {hasConditionChanges && (
              <TextChange
                label="Stan techniczny"
                before={
                  entry.conditionBefore
                    ? EQUIPMENT_CONDITION_LABELS[entry.conditionBefore]
                    : '—'
                }
                after={
                  entry.conditionAfter
                    ? EQUIPMENT_CONDITION_LABELS[entry.conditionAfter]
                    : '—'
                }
              />
            )}

            {hasStatusChanges && (
              <TextChange
                label="Status"
                before={getStatusLabel(entry.statusBefore)}
                after={getStatusLabel(entry.statusAfter)}
              />
            )}
          </div>
        </section>
      )}

      {entry.notes && (
        <section className="equipment-history-section">
          <h3>
            <ClipboardList size={17} />
            Uwagi do operacji
          </h3>

          <div className="equipment-history-section-content">
            <p className="equipment-history-notes">{entry.notes}</p>
          </div>
        </section>
      )}

      {assignmentExists && entry.assignmentId && (
        <button
          type="button"
          className="btn btn-secondary equipment-history-full-button"
          onClick={() => h.showAssignment(entry.assignmentId!)}
          disabled={h.busy}
        >
          <PackageCheck size={17} />
          Otwórz powiązane wydanie
          <ArrowUpRight size={15} />
        </button>
      )}

      <section className="equipment-history-section">
        <h3>
          <Clock size={17} />
          Informacje systemowe
        </h3>

        <div className="equipment-history-section-content">
          <DetailRow label="Autor operacji" value={entry.createdByName} />

          <DetailRow
            label="Data zapisania"
            value={formatEquipmentTimestamp(entry.createdAt)}
          />

          <DetailRow label="Identyfikator operacji" value={entry.id} />
        </div>
      </section>

      <div className="equipment-history-information">
        <Info size={18} />

        <div>
          <strong>Wpis historyczny</strong>

          <p>
            Dane przedstawiają informacje zapisane w momencie wykonania
            operacji. Mogą różnić się od aktualnych danych wyposażenia.
          </p>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-secondary equipment-history-full-button"
        onClick={h.closePanel}
        disabled={h.busy}
      >
        <X size={17} />
        Zamknij szczegóły
      </button>
    </div>
  );
}

export default function EquipmentHistory({ h, panel = false }: Props) {
  if (!h.canViewHistory) {
    return (
      <div className="equipment-history-empty">
        <AlertCircle size={38} />

        <h3>Brak dostępu do historii</h3>

        <p>Nie posiadasz uprawnień do przeglądania historii wyposażenia.</p>
      </div>
    );
  }

  if (panel) {
    return <HistoryDetails key={h.selectedHistory?.id || ''} h={h} />;
  }

  return <HistoryList h={h} />;
}

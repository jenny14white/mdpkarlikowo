import { useEffect, useMemo, useState } from 'react';
import {
  Package,
  PackageCheck,
  PackagePlus,
  PackageMinus,
  Search,
  SlidersHorizontal,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  ArrowRightLeft,
  ClipboardList,
  UserRound,
  CalendarDays,
  Pencil,
  Download,
  X,
  FilterX,
  Info,
} from 'lucide-react';

import type { UseEquipmentReturn } from '../../hooks/useEquipment';

import {
  type EquipmentAssignment,
  type EquipmentAssignmentFilters,
  EQUIPMENT_MEMBER_TYPE_LABELS,
  EQUIPMENT_ASSIGNMENT_STATUS_LABELS,
  EQUIPMENT_ASSIGNMENT_STATUS_COLORS,
  EQUIPMENT_CONDITION_LABELS,
  EQUIPMENT_CONDITION_COLORS,
  EQUIPMENT_UNIT_SHORT_LABELS,
  EQUIPMENT_SOURCE_LABELS,
  EQUIPMENT_MEMBER_TYPE_OPTIONS,
  EQUIPMENT_ASSIGNMENT_STATUS_OPTIONS,
  EQUIPMENT_CONDITION_OPTIONS,
  DEFAULT_EQUIPMENT_ASSIGNMENT_FILTERS,
  filterEquipmentAssignments,
  formatEquipmentDate,
  formatEquipmentTimestamp,
  isActiveEquipmentAssignment,
} from '../../types/equipment';

import './EquipmentAssigned.css';

interface Props {
  h: UseEquipmentReturn;
  panel?: boolean;
}

interface FilterOption {
  value: string;
  label: string;
}

type SortField =
  | 'memberName'
  | 'itemName'
  | 'categoryName'
  | 'quantity'
  | 'issueDate'
  | 'status';

type SortDirection = 'asc' | 'desc';

function FilterSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: readonly FilterOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="equipment-assigned-filter">
      <span>{label}</span>

      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function StatusBadge({ status }: { status: EquipmentAssignment['status'] }) {
  return (
    <span
      className="equipment-assigned-badge"
      style={{
        color: EQUIPMENT_ASSIGNMENT_STATUS_COLORS[status],
      }}
    >
      <span className="equipment-assigned-badge-dot" />
      {EQUIPMENT_ASSIGNMENT_STATUS_LABELS[status]}
    </span>
  );
}

function ConditionBadge({
  condition,
}: {
  condition: EquipmentAssignment['condition'];
}) {
  return (
    <span
      className="equipment-assigned-badge"
      style={{
        color: EQUIPMENT_CONDITION_COLORS[condition],
      }}
    >
      <span className="equipment-assigned-badge-dot" />
      {EQUIPMENT_CONDITION_LABELS[condition]}
    </span>
  );
}

function InformationRow({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="equipment-assigned-information-row">
      <span>{label}</span>
      <strong>{value || '—'}</strong>
    </div>
  );
}

function AssignmentDetails({
  h,
  assignment,
}: {
  h: UseEquipmentReturn;
  assignment: EquipmentAssignment;
}) {
  const active = isActiveEquipmentAssignment(assignment);

  const member = h.members.find((entry) => entry.id === assignment.memberId);

  const item = h.items.find((entry) => entry.id === assignment.itemId);

  const category = h.categories.find(
    (entry) => entry.id === (item?.categoryId || assignment.categoryId)
  );

  const variant = item?.variants.find(
    (entry) => entry.id === assignment.variantId
  );

  const unit = EQUIPMENT_UNIT_SHORT_LABELS[assignment.unit];

  const memberName = member
    ? `${member.firstName} ${member.lastName}`.trim()
    : assignment.memberName;

  const itemName = item?.name || assignment.itemName;

  const quantityRows = [
    {
      label: 'Pierwotnie wydano',
      value: assignment.originalQuantity,
      color: 'neutral',
    },
    {
      label: 'Aktualnie posiada',
      value: assignment.quantity,
      color: 'blue',
    },
    {
      label: 'Zwrócono',
      value: assignment.returnedQuantity,
      color: 'green',
    },
    {
      label: 'Przekazano',
      value: assignment.transferredQuantity,
      color: 'purple',
    },
    {
      label: 'Zagubiono',
      value: assignment.lostQuantity,
      color: 'red',
    },
    {
      label: 'Zatrzymano',
      value: assignment.retainedQuantity,
      color: 'orange',
    },
    {
      label: 'Wycofano',
      value: assignment.withdrawnQuantity,
      color: 'neutral',
    },
  ];

  return (
    <div className="equipment-assigned-details">
      <section className="equipment-assigned-detail-hero">
        <div className="equipment-assigned-detail-hero-main">
          <div className="equipment-assigned-detail-icon">
            <Package size={29} />
          </div>

          <div className="equipment-assigned-detail-title">
            <span>{category?.name || assignment.categoryName}</span>

            <h3>{itemName}</h3>

            {(variant?.name || assignment.variantName) && (
              <p>{variant?.name || assignment.variantName}</p>
            )}
          </div>
        </div>

        <div className="equipment-assigned-detail-badges">
          <StatusBadge status={assignment.status} />
          <ConditionBadge condition={assignment.condition} />
        </div>
      </section>

      <section className="equipment-assigned-detail-section">
        <div className="equipment-assigned-detail-section-heading">
          <UserRound size={18} />
          <h4>Osoba posiadająca wyposażenie</h4>
        </div>

        <div className="equipment-assigned-detail-member">
          <div className="equipment-assigned-member-avatar">
            {member?.photoURL ? (
              <img src={member.photoURL} alt={memberName} />
            ) : (
              `${assignment.memberFirstName.charAt(
                0
              )}${assignment.memberLastName.charAt(0)}`.toUpperCase()
            )}
          </div>

          <div className="equipment-assigned-detail-member-info">
            <strong>{memberName}</strong>

            <span>
              {
                EQUIPMENT_MEMBER_TYPE_LABELS[
                  member?.accountType || assignment.memberAccountType
                ]
              }
            </span>
          </div>

          {member && h.canReadMembers && (
            <button
              type="button"
              className="equipment-assigned-icon-button"
              onClick={() => h.showMember(member.id)}
              disabled={h.busy}
              title="Otwórz kartę członka"
              aria-label="Otwórz kartę członka"
            >
              <ChevronRight size={19} />
            </button>
          )}
        </div>
      </section>

      <section className="equipment-assigned-detail-section">
        <div className="equipment-assigned-detail-section-heading">
          <PackageCheck size={18} />
          <h4>Rozliczenie ilościowe</h4>
        </div>

        <div className="equipment-assigned-quantity-list">
          {quantityRows
            .filter((row, index) => index < 2 || row.value > 0)
            .map((row) => (
              <div key={row.label} className="equipment-assigned-quantity-row">
                <span>{row.label}</span>

                <strong className={`equipment-assigned-quantity-${row.color}`}>
                  {row.value.toLocaleString('pl-PL')} {unit}
                </strong>
              </div>
            ))}
        </div>
      </section>

      <section className="equipment-assigned-detail-section">
        <div className="equipment-assigned-detail-section-heading">
          <ClipboardList size={18} />
          <h4>Informacje o wydaniu</h4>
        </div>

        <div className="equipment-assigned-information">
          <InformationRow
            label="Data wydania"
            value={formatEquipmentDate(assignment.issueDate)}
          />

          <InformationRow
            label="Sposób ewidencji"
            value={EQUIPMENT_SOURCE_LABELS[assignment.source]}
          />

          <InformationRow
            label="Rozmiar"
            value={variant?.size || assignment.size || '—'}
          />

          <InformationRow
            label="Numer ewidencyjny"
            value={assignment.serialNumber || '—'}
          />

          <InformationRow
            label="Data zwrotu"
            value={
              assignment.returnDate
                ? formatEquipmentDate(assignment.returnDate)
                : '—'
            }
          />
        </div>

        {assignment.notes && (
          <div className="equipment-assigned-detail-notes">
            <span>Uwagi do wydania</span>
            <p>{assignment.notes}</p>
          </div>
        )}

        {assignment.returnNotes && (
          <div className="equipment-assigned-detail-notes">
            <span>Uwagi do rozliczenia</span>
            <p>{assignment.returnNotes}</p>
          </div>
        )}
      </section>

      {active && (
        <section className="equipment-assigned-detail-section">
          <div className="equipment-assigned-detail-section-heading">
            <PackagePlus size={18} />
            <h4>Operacje na wyposażeniu</h4>
          </div>

          <div className="equipment-assigned-detail-actions">
            {h.canReturn && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => h.startReturn(assignment.id)}
                disabled={h.busy}
              >
                <PackageMinus size={17} />
                Przyjmij zwrot
              </button>
            )}

            {h.canTransfer && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => h.startTransfer(assignment.id)}
                disabled={h.busy || !h.membersReady}
              >
                <ArrowRightLeft size={17} />
                Przekaż innej osobie
              </button>
            )}

            {h.canEdit && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => h.startEditAssignment(assignment.id)}
                disabled={h.busy}
              >
                <Pencil size={17} />
                Edytuj wydanie
              </button>
            )}

            {h.canSettle && member && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => h.startSettlement(member.id)}
                disabled={h.busy}
              >
                <ClipboardList size={17} />
                Rozlicz wyposażenie członka
              </button>
            )}
          </div>
        </section>
      )}

      {h.canExport && (
        <section className="equipment-assigned-detail-section">
          <div className="equipment-assigned-detail-section-heading">
            <Download size={18} />
            <h4>Dokumenty</h4>
          </div>

          <div className="equipment-assigned-detail-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => h.openExport('receipt')}
              disabled={h.busy}
            >
              <Download size={16} />
              Potwierdzenie wydania
            </button>

            {assignment.returnedQuantity > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => h.openExport('returnReceipt')}
                disabled={h.busy}
              >
                <Download size={16} />
                Potwierdzenie zwrotu
              </button>
            )}
          </div>
        </section>
      )}

      <section className="equipment-assigned-detail-section">
        <div className="equipment-assigned-detail-section-heading">
          <Info size={18} />
          <h4>Informacje systemowe</h4>
        </div>

        <div className="equipment-assigned-information">
          <InformationRow label="Wprowadził" value={assignment.createdByName} />

          <InformationRow
            label="Utworzono"
            value={formatEquipmentTimestamp(assignment.createdAt)}
          />

          <InformationRow
            label="Ostatnia edycja"
            value={
              assignment.updatedAt
                ? formatEquipmentTimestamp(assignment.updatedAt)
                : '—'
            }
          />

          <InformationRow
            label="Edytował"
            value={assignment.updatedByName || '—'}
          />
        </div>
      </section>
    </div>
  );
}

function AssignedList({ h }: { h: UseEquipmentReturn }) {
  const [filters, setFilters] = useState<EquipmentAssignmentFilters>({
    ...DEFAULT_EQUIPMENT_ASSIGNMENT_FILTERS,
  });

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activeOnly, setActiveOnly] = useState(true);
  const [sortField, setSortField] = useState<SortField>('issueDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const itemsById = useMemo(
    () => new Map(h.items.map((item) => [item.id, item])),
    [h.items]
  );

  const membersById = useMemo(
    () => new Map(h.members.map((member) => [member.id, member])),
    [h.members]
  );

  const categoriesById = useMemo(
    () => new Map(h.categories.map((category) => [category.id, category])),
    [h.categories]
  );

  const memberOptions = useMemo(
    () => [
      { value: 'all', label: 'Wszyscy członkowie' },
      ...h.members.map((member) => ({
        value: member.id,
        label: `${member.firstName} ${member.lastName}`.trim(),
      })),
    ],
    [h.members]
  );

  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: 'Wszystkie kategorie' },
      ...h.categories.map((category) => ({
        value: category.id,
        label: category.name,
      })),
    ],
    [h.categories]
  );

  const itemOptions = useMemo(
    () => [
      { value: 'all', label: 'Wszystkie przedmioty' },
      ...h.items
        .filter(
          (item) =>
            filters.categoryId === 'all' ||
            item.categoryId === filters.categoryId
        )
        .map((item) => ({
          value: item.id,
          label: item.name,
        })),
    ],
    [h.items, filters.categoryId]
  );

  const selectedItem = itemsById.get(filters.itemId);

  const variantOptions = useMemo(
    () => [
      { value: 'all', label: 'Wszystkie warianty' },
      ...(selectedItem?.variants || []).map((variant) => ({
        value: variant.id,
        label: [variant.name, variant.size].filter(Boolean).join(' · '),
      })),
    ],
    [selectedItem]
  );

  const conditionOptions = [
    { value: 'all', label: 'Wszystkie stany' },
    ...EQUIPMENT_CONDITION_OPTIONS,
  ];

  const activeFilterCount =
    Number(Boolean(filters.search.trim())) +
    Number(filters.memberId !== 'all') +
    Number(filters.accountType !== 'all') +
    Number(filters.categoryId !== 'all') +
    Number(filters.itemId !== 'all') +
    Number(filters.variantId !== 'all') +
    Number(filters.status !== 'all') +
    Number(filters.condition !== 'all') +
    Number(Boolean(filters.dateFrom)) +
    Number(Boolean(filters.dateTo));

  const displayAssignments = useMemo(() => {
    const source = activeOnly
      ? h.assignments.filter(isActiveEquipmentAssignment)
      : h.assignments;

    const currentAssignments = source.map((assignment) => {
      const item = itemsById.get(assignment.itemId);
      const member = membersById.get(assignment.memberId);

      const categoryId = item?.categoryId || assignment.categoryId;

      const category = categoriesById.get(categoryId);

      const variant = item?.variants.find(
        (entry) => entry.id === assignment.variantId
      );

      return {
        ...assignment,
        memberName: member
          ? `${member.firstName} ${member.lastName}`.trim()
          : assignment.memberName,
        memberFirstName: member?.firstName || assignment.memberFirstName,
        memberLastName: member?.lastName || assignment.memberLastName,
        memberAccountType: member?.accountType || assignment.memberAccountType,
        itemName: item?.name || assignment.itemName,
        categoryId,
        categoryName: category?.name || assignment.categoryName,
        variantName: variant?.name || assignment.variantName,
        size: variant?.size || assignment.size,
      };
    });

    const result = filterEquipmentAssignments(currentAssignments, filters);

    return [...result].sort((a, b) => {
      let comparison = 0;

      if (sortField === 'quantity') {
        comparison = a.quantity - b.quantity;
      } else if (sortField === 'memberName') {
        comparison =
          a.memberLastName.localeCompare(b.memberLastName, 'pl') ||
          a.memberFirstName.localeCompare(b.memberFirstName, 'pl');
      } else {
        comparison = String(a[sortField]).localeCompare(
          String(b[sortField]),
          'pl',
          { numeric: true }
        );
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [
    h.assignments,
    activeOnly,
    filters,
    itemsById,
    membersById,
    categoriesById,
    sortField,
    sortDirection,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(displayAssignments.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  const visibleAssignments = displayAssignments.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  useEffect(() => {
    setPage(1);
  }, [filters, activeOnly, pageSize, sortField, sortDirection]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const updateFilters = (values: Partial<EquipmentAssignmentFilters>) => {
    setFilters((current) => ({
      ...current,
      ...values,
    }));
  };

  const resetFilters = () => {
    setFilters({
      ...DEFAULT_EQUIPMENT_ASSIGNMENT_FILTERS,
    });

    setActiveOnly(true);
    setPage(1);
  };

  const changeSort = (field: SortField) => {
    if (field === sortField) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'issueDate' ? 'desc' : 'asc');
    }
  };

  const renderSort = (field: SortField, label: string) => (
    <button
      type="button"
      className={[
        'equipment-assigned-sort',
        sortField === field ? 'is-active' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={() => changeSort(field)}
    >
      {label}

      <span>
        {sortField === field ? (sortDirection === 'asc' ? '↑' : '↓') : '↕'}
      </span>
    </button>
  );

  return (
    <section className="equipment-assigned">
      <header className="equipment-assigned-header">
        <div className="equipment-assigned-heading">
          <div className="equipment-assigned-heading-icon">
            <PackageCheck size={22} />
          </div>

          <div>
            <h2>Wydane wyposażenie</h2>

            <p>
              Ewidencja poszczególnych wydań, zwrotów i rozliczeń wyposażenia.
            </p>
          </div>
        </div>

        {h.canAssign && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => h.startAssign()}
            disabled={
              h.busy ||
              !h.membersReady ||
              h.activeMembers.length === 0 ||
              h.activeItems.length === 0
            }
          >
            <PackagePlus size={17} />
            Wydaj wyposażenie
          </button>
        )}
      </header>

      <div className="equipment-assigned-view-switch">
        <button
          type="button"
          className={activeOnly ? 'is-active' : ''}
          onClick={() => {
            setActiveOnly(true);
            updateFilters({ status: 'all' });
          }}
          aria-pressed={activeOnly}
        >
          <PackageCheck size={16} />
          Aktualne wydania
        </button>

        <button
          type="button"
          className={!activeOnly ? 'is-active' : ''}
          onClick={() => setActiveOnly(false)}
          aria-pressed={!activeOnly}
        >
          <ClipboardList size={16} />
          Wszystkie wydania
        </button>
      </div>

      <div className="equipment-assigned-toolbar">
        <div className="equipment-assigned-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Szukaj członka lub wyposażenia..."
            aria-label="Szukaj wydania"
            value={filters.search}
            onChange={(event) =>
              updateFilters({
                search: event.target.value,
              })
            }
          />

          {filters.search && (
            <button
              type="button"
              onClick={() => updateFilters({ search: '' })}
              aria-label="Wyczyść wyszukiwanie"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="equipment-assigned-toolbar-actions">
          <button
            type="button"
            className={[
              'btn btn-secondary',
              filtersOpen ? 'is-filter-active' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => setFiltersOpen((current) => !current)}
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal size={16} />
            Filtry
            {activeFilterCount > 0 && (
              <span className="equipment-assigned-filter-count">
                {activeFilterCount}
              </span>
            )}
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetFilters}
            >
              <RotateCcw size={15} />
              Wyczyść
            </button>
          )}
        </div>
      </div>

      {filtersOpen && (
        <div className="equipment-assigned-filters">
          {h.canReadMembers && (
            <FilterSelect
              label="Członek jednostki"
              value={filters.memberId}
              options={memberOptions}
              onChange={(value) => updateFilters({ memberId: value })}
            />
          )}

          <FilterSelect
            label="Grupa"
            value={filters.accountType}
            options={EQUIPMENT_MEMBER_TYPE_OPTIONS}
            onChange={(value) =>
              updateFilters({
                accountType: value as EquipmentAssignmentFilters['accountType'],
              })
            }
          />

          <FilterSelect
            label="Kategoria"
            value={filters.categoryId}
            options={categoryOptions}
            onChange={(value) =>
              updateFilters({
                categoryId: value,
                itemId: 'all',
                variantId: 'all',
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
                variantId: 'all',
              })
            }
          />

          <FilterSelect
            label="Rozmiar / wariant"
            value={filters.variantId}
            options={variantOptions}
            disabled={!selectedItem?.hasVariants}
            onChange={(value) => updateFilters({ variantId: value })}
          />

          <FilterSelect
            label="Status wydania"
            value={filters.status}
            options={
              activeOnly
                ? EQUIPMENT_ASSIGNMENT_STATUS_OPTIONS.filter(
                    (option) =>
                      option.value === 'all' ||
                      option.value === 'assigned' ||
                      option.value === 'pending_return'
                  )
                : EQUIPMENT_ASSIGNMENT_STATUS_OPTIONS
            }
            onChange={(value) =>
              updateFilters({
                status: value as EquipmentAssignmentFilters['status'],
              })
            }
          />

          <FilterSelect
            label="Stan wyposażenia"
            value={filters.condition}
            options={conditionOptions}
            onChange={(value) =>
              updateFilters({
                condition: value as EquipmentAssignmentFilters['condition'],
              })
            }
          />

          <label className="equipment-assigned-filter">
            <span>Data wydania od</span>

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

          <label className="equipment-assigned-filter">
            <span>Data wydania do</span>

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

      <div className="equipment-assigned-results">
        <span>
          Liczba wydań: <strong>{displayAssignments.length}</strong>
        </span>

        <label>
          <span>Na stronie</span>

          <select
            value={pageSize}
            onChange={(event) => setPageSize(Number(event.target.value))}
          >
            {[10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visibleAssignments.length === 0 ? (
        <div className="equipment-assigned-empty">
          <div className="equipment-assigned-empty-icon">
            {activeFilterCount > 0 ? (
              <FilterX size={31} />
            ) : (
              <Package size={31} />
            )}
          </div>

          <h3>
            {activeFilterCount > 0
              ? 'Nie znaleziono wydań'
              : 'Brak wydanego wyposażenia'}
          </h3>

          <p>
            {activeFilterCount > 0
              ? 'Zmień kryteria wyszukiwania lub wyczyść filtry.'
              : 'Wydania wyposażenia pojawią się tutaj po wprowadzeniu ich do ewidencji.'}
          </p>

          {activeFilterCount > 0 ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetFilters}
            >
              <RotateCcw size={16} />
              Wyczyść filtry
            </button>
          ) : (
            h.canAssign && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => h.startAssign()}
                disabled={
                  h.busy ||
                  !h.membersReady ||
                  h.activeMembers.length === 0 ||
                  h.activeItems.length === 0
                }
              >
                <PackagePlus size={17} />
                Wydaj wyposażenie
              </button>
            )
          )}
        </div>
      ) : (
        <div className="equipment-assigned-table-wrapper">
          <table className="equipment-assigned-table">
            <thead>
              <tr>
                <th>{renderSort('memberName', 'Członek')}</th>

                <th>{renderSort('itemName', 'Wyposażenie')}</th>

                <th>{renderSort('categoryName', 'Kategoria')}</th>

                <th>{renderSort('quantity', 'Ilość')}</th>

                <th>Stan</th>

                <th>{renderSort('issueDate', 'Data wydania')}</th>

                <th>{renderSort('status', 'Status')}</th>

                <th className="equipment-assigned-actions-heading">Akcje</th>
              </tr>
            </thead>

            <tbody>
              {visibleAssignments.map((assignment) => {
                const active = isActiveEquipmentAssignment(assignment);

                const member = membersById.get(assignment.memberId);

                return (
                  <tr
                    key={assignment.id}
                    className={
                      h.selectedAssignment?.id === assignment.id
                        ? 'is-selected'
                        : undefined
                    }
                  >
                    <td>
                      <button
                        type="button"
                        className="equipment-assigned-member-cell"
                        onClick={() => h.showAssignment(assignment.id)}
                        disabled={h.busy}
                      >
                        <div className="equipment-assigned-member-avatar">
                          {member?.photoURL ? (
                            <img
                              src={member.photoURL}
                              alt={assignment.memberName}
                            />
                          ) : (
                            `${assignment.memberFirstName.charAt(
                              0
                            )}${assignment.memberLastName.charAt(
                              0
                            )}`.toUpperCase()
                          )}
                        </div>

                        <div className="equipment-assigned-cell-text">
                          <strong>{assignment.memberName}</strong>

                          <span>
                            {
                              EQUIPMENT_MEMBER_TYPE_LABELS[
                                assignment.memberAccountType
                              ]
                            }
                          </span>
                        </div>
                      </button>
                    </td>

                    <td>
                      <div className="equipment-assigned-cell-text">
                        <strong>{assignment.itemName}</strong>

                        {(assignment.variantName || assignment.size) && (
                          <span>
                            {[assignment.variantName, assignment.size]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}

                        {assignment.serialNumber && (
                          <span>Nr: {assignment.serialNumber}</span>
                        )}
                      </div>
                    </td>

                    <td>{assignment.categoryName}</td>

                    <td>
                      <div className="equipment-assigned-cell-text">
                        <strong className="equipment-assigned-table-quantity">
                          {assignment.quantity}{' '}
                          {EQUIPMENT_UNIT_SHORT_LABELS[assignment.unit]}
                        </strong>

                        {assignment.originalQuantity !==
                          assignment.quantity && (
                          <span>
                            Wydano: {assignment.originalQuantity}{' '}
                            {EQUIPMENT_UNIT_SHORT_LABELS[assignment.unit]}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <ConditionBadge condition={assignment.condition} />
                    </td>

                    <td>
                      <span className="equipment-assigned-date">
                        <CalendarDays size={14} />

                        {formatEquipmentDate(assignment.issueDate)}
                      </span>
                    </td>

                    <td>
                      <StatusBadge status={assignment.status} />
                    </td>

                    <td>
                      <div className="equipment-assigned-row-actions">
                        {active && h.canReturn && (
                          <button
                            type="button"
                            className="equipment-assigned-icon-button"
                            onClick={() => h.startReturn(assignment.id)}
                            disabled={h.busy}
                            title="Przyjmij zwrot"
                            aria-label="Przyjmij zwrot"
                          >
                            <PackageMinus size={17} />
                          </button>
                        )}

                        {active && h.canEdit && (
                          <button
                            type="button"
                            className="equipment-assigned-icon-button"
                            onClick={() => h.startEditAssignment(assignment.id)}
                            disabled={h.busy}
                            title="Edytuj wydanie"
                            aria-label="Edytuj wydanie"
                          >
                            <Pencil size={16} />
                          </button>
                        )}

                        <button
                          type="button"
                          className="equipment-assigned-icon-button"
                          onClick={() => h.showAssignment(assignment.id)}
                          disabled={h.busy}
                          title="Szczegóły wydania"
                          aria-label="Szczegóły wydania"
                        >
                          <ChevronRight size={19} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {displayAssignments.length > 0 && (
        <footer className="equipment-assigned-pagination">
          <span>
            {(currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, displayAssignments.length)} z{' '}
            {displayAssignments.length} wydań
          </span>

          <div className="equipment-assigned-pagination-buttons">
            <button
              type="button"
              onClick={() => setPage(1)}
              disabled={currentPage === 1}
              aria-label="Pierwsza strona"
            >
              <ChevronsLeft size={17} />
            </button>

            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={currentPage === 1}
              aria-label="Poprzednia strona"
            >
              <ChevronLeft size={17} />
            </button>

            <span>
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              disabled={currentPage === totalPages}
              aria-label="Następna strona"
            >
              <ChevronRight size={17} />
            </button>

            <button
              type="button"
              onClick={() => setPage(totalPages)}
              disabled={currentPage === totalPages}
              aria-label="Ostatnia strona"
            >
              <ChevronsRight size={17} />
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}

export default function EquipmentAssigned({ h, panel = false }: Props) {
  if (panel) {
    if (!h.selectedAssignment) {
      return (
        <div className="equipment-assigned-empty">
          <Package size={32} />
          <h3>Nie wybrano wydania</h3>
          <p>Wybierz wydanie wyposażenia z listy.</p>
        </div>
      );
    }

    return (
      <AssignmentDetails
        key={h.selectedAssignment.id}
        h={h}
        assignment={h.selectedAssignment}
      />
    );
  }

  return <AssignedList h={h} />;
}

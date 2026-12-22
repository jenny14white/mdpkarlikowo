import EquipmentWarehouse from './EquipmentWarehouse';
import { useState } from 'react';
import { Dropdown } from '../../components/Dropdown';
import {
  ArrowLeft,
  ArrowRight,
  Package,
  PackagePlus,
  Warehouse,
  Users,
  Pencil,
  RefreshCw,
  Download,
  Search,
  ChevronDown,
  ChevronUp,
  X,
  Info,
  AlertCircle,
  Loader2,
  Trash2,
  RotateCcw,
  ArrowLeftRight,
  CheckCircle2,
  History,
} from 'lucide-react';
import {
  useEquipment,
  type UseEquipmentReturn,
} from '../../hooks/useEquipment';
import {
  EQUIPMENT_MEMBER_TYPE_LABELS,
  EQUIPMENT_CONDITION_LABELS,
  EQUIPMENT_CONDITION_OPTIONS,
  EQUIPMENT_UNIT_OPTIONS,
  formatEquipmentQuantity,
  formatEquipmentDate,
  normalizeEquipmentSearch,
  equipmentAssignmentToForm,
  type EquipmentAssignment,
  warehouseRows,
  stockSize,
  type EquipmentEditAssignmentValues,
  type EquipmentMemberType,
} from '../../types/equipment';
import EquipmentAssignForm from './EquipmentAssignForm';
import EquipmentExport from './EquipmentExport';
import './Equipment.css';

// Etykiety operacji magazynowych zdefiniowane lokalnie, aby Equipment.tsx
// nie wymagał eksportu EQUIPMENT_OPERATION_LABELS z types/equipment.ts.
const EQUIPMENT_OPERATION_LABELS: Record<string, string> = {
  receipt: 'Przyjęcie na stan',
  issue: 'Wydanie członkowi',
  return: 'Zwrot do magazynu',
  exchange: 'Wymiana rozmiaru',
  transfer: 'Przekazanie między członkami',
  correction: 'Korekta stanu',
  withdrawal: 'Wycofanie z użytkowania',
  create: 'Dodanie wyposażenia',
  update: 'Aktualizacja wyposażenia',
  withdraw: 'Wycofanie wyposażenia',
};

type View = 'home' | 'members' | 'add' | 'edit' | 'warehouse' | 'history';
type Props = { h: UseEquipmentReturn };
const titles: Record<View, string> = {
  home: 'Wyposażenie',
  members: 'Wyposażenie członków jednostki',
  add: 'Dodaj wyposażenie',
  edit: 'Edycja, wymiany i zwroty',
  warehouse: 'Magazyn',
  history: 'Historia operacji',
};
const descriptions: Record<View, string> = {
  home: 'Zarządzaj ewidencją wyposażenia członków jednostki.',
  members: 'Sprawdzaj i filtruj wyposażenie członków.',
  add: 'Przypisz wyposażenie wybranemu członkowi.',
  edit: 'Wybierz członka, aby wymienić rozmiar, przyjąć zwrot lub edytować wpis.',
  warehouse: 'Przeglądaj stany magazynowe jednostki.',
  history: 'Pełna historia przyjęć, wydań, zwrotów i przekazań.',
};

function State({
  title,
  description,
  loading = false,
}: {
  title: string;
  description: string;
  loading?: boolean;
}) {
  return (
    <div className="equipment-state">
      <div className="equipment-state-icon">
        {loading ? (
          <Loader2 className="equipment-spin" size={28} />
        ) : (
          <Package size={28} />
        )}
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

function Home({ h, navigate }: Props & { navigate: (view: View) => void }) {
  const cards = [
    {
      id: 'members' as const,
      title: 'Sprawdź wyposażenie członków',
      description: 'Przeglądaj i filtruj wyposażenie jednostki.',
      icon: Users,
      visible: h.canReadMembers,
    },
    {
      id: 'add' as const,
      title: 'Dodaj wyposażenie',
      description: 'Przypisz wyposażenie członkowi jednostki.',
      icon: PackagePlus,
      visible: h.canAssign,
    },
    {
      id: 'edit' as const,
      title: 'Edycja, wymiany i zwroty',
      description: 'Wymień rozmiar, przyjmij zwrot lub zmień wpis.',
      icon: Pencil,
      visible: h.canReadMembers && (h.canEdit || h.canDelete || h.canReturn),
    },
    {
      id: 'warehouse' as const,
      title: 'Magazyn',
      description: 'Przeglądaj stany magazynowe jednostki.',
      icon: Warehouse,
      visible: h.canViewStock,
    },
    {
      id: 'history' as const,
      title: 'Historia operacji',
      description: 'Przeglądaj pełną historię magazynu.',
      icon: History,
      visible: h.canViewHistory,
    },
  ];
  return (
    <div className="equipment-home-actions">
      {cards
        .filter((card) => card.visible)
        .map((card) => (
          <button
            key={card.id}
            type="button"
            className={`equipment-action-card${
              card.id === 'add' ? ' is-primary' : ''
            }`}
            onClick={() => navigate(card.id)}
          >
            <span className="equipment-action-icon">
              <card.icon size={23} />
            </span>
            <span className="equipment-action-text">
              <strong>{card.title}</strong>
              <span>{card.description}</span>
            </span>
            <ArrowRight size={17} />
          </button>
        ))}
    </div>
  );
}

function Members({ h }: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const f = h.memberFilters;
  const toggleItem = (name: string) => {
    const itemNames = f.itemNames.includes(name)
      ? f.itemNames.filter((item) => item !== name)
      : [...f.itemNames, name];
    h.updateMemberFilters({
      itemNames,
      possession: itemNames.length ? 'has' : 'all',
    });
  };
  return (
    <section className="equipment-overview-card">
      <div className="equipment-overview-header">
        <div>
          <h2>Członkowie jednostki</h2>
          <p>Wyszukaj członka lub wybierz wyposażenie.</p>
        </div>
      </div>
      <div className="equipment-overview-filters">
        <div className="equipment-overview-search">
          <Search size={18} />
          <input
            type="search"
            value={f.search}
            onChange={(e) => h.updateMemberFilters({ search: e.target.value })}
            placeholder="Szukaj po imieniu lub nazwisku..."
            aria-label="Szukaj członka"
          />
        </div>
        <Dropdown
          label="Grupa członków"
          value={f.accountType}
          options={[
            { value: 'all', label: 'Wszystkie grupy' },
            ...Object.entries(EQUIPMENT_MEMBER_TYPE_LABELS).map(
              ([value, label]) => ({ value, label }),
            ),
          ]}
          onChange={(value) =>
            h.updateMemberFilters({
              accountType: value as EquipmentMemberType | 'all',
            })
          }
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setFiltersOpen(!filtersOpen)}
          aria-expanded={filtersOpen}
        >
          <Package size={17} /> Wyposażenie{' '}
          {f.itemNames.length > 0 && `(${f.itemNames.length})`}
          {filtersOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>
      {filtersOpen && (
        <div className="equipment-multi-filter">
          <div className="equipment-multi-filter-header">
            <strong>Wybierz wyposażenie</strong>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                h.updateMemberFilters({ itemNames: [], possession: 'all' })
              }
            >
              Wyczyść wybór
            </button>
          </div>
          <div className="equipment-multi-filter-options">
            {h.itemNames.map((name) => (
              <label key={name} className="equipment-multi-filter-option">
                <input
                  type="checkbox"
                  checked={f.itemNames.includes(name)}
                  onChange={() => toggleItem(name)}
                />
                {name}
              </label>
            ))}
            {!h.itemNames.length && <p>Nie dodano jeszcze wyposażenia.</p>}
          </div>
          {f.itemNames.length > 1 && (
            <div className="equipment-filter-mode">
              <label>
                <input
                  type="radio"
                  name="equipment-match"
                  checked={f.matchMode === 'all'}
                  onChange={() => h.updateMemberFilters({ matchMode: 'all' })}
                />{' '}
                Posiada wszystkie zaznaczone przedmioty
              </label>
              <label>
                <input
                  type="radio"
                  name="equipment-match"
                  checked={f.matchMode === 'any'}
                  onChange={() => h.updateMemberFilters({ matchMode: 'any' })}
                />{' '}
                Posiada przynajmniej jeden przedmiot
              </label>
            </div>
          )}
        </div>
      )}
      <div className="equipment-selected-filters">
        {f.itemNames.map((name) => (
          <button
            key={name}
            type="button"
            className="equipment-filter-chip"
            onClick={() => toggleItem(name)}
          >
            {name}
            <X size={14} />
          </button>
        ))}
      </div>
      {(f.search || f.accountType !== 'all' || f.itemNames.length > 0) && (
        <button
          type="button"
          className="btn btn-secondary equipment-reset-filters"
          onClick={h.resetMemberFilters}
        >
          <X size={15} /> Wyczyść filtry
        </button>
      )}
      <div className="equipment-overview-list">
        {!h.filteredMembers.length && (
          <State
            title="Nie znaleziono członków"
            description="Zmień wyszukiwanie lub filtry."
          />
        )}
        {h.filteredMembers.map((member) => {
          const open = expanded.includes(member.id);
          const items = h
            .getMemberAssignments(member.id)
            .filter(
              (a) =>
                !f.itemNames.length ||
                f.itemNames.some(
                  (name) =>
                    normalizeEquipmentSearch(name) ===
                    normalizeEquipmentSearch(a.itemName),
                ),
            );
          const grouped = new Map<string, EquipmentAssignment>();
          items.forEach((a) => {
            const key = JSON.stringify([
              normalizeEquipmentSearch(a.itemName),
              a.size,
              a.unit,
            ]);
            const previous = grouped.get(key);
            grouped.set(
              key,
              previous
                ? { ...previous, quantity: previous.quantity + a.quantity }
                : { ...a },
            );
          });
          return (
            <div
              key={member.id}
              className={`equipment-overview-member${
                open ? ' is-expanded' : ''
              }`}
            >
              <div className="equipment-overview-member-row">
                <button
                  type="button"
                  className="equipment-overview-member-toggle"
                  aria-expanded={open}
                  onClick={() =>
                    setExpanded((current) =>
                      open
                        ? current.filter((id) => id !== member.id)
                        : [...current, member.id],
                    )
                  }
                >
                  <span className="equipment-overview-avatar">
                    {member.photoURL ? (
                      <img src={member.photoURL} alt="" />
                    ) : (
                      <Users size={20} />
                    )}
                  </span>
                  <span className="equipment-overview-member-name">
                    <strong>
                      {member.firstName} {member.lastName}
                    </strong>
                    <small>
                      {EQUIPMENT_MEMBER_TYPE_LABELS[member.accountType]}
                    </small>
                  </span>
                  {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {h.canExport && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => h.openExport('member', member.id)}
                    aria-label="Eksportuj wyposażenie członka"
                  >
                    <Download size={16} />
                  </button>
                )}
              </div>
              {open && (
                <div className="equipment-overview-member-items">
                  {!grouped.size && <p>Brak przypisanego wyposażenia.</p>}
                  {Array.from(grouped.entries()).map(([key, a]) => (
                    <div key={key} className="equipment-overview-item-row">
                      <Package size={17} />
                      <span>
                        {a.itemName}
                        {a.size && <small> · {a.size}</small>}
                      </span>
                      <strong>
                        {formatEquipmentQuantity(a.quantity, a.unit)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="equipment-overview-footer">
        Wyświetlono członków: {h.filteredMembers.length} z {h.members.length}
      </div>
    </section>
  );
}

function HistoryView({ h }: Props) {
  const [query, setQuery] = useState('');
  const operations = (h.operations ?? []).filter((operation) => {
    const haystack = [
      operation.stockItemName,
      operation.previousSize,
      operation.size,
      operation.fromMemberName ?? '',
      operation.toMemberName ?? '',
      operation.createdByName,
      operation.notes,
      EQUIPMENT_OPERATION_LABELS[operation.type],
    ]
      .join(' ')
      .toLocaleLowerCase('pl');
    return haystack.includes(query.trim().toLocaleLowerCase('pl'));
  });

  return (
    <section className="equipment-overview-card">
      <div className="equipment-overview-header">
        <div>
          <h2>Historia magazynu</h2>
          <p>
            Rejestr operacji wraz z osobą wykonującą i szczegółami przekazania.
          </p>
        </div>
      </div>
      <div className="equipment-overview-search">
        <Search size={18} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Szukaj po przedmiocie, członku lub wykonawcy..."
          aria-label="Szukaj w historii operacji"
        />
      </div>
      {h.operationsError ? (
        <div className="equipment-inline-info" role="alert">
          <AlertCircle size={18} /> {h.operationsError}
        </div>
      ) : !operations.length ? (
        <State
          title="Brak operacji"
          description={
            query
              ? 'Nie znaleziono operacji pasujących do wyszukiwania.'
              : 'Operacje magazynowe pojawią się tutaj po ich zarejestrowaniu.'
          }
        />
      ) : (
        <div className="equipment-overview-list">
          {operations.map((operation) => (
            <article key={operation.id} className="equipment-overview-member">
              <div className="equipment-overview-member-row">
                <span className="equipment-overview-avatar">
                  <History size={19} />
                </span>
                <span className="equipment-overview-member-name">
                  <strong>
                    {EQUIPMENT_OPERATION_LABELS[operation.type]} ·{' '}
                    {operation.stockItemName}
                    {operation.previousSize
                      ? ' · ' + operation.previousSize + ' → ' + operation.size
                      : operation.size && ' · ' + operation.size}
                  </strong>
                  <small>
                    {formatEquipmentDate(operation.operationDate)} ·{' '}
                    {operation.createdByName || 'Nieznany wykonawca'}
                  </small>
                </span>
                <strong>{operation.quantity} szt.</strong>
              </div>
              <div className="equipment-overview-member-items">
                <div className="equipment-overview-item-row">
                  <span>Wydający / zwracający</span>
                  <strong>{operation.fromMemberName || 'Magazyn'}</strong>
                </div>
                <div className="equipment-overview-item-row">
                  <span>Odbiorca</span>
                  <strong>{operation.toMemberName || 'Magazyn'}</strong>
                </div>
                <div className="equipment-overview-item-row">
                  <span>Stan przedmiotu</span>
                  <strong>
                    {EQUIPMENT_CONDITION_LABELS[operation.condition]}
                  </strong>
                </div>
                {operation.plannedReturnDate && (
                  <div className="equipment-overview-item-row">
                    <span>Planowany zwrot</span>
                    <strong>
                      {formatEquipmentDate(operation.plannedReturnDate)}
                    </strong>
                  </div>
                )}
                {operation.actualReturnDate && (
                  <div className="equipment-overview-item-row">
                    <span>Data zwrotu</span>
                    <strong>
                      {formatEquipmentDate(operation.actualReturnDate)}
                    </strong>
                  </div>
                )}
                {operation.notes && (
                  <p className="equipment-inline-info">{operation.notes}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="equipment-overview-footer">
        Liczba operacji: {operations.length}
      </div>
    </section>
  );
}

function MemberSelect({
  h,
  id,
  onChange,
  activeOnly = false,
}: Props & {
  id: string;
  onChange: (id: string) => void;
  activeOnly?: boolean;
}) {
  return (
    <div className="equipment-member-select">
      <Dropdown
        label="Członek jednostki"
        value={id}
        disabled={h.busy}
        options={[
          { value: '', label: 'Wybierz członka jednostki' },
          ...(activeOnly ? h.activeMembers : h.members).map((member) => ({
            value: member.id,
            label: `${member.firstName} ${member.lastName} — ${
              EQUIPMENT_MEMBER_TYPE_LABELS[member.accountType]
            }`,
          })),
        ]}
        onChange={onChange}
      />
    </div>
  );
}

function Add({ h }: Props) {
  const [id, setId] = useState('');
  return (
    <section className="equipment-overview-card">
      <div className="equipment-overview-header">
        <div>
          <h2>Dodaj wyposażenie członkowi</h2>
          <p>Wybierz osobę i uzupełnij dane przedmiotu.</p>
        </div>
      </div>
      <MemberSelect
        h={h}
        id={id}
        activeOnly
        onChange={(value) => {
          setId(value);
          if (value) h.startAssign(value);
          else h.closePanel();
        }}
      />
      {!id ? (
        <div className="equipment-inline-info">
          <Info size={18} /> Wybierz członka, aby wyświetlić formularz.
        </div>
      ) : h.panelMode === 'assign' ? (
        <div className="equipment-inline-form">
          <EquipmentAssignForm key={id} h={h} />
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-primary"
          disabled={h.busy}
          onClick={() => h.startAssign(id)}
        >
          <PackagePlus size={18} /> Dodaj kolejną pozycję
        </button>
      )}
    </section>
  );
}

type Field = keyof EquipmentEditAssignmentValues;
const fields: { key: Field; label: string }[] = [
  { key: 'itemName', label: 'Nazwa wyposażenia' },
  { key: 'size', label: 'Rozmiar' },
  { key: 'quantity', label: 'Ilość' },
  { key: 'unit', label: 'Jednostka' },
  { key: 'condition', label: 'Stan techniczny' },
  { key: 'issueDate', label: 'Data wydania' },
  { key: 'notes', label: 'Uwagi' },
];

function SizeExchange({
  h,
  a,
  close,
}: Props & { a: EquipmentAssignment; close: () => void }) {
  const [target, select] = useState('');
  const item = h.stock.find(
    (item) => item.id === a.stockItemId && item.status === 'active',
  );
  const sizes = item ? warehouseRows([item])[0]?.sizes : undefined;
  const options = Array.from(sizes ?? [])
    .filter(([size]) => size !== a.size)
    .map(([size, n]) => {
      const limit =
        item?.variants
          .filter((v) => v.unit === 'piece' && stockSize(v.size) === size)
          .map((v) => v.availableQuantity)
          .sort((a, b) => b - a)
          .slice(0, 4)
          .reduce((sum, q) => sum + q, 0) ?? 0;
      return { size, n, available: limit >= a.quantity };
    });
  const chosen = options.find((opt) => opt.size === target && opt.available);
  const blocked = h.busy || h.stockLoading || !!h.stockError;
  const old = sizes?.get(a.size) ?? 0;
  return (
    <>
      <div className="eq-exchange">
        <strong>
          {a.itemName} · {a.quantity} szt. · rozmiar {a.size}
        </strong>
        <label>
          Nowy rozmiar
          <select
            autoFocus
            className="equipment-select"
            disabled={blocked || !options.some((o) => o.available)}
            value={chosen?.size ?? ''}
            onChange={(event) => {
              h.clearFormErrors();
              select(event.target.value);
            }}
          >
            <option value="">Wybierz rozmiar</option>
            {options.map((o) => (
              <option key={o.size} value={o.size} disabled={!o.available}>
                {o.size} · {o.n} szt.{!o.available ? ' · niedostępny' : ''}
              </option>
            ))}
          </select>
        </label>
        <div role="status">
          {h.stockError ||
            (h.stockLoading ? (
              'Ładowanie magazynu…'
            ) : !options.some((o) => o.available) ? (
              'Brak innego rozmiaru w wystarczającej liczbie sztuk.'
            ) : chosen ? (
              <div className="eq-exchange-preview">
                <span>
                  Magazyn · {a.size}
                  <strong>
                    {old} → {old + a.quantity} szt.
                  </strong>
                </span>
                <span>
                  Magazyn · {chosen.size}
                  <strong>
                    {chosen.n} → {chosen.n - a.quantity} szt.
                  </strong>
                </span>
                <span>
                  U członka
                  <strong>
                    {a.size} → {chosen.size} · {a.quantity} szt.
                  </strong>
                </span>
              </div>
            ) : (
              'Wymiana obejmuje wszystkie sztuki pozostałe na tym wydaniu.'
            ))}
        </div>
      </div>
      <button
        type="button"
        className="btn btn-primary"
        disabled={blocked || !chosen}
        onClick={async () => {
          if (chosen && (await h.exchangeSize(a, chosen.size))) close();
        }}
      >
        Potwierdź wymianę
      </button>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={h.busy}
        onClick={close}
      >
        Anuluj
      </button>
    </>
  );
}
function EditCard({ h, a }: Props & { a: EquipmentAssignment }) {
  const [field, setField] = useState<Field | null>(null);
  const [value, setValue] = useState('');
  const [exchange, setExchange] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [amount, setAmount] = useState('1');
  const count = Number(amount);
  const invalid =
    !!a.stockItemId &&
    (!Number.isSafeInteger(count) || count < 1 || count > a.quantity);

  const save = async () => {
    if (!field) return;
    const values = {
      ...equipmentAssignmentToForm(a),
      [field]: field === 'quantity' ? Number(value) : value,
    } as EquipmentEditAssignmentValues;
    if (await h.submitAssignmentEdit(a.id, values)) setField(null);
  };
  return (
    <article className="equipment-edit-card">
      <div className="equipment-edit-card-header">
        <Package size={21} />
        <div>
          <h3>
            {a.itemName} · {a.stockItemId ? 'Z magazynu' : 'Wpis ręczny'}
          </h3>
          <p>{formatEquipmentQuantity(a.quantity, a.unit)}</p>
        </div>
      </div>
      <div className="equipment-edit-fields">
        {fields.map(({ key, label }) => {
          const editable =
            h.canEdit &&
            (!a.stockItemId || key === 'condition' || key === 'notes');
          const display =
            key === 'condition'
              ? EQUIPMENT_CONDITION_LABELS[a.condition]
              : key === 'unit'
                ? EQUIPMENT_UNIT_OPTIONS.find((o) => o.value === a.unit)?.label
                : key === 'issueDate'
                  ? formatEquipmentDate(a.issueDate)
                  : a[key];
          return field === key ? (
            <div key={key} className="equipment-edit-field">
              {key !== 'condition' && key !== 'unit' && <label>{label}</label>}
              {key === 'condition' || key === 'unit' ? (
                <Dropdown
                  label={label}
                  value={value}
                  onChange={setValue}
                  disabled={h.busy}
                  options={[
                    ...(key === 'condition'
                      ? EQUIPMENT_CONDITION_OPTIONS
                      : EQUIPMENT_UNIT_OPTIONS),
                  ]}
                />
              ) : key === 'notes' ? (
                <textarea
                  aria-label={label}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  disabled={h.busy}
                />
              ) : (
                <input
                  aria-label={label}
                  type={
                    key === 'quantity'
                      ? 'number'
                      : key === 'issueDate'
                        ? 'date'
                        : 'text'
                  }
                  min={key === 'quantity' ? 1 : undefined}
                  step={key === 'quantity' ? 1 : undefined}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  disabled={h.busy}
                />
              )}
              <div className="equipment-edit-card-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={h.busy}
                  onClick={save}
                >
                  Zapisz
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={h.busy}
                  onClick={() => {
                    setField(null);
                    h.clearFormErrors();
                  }}
                >
                  Anuluj
                </button>
              </div>
            </div>
          ) : (
            <button
              key={key}
              type="button"
              className="equipment-edit-field is-editable"
              disabled={!editable || h.busy || confirm || exchange}
              onClick={() => {
                h.clearFormErrors();
                setValue(String(a[key]));
                setField(key);
              }}
            >
              <span>{label}</span>
              <strong>{display || 'Nie podano'}</strong>
              {editable && <Pencil size={15} />}
            </button>
          );
        })}
      </div>
      {(a.stockItemId ? h.canReturn : h.canDelete) && (
        <div className="equipment-edit-card-actions">
          {exchange && a.stockItemId && h.canExchange ? (
            <SizeExchange
              h={h}
              a={a}
              close={() => {
                setExchange(false);
                h.clearFormErrors();
              }}
            />
          ) : confirm ? (
            <>
              {a.stockItemId ? (
                <div style={{ width: '100%', display: 'grid', gap: 10 }}>
                  <strong>
                    {a.itemName} · {a.size} · u członka: {a.quantity} szt.
                  </strong>
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <label>
                      Liczba zwracanych sztuk{' '}
                      <input
                        className="equipment-input"
                        style={{ width: 110 }}
                        type="number"
                        min={1}
                        max={a.quantity}
                        step={1}
                        value={amount}
                        disabled={h.busy}
                        aria-invalid={invalid}
                        onChange={(event) => setAmount(event.target.value)}
                      />
                    </label>
                    {a.quantity > 1 && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={h.busy}
                        onClick={() => setAmount(String(a.quantity))}
                      >
                        Wszystkie ({a.quantity})
                      </button>
                    )}
                  </div>
                  <span role="status">
                    {invalid
                      ? 'Wpisz całkowitą liczbę sztuk od 1 do ' +
                        a.quantity +
                        '.'
                      : 'Do magazynu wróci: ' +
                        count +
                        ' szt. · U członka pozostanie: ' +
                        (a.quantity - count) +
                        ' szt.'}
                  </span>
                </div>
              ) : (
                <span>Usunąć tę pozycję z ewidencji?</span>
              )}
              <button
                type="button"
                className={a.stockItemId ? 'btn btn-primary' : 'btn btn-danger'}
                disabled={h.busy || invalid}
                onClick={async () => {
                  if (
                    await h.removeAssignment(
                      a.id,
                      a.stockItemId ? count : undefined,
                    )
                  )
                    setConfirm(false);
                }}
              >
                {a.stockItemId ? 'Potwierdź zwrot' : 'Usuń'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.busy}
                onClick={() => setConfirm(false)}
              >
                Anuluj
              </button>
            </>
          ) : (
            <>
              {a.stockItemId && h.canExchange && (
                <button
                  type="button"
                  disabled={h.busy}
                  className="btn btn-secondary"
                  onClick={() => {
                    setField(null);
                    h.clearFormErrors();
                    setExchange(true);
                  }}
                >
                  <ArrowLeftRight size={16} /> Wymień rozmiar
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.busy}
                onClick={() => {
                  setAmount('1');
                  setField(null);
                  h.clearFormErrors();
                  setConfirm(true);
                }}
              >
                {a.stockItemId ? (
                  <>
                    <RotateCcw size={16} /> Zwróć do magazynu
                  </>
                ) : (
                  <>
                    <Trash2 size={16} /> Usuń wyposażenie
                  </>
                )}
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}

function Edit({ h }: Props) {
  const [id, setId] = useState('');
  const assignments = h.getMemberAssignments(id);
  return (
    <section className="equipment-overview-card">
      <div className="equipment-overview-header">
        <div>
          <h2>Edycja, wymiany i zwroty wyposażenia</h2>
          <p>Wybierz osobę, której wyposażenie chcesz zmienić.</p>
        </div>
      </div>
      <MemberSelect
        h={h}
        id={id}
        onChange={(value) => {
          h.closePanel();
          setId(value);
        }}
      />
      {id && (
        <>
          <div className="equipment-inline-info">
            <Info size={18} /> Możesz zwrócić część wyposażenia lub wszystkie
            sztuki z wydania. Wpisy ręczne nie zmieniają magazynu.
          </div>
          <div className="equipment-edit-list" key={id}>
            {assignments.map((a) => (
              <EditCard
                key={JSON.stringify([a.id, a.size, a.quantity])}
                h={h}
                a={a}
              />
            ))}
            {!assignments.length && (
              <State
                title="Brak wyposażenia"
                description="Wybrany członek nie posiada wyposażenia."
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default function Equipment() {
  const h = useEquipment();
  const [view, setView] = useState<View>('home');
  const navigate = (next: View) => {
    if (h.busy) return;
    h.closePanel();
    h.clearFormErrors();
    if (next !== 'home') h.changeTab(next);
    setView(next);
  };
  const allowed =
    view === 'home' ||
    (view === 'members' && h.canReadMembers) ||
    (view === 'add' && h.canAssign) ||
    (view === 'edit' &&
      h.canReadMembers &&
      (h.canEdit || h.canDelete || h.canReturn)) ||
    (view === 'warehouse' && h.canViewStock) ||
    (view === 'history' && h.canViewHistory);
  if (!h.ready)
    return (
      <div className="page-container equipment-page">
        <State
          title="Sprawdzanie dostępu"
          description="Trwa przygotowywanie sesji."
        />
      </div>
    );
  if (!h.canView)
    return (
      <div className="page-container equipment-page">
        <State
          title="Brak dostępu"
          description="Nie posiadasz uprawnień do modułu wyposażenia."
        />
      </div>
    );
  return (
    <div className={`page-container equipment-page equipment-page-${view}`}>
      <header className="equipment-header">
        <div className="equipment-header-main">
          {view !== 'home' && (
            <button
              type="button"
              className="btn btn-secondary equipment-back-button"
              disabled={h.busy}
              onClick={() => navigate('home')}
              aria-label="Wróć"
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <div className="equipment-header-text">
            <h1>{titles[view]}</h1>
            <p>{descriptions[view]}</p>
          </div>
        </div>
        <div className="equipment-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.refresh}
            disabled={h.busy || h.loading}
          >
            <RefreshCw
              size={17}
              className={h.loading ? 'equipment-spin' : undefined}
            />{' '}
            Odśwież
          </button>
          {view === 'members' && h.canExport && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy || !h.dataReady}
              onClick={() => h.openExport('members')}
            >
              <Download size={17} /> Eksportuj
            </button>
          )}
        </div>
      </header>
      {h.notice && (
        <div
          className={`equipment-notice equipment-notice-${h.notice.tone}`}
          role="status"
        >
          {h.notice.tone === 'success' ? (
            <CheckCircle2 size={20} />
          ) : (
            <Info size={20} />
          )}
          <span>{h.notice.message}</span>
          <button
            type="button"
            className="equipment-notice-close"
            onClick={h.clearNotice}
            aria-label="Zamknij"
          >
            <X size={17} />
          </button>
        </div>
      )}
      {h.formError && (
        <div className="equipment-notice equipment-notice-danger" role="alert">
          <AlertCircle size={20} />
          <span>{h.formError}</span>
          <button
            type="button"
            className="equipment-notice-close"
            onClick={h.clearFormErrors}
            aria-label="Zamknij"
          >
            <X size={17} />
          </button>
        </div>
      )}
      <main className="equipment-main">
        <section className="equipment-tab-content">
          {!allowed ? (
            <State
              title="Brak dostępu"
              description="Nie posiadasz wymaganych uprawnień."
            />
          ) : view === 'home' ? (
            <Home h={h} navigate={navigate} />
          ) : h.loading ||
            (view === 'warehouse' && h.stockLoading) ||
            (view === 'history' && h.operationsLoading) ? (
            <State
              title="Wczytywanie wyposażenia"
              description="Pobieranie danych."
              loading
            />
          ) : h.error || !h.dataReady ? (
            <State
              title="Dane niedostępne"
              description={h.error || 'Odśwież dane i spróbuj ponownie.'}
            />
          ) : view === 'members' ? (
            <Members h={h} />
          ) : view === 'add' ? (
            <Add h={h} />
          ) : view === 'edit' ? (
            <Edit h={h} />
          ) : view === 'warehouse' ? (
            <EquipmentWarehouse h={h} />
          ) : (
            <HistoryView h={h} />
          )}
        </section>
      </main>
      {h.canExport && h.exportOpen && <EquipmentExport h={h} />}
    </div>
  );
}

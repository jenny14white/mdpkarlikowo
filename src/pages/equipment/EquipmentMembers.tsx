import { useState } from 'react';
import { Dropdown } from '../../components/Dropdown';
import {
  Users,
  Package,
  Search,
  ChevronUp,
  ChevronDown,
  X,
  Download,
} from 'lucide-react';
import type { UseEquipmentReturn } from '../../hooks/useEquipment';
import {
  EQUIPMENT_MEMBER_TYPE_LABELS,
  normalizeEquipmentSearch,
  formatEquipmentQuantity,
  type EquipmentAssignment,
  type EquipmentMemberType,
} from '../../types/equipment';
import './Equipment.css';

type Props = { h: UseEquipmentReturn };

export default function EquipmentMembers({ h }: Props) {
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
              ([value, label]) => ({ value, label })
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
          <div className="equipment-state">
            <Package size={28} />
            <h3>Nie znaleziono członków</h3>
            <p>Zmień wyszukiwanie lub filtry.</p>
          </div>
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
                    normalizeEquipmentSearch(a.itemName)
                )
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
                : { ...a }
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
                        : [...current, member.id]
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

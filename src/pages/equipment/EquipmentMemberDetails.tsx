import { useState } from 'react';
import {
  UserRound,
  Package,
  PackagePlus,
  Download,
  Search,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { UseEquipmentReturn } from '../../hooks/useEquipment';
import {
  EQUIPMENT_MEMBER_TYPE_LABELS,
  EQUIPMENT_MEMBER_STATUS_LABELS,
  EQUIPMENT_CONDITION_LABELS,
  EQUIPMENT_CONDITION_COLORS,
  formatEquipmentQuantity,
  formatEquipmentDate,
  normalizeEquipmentSearch,
  getEquipmentMemberInitials,
  getEquipmentMemberName,
} from '../../types/equipment';
import './Equipment.css';

interface Props {
  h: UseEquipmentReturn;
}

export default function EquipmentMemberDetails({ h }: Props) {
  const [search, setSearch] = useState('');
  const [removeId, setRemoveId] = useState('');
  const member = h.selectedMember;
  if (!member)
    return (
      <div className="equipment-state">
        <UserRound size={32} />
        <h3>Nie wybrano członka</h3>
        <p>Wybierz osobę z listy członków.</p>
      </div>
    );
  const assignments = h
    .getMemberAssignments(member.id)
    .filter((a) =>
      normalizeEquipmentSearch(
        `${a.itemName} ${a.size} ${a.notes} ${
          EQUIPMENT_CONDITION_LABELS[a.condition]
        }`
      ).includes(normalizeEquipmentSearch(search))
    );
  return (
    <section className="equipment-overview-card">
      <div className="equipment-overview-member-row">
        <div className="equipment-overview-avatar">
          {member.photoURL ? (
            <img src={member.photoURL} alt="" />
          ) : (
            getEquipmentMemberInitials(member) || <UserRound size={20} />
          )}
        </div>
        <div className="equipment-overview-member-name">
          <strong>{getEquipmentMemberName(member)}</strong>
          <small>
            {EQUIPMENT_MEMBER_TYPE_LABELS[member.accountType]} ·{' '}
            {EQUIPMENT_MEMBER_STATUS_LABELS[member.status]}
          </small>
        </div>
      </div>
      <div className="equipment-header-actions">
        {h.canAssign && member.status === 'active' && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={h.busy || !h.dataReady}
            onClick={() => h.startAssign(member.id)}
          >
            <PackagePlus size={16} /> Dodaj wyposażenie
          </button>
        )}
        {h.canExport && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.busy || !h.dataReady}
            onClick={() => h.openExport('member', member.id)}
          >
            <Download size={16} /> Eksportuj
          </button>
        )}
      </div>
      <div className="equipment-overview-search">
        <Search size={17} />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Szukaj wyposażenia..."
          aria-label="Szukaj wyposażenia"
        />
      </div>
      {h.formError && (
        <div className="equipment-panel-error" role="alert">
          {h.formError}
        </div>
      )}
      <div className="equipment-edit-list">
        {!assignments.length && (
          <div className="equipment-state">
            <Package size={30} />
            <h3>
              {search ? 'Nie znaleziono wyposażenia' : 'Brak wyposażenia'}
            </h3>
          </div>
        )}
        {assignments.map((a) => (
          <article className="equipment-edit-card" key={a.id}>
            <header className="equipment-edit-card-header">
              <Package size={20} />
              <div>
                <h3>{a.itemName}</h3>
                <p>{formatEquipmentQuantity(a.quantity, a.unit)}</p>
              </div>
            </header>
            <div className="equipment-edit-fields">
              <div className="equipment-edit-field">
                <span>Rozmiar</span>
                <strong>{a.size || 'Nie podano'}</strong>
              </div>
              <div className="equipment-edit-field">
                <span>Stan techniczny</span>
                <strong
                  style={{ color: EQUIPMENT_CONDITION_COLORS[a.condition] }}
                >
                  {EQUIPMENT_CONDITION_LABELS[a.condition]}
                </strong>
              </div>
              <div className="equipment-edit-field">
                <span>Data wydania</span>
                <strong>{formatEquipmentDate(a.issueDate)}</strong>
              </div>
              <div className="equipment-edit-field">
                <span>Uwagi</span>
                <strong>{a.notes || 'Brak uwag'}</strong>
              </div>
            </div>
            <div className="equipment-edit-card-actions">
              {h.canEditAssignment(a) && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={h.busy}
                  onClick={() => h.startEditAssignment(a.id)}
                >
                  <Pencil size={15} /> Edytuj
                </button>
              )}
              {h.canDeleteAssignment(a) && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={h.busy}
                  onClick={() => setRemoveId(a.id)}
                >
                  <Trash2 size={15} /> Usuń
                </button>
              )}
            </div>
            {removeId === a.id && (
              <div className="equipment-card-content">
                <p>Czy usunąć {a.itemName} z ewidencji członka?</p>
                <div className="equipment-header-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={h.busy}
                    onClick={() => setRemoveId('')}
                  >
                    Anuluj
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={h.busy}
                    onClick={async () => {
                      if (await h.removeAssignment(a.id)) setRemoveId('');
                    }}
                  >
                    Usuń wyposażenie
                  </button>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

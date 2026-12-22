import { useState } from 'react';
import { Eye, RefreshCw } from 'lucide-react';
import { useMembers } from '../../hooks/useMembers';
import { Dropdown } from '../../components/Dropdown';
import {
  USER_STATUS_LABELS,
  USER_STATUS_COLORS,
  USER_ACCOUNT_TYPE_LABELS,
} from '../../types/user';
import { memberTypes, type MemberFilters } from '../../types/member';
import { MemberDetails } from './MemberDetails';
import { MembersExport } from './MembersExport';
import './Members.css';

export function Members() {
  const h = useMembers();

  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);

  const target = h.members.find((m) => m.id === selected);

  const pages = Math.max(1, Math.ceil(h.filtered.length / size));

  const current = Math.min(page, pages);

  const filter = (v: Partial<MemberFilters>) => {
    h.setFilters((f) => ({ ...f, ...v }));
    setPage(1);
  };

  if (h.loading) {
    return <div className="panel">Ładowanie członków...</div>;
  }

  if (!h.canView) {
    return (
      <div className="panel">
        Brak uprawnień do odczytu członków i użytkowników.
      </div>
    );
  }

  return (
    <div className="page-container members-page">
      <header className="page-header">
        <div>
          <h1>Członkowie</h1>

          <p className="page-description">Kartoteka druhów MDP i OSP</p>
        </div>

        <button type="button" className="btn btn-secondary" onClick={h.refresh}>
          <RefreshCw size={16} />
          Odśwież
        </button>
      </header>

      <div className="members-layout">
        <main className="members-main">
          <div className="members-tabs">
            {[
              {
                value: 'all',
                label: 'Wszyscy',
              },
              ...Object.entries(USER_STATUS_LABELS).map(([value, label]) => ({
                value,
                label,
              })),
            ].map((s) => (
              <button
                type="button"
                key={s.value}
                className={h.filters.status === s.value ? 'active' : ''}
                onClick={() =>
                  filter({
                    status: s.value as MemberFilters['status'],
                  })
                }
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="panel members-filters">
            <input
              className="form-input"
              aria-label="Szukaj członka"
              placeholder="Szukaj członka..."
              value={h.filters.search}
              onChange={(e) =>
                filter({
                  search: e.target.value,
                })
              }
            />

            <Dropdown
              label="Typ użytkownika"
              value={h.filters.type}
              options={memberTypes}
              onChange={(v) =>
                filter({
                  type: v as MemberFilters['type'],
                })
              }
            />

            <Dropdown
              label="Status"
              value={h.filters.status}
              options={[
                {
                  value: 'all',
                  label: 'Wszystkie',
                },
                ...Object.entries(USER_STATUS_LABELS).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
              onChange={(v) =>
                filter({
                  status: v as MemberFilters['status'],
                })
              }
            />
          </div>

          {h.canExport && !h.error && (
            <MembersExport
              members={h.filtered}
              allMembers={h.members}
              canSensitive={h.canSensitive}
            />
          )}

          <p className="members-count">Razem: {h.filtered.length} członków</p>

          {h.error && <p role="alert">{h.error}</p>}

          <div className="panel table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Imię i nazwisko</th>
                  <th>Typ użytkownika</th>
                  <th>Status</th>
                  <th>Akcje</th>
                </tr>
              </thead>

              <tbody>
                {h.filtered
                  .slice((current - 1) * size, current * size)
                  .map((m) => (
                    <tr
                      key={m.id}
                      className={selected === m.id ? 'member-selected' : ''}
                    >
                      <td>
                        {m.firstName} {m.lastName}
                      </td>

                      <td>{USER_ACCOUNT_TYPE_LABELS[m.accountType]}</td>

                      <td>
                        <span
                          className="member-status"
                          style={{
                            color: USER_STATUS_COLORS[m.status],
                          }}
                        >
                          {USER_STATUS_LABELS[m.status]}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          aria-label={`Podgląd: ${m.firstName} ${m.lastName}`}
                          onClick={() => setSelected(m.id)}
                        >
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}

                {!h.filtered.length && (
                  <tr>
                    <td colSpan={4}>Brak członków.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <footer className="members-pagination">
            <Dropdown
              label="Pokaż"
              value={String(size)}
              options={[10, 25, 50].map((n) => ({
                value: String(n),
                label: String(n),
              }))}
              onChange={(v) => {
                setSize(Number(v));
                setPage(1);
              }}
            />

            <button
              type="button"
              className="btn btn-secondary"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              Poprzednia
            </button>

            <span>
              {current} / {pages}
            </span>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              Następna
            </button>
          </footer>
        </main>

        {target && (
          <MemberDetails
            key={target.id}
            member={target}
            canSensitive={h.canSensitive}
            canEdit={h.canEdit}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}

export default Members;

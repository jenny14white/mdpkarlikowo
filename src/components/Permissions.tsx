import {
  catalogGroups as permissionGroups,
  displayCount as count,
  catalogCount,
  legacyAliases,
} from '../config/permissionCatalog';
import { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Shield,
  BookOpen,
  Search,
  ChevronDown,
  Plus,
  RefreshCw,
  Save,
  LockKeyhole,
  LoaderCircle,
} from 'lucide-react';
import {
  collection,
  onSnapshot,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { useRoles } from '../hooks/useRoles';
import { usePermissions } from '../hooks/usePermissions';
import { normalizePermissions } from '../config/permissions';
import type { Permission } from '../types/permission';
import type { User } from '../types/user';
import type { Role } from '../types/role';
import { Dropdown } from './Dropdown';
import { Dialog } from './Dialog';
import { Toast } from './Toast';
import RoleBadge from './RoleBadge';
import PermissionSelector from './PermissionSelector';
import RoleForm, { toCreateRoleInput, toUpdateRoleInput } from './RoleForm';
import type { RoleFormMode, RoleFormValues } from './RoleForm';
import './Permissions.css';

const adminId = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';
const statuses: Record<string, string> = {
  active: 'Aktywny',
  inactive: 'Nieaktywny',
  blocked: 'Zablokowany',
  pending: 'Oczekujący',
  archived: 'Zarchiwizowany',
};
const accounts: Record<string, string> = {
  mdp: 'MDP',
  osp: 'OSP',
  osp_management: 'OSP Zarządzający',
  external: 'Zewnętrzne',
};
const options = (values: Record<string, string>, label: string) => [
  { value: 'all', label },
  ...Object.entries(values).map(([value, label]) => ({ value, label })),
];
const name = (u: User) =>
  u.displayName || `${u.firstName} ${u.lastName}`.trim() || u.email;
const protectedUser = (u: User) =>
  u.id === adminId ||
  u.protected !== false ||
  u.roleIds.includes('administrator') ||
  u.individualPermissions.includes('*');
const equal = (a: Permission[], b: Permission[]) =>
  a.length === b.length && a.every((p) => b.includes(p));

const searchText = (s: string) =>
  s
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l');
type Draft = { original: Permission[]; value: Permission[] };
type Confirmation = {
  title: string;
  text: string;
  action: () => Promise<void> | void;
  tone?: 'warning' | 'danger' | 'edit' | 'add';
};

export function Permissions() {
  const { user } = useAuth();
  const roles = useRoles();
  const permissions = usePermissions();
  const [tab, setTab] = useState<'users' | 'roles' | 'catalog'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [status, setStatus] = useState('all');
  const [account, setAccount] = useState('all');
  const [sort, setSort] = useState('asc');
  const [changedOnly, setChangedOnly] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [form, setForm] = useState<{ mode: RoleFormMode; id?: string } | null>(
    null,
  );
  const [formDirty, setFormDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'danger' | 'info';
  } | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  const admin =
    user?.id === adminId &&
    user.protected === true &&
    user.status === 'active' &&
    user.roleIds.includes('administrator') &&
    !user.mustChangePassword &&
    roles.isAdministrator &&
    !permissions.loading &&
    !permissions.error;
  const canView = roles.canView && permissions.hasPermission('users.view');
  const canEdit =
    admin &&
    permissions.hasPermission('users.managePermissions') &&
    permissions.hasPermission('permissions.assign');
  const busy = saving || roles.submitting;
  const manageUser = (u: User) =>
    canEdit &&
    u.id !== user?.id &&
    !protectedUser(u) &&
    u.status !== 'archived';
  const manageRole = (r: Role) =>
    admin &&
    roles.canManageRole(r) &&
    !r.protected &&
    r.type === 'custom' &&
    !user?.roleIds.includes(r.id);
  useEffect(() => {
    setUsers([]);
    setLoadError('');
    if (!db || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      collection(db, 'users'),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites)
          return;
        setUsers(snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as User));
        setLoading(false);
      },
      () => {
        setUsers([]);
        setLoading(false);
        setLoadError('Nie udało się pobrać użytkowników.');
      },
    );
  }, [canView, user?.id, version]);
  useEffect(() => {
    setDrafts({});
    setForm(null);
    setFormDirty(false);
    setConfirmation(null);
    setExpanded([]);
  }, [user?.id, admin]);
  const dirty = Object.keys(drafts).filter(
    (id) => !equal(drafts[id].original, drafts[id].value),
  );
  useEffect(() => {
    if (!dirty.length && !formDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty.length, formDirty]);
  const assigned = (u: User) =>
    roles.roles.filter((r) => u.roleIds.includes(r.id));
  const inherited = (u: User) =>
    normalizePermissions(
      assigned(u)
        .filter((r) => r.status === 'active')
        .flatMap((r) => r.permissions),
    );
  const visible = users
    .filter(
      (u) =>
        searchText(`${name(u)} ${u.email}`).includes(searchText(search)) &&
        (roleFilter === 'all' || u.roleIds.includes(roleFilter)) &&
        (status === 'all' || u.status === status) &&
        (account === 'all' || u.accountType === account) &&
        (!changedOnly || dirty.includes(u.id)),
    )
    .sort(
      (a, b) =>
        name(a).localeCompare(name(b), 'pl') * (sort === 'asc' ? 1 : -1),
    );
  const toggle = (id: string) =>
    setExpanded((old) =>
      old.includes(id) ? old.filter((x) => x !== id) : [...old, id],
    );
  const notifyError = (e: unknown) =>
    setToast({
      tone: 'danger',
      message:
        (e as { code?: string })?.code === 'permission-denied'
          ? 'Firebase odmówił zapisu. Sprawdź reguły dostępu.'
          : e instanceof Error
            ? e.message
            : 'Operacja nie powiodła się.',
    });
  const saveUsers = async () => {
    if (!db || !user || !canEdit || !dirty.length) return;
    const database = db;
    const actor = user.id;
    if (dirty.length > 10)
      throw new Error('Zapisz maksymalnie 10 kont jednocześnie.');
    await runTransaction(database, async (tx) => {
      const snapshots = await Promise.all(
        dirty.map((id) => tx.get(doc(database, 'users', id))),
      );
      for (const s of snapshots) {
        if (!s.exists()) throw new Error('Konto nie istnieje.');
        const u = { ...s.data(), id: s.id } as User;
        const draft = drafts[s.id];
        if (
          !manageUser(u) ||
          !equal(
            normalizePermissions(u.individualPermissions),
            draft.original,
          ) ||
          draft.value.includes('*') ||
          !draft.value.every(roles.canGrantPermission)
        )
          throw new Error(
            'Konto chronione lub dane zmieniły się. Cofnij zmiany i odśwież listę.',
          );
      }
      for (const s of snapshots)
        tx.update(s.ref, {
          individualPermissions: drafts[s.id].value,
          updatedAt: serverTimestamp(),
          updatedBy: actor,
        });
    });
    setDrafts({});
    setToast({ tone: 'success', message: 'Uprawnienia zapisane.' });
  };
  const execute = async () => {
    if (!confirmation || busy) return;
    setSaving(true);
    try {
      await confirmation.action();
      setConfirmation(null);
    } catch (e) {
      notifyError(e);
      setConfirmation(null);
    } finally {
      setSaving(false);
    }
  };
  const switchTab = (next: typeof tab) => {
    const action = () => {
      setTab(next);
      setForm(null);
      setFormDirty(false);
      setExpanded([]);
    };
    if (formDirty)
      setConfirmation({
        title: 'Odrzucić formularz?',
        text: 'Niezapisane zmiany roli zostaną utracone.',
        action,
      });
    else action();
  };
  const selectedRole = roles.roles.find((r) => r.id === form?.id) ?? null;
  const saveRole = async (values: RoleFormValues) => {
    if (!admin || busy || !form) return;
    setFormError(null);
    try {
      if (form.mode === 'create' && roles.canCreate)
        await roles.createRole(toCreateRoleInput(values));
      else if (form.mode === 'edit' && selectedRole && manageRole(selectedRole))
        await roles.updateRole(
          selectedRole.id,
          toUpdateRoleInput(selectedRole, values),
        );
      else throw new Error('Brak uprawnień.');
      setForm(null);
      setFormDirty(false);
      setToast({ tone: 'success', message: 'Rola zapisana.' });
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'Nie udało się zapisać roli.',
      );
      notifyError(e);
    }
  };
  const roleAction = (
    r: Role,
    action: 'activate' | 'deactivate' | 'archive' | 'restore',
  ) => {
    if (!manageRole(r)) return;
    const labels = {
      activate: 'Aktywuj',
      deactivate: 'Dezaktywuj',
      archive: 'Archiwizuj',
      restore: 'Przywróć',
    };
    setConfirmation({
      title: `${labels[action]} rolę`,
      text: `Czy potwierdzasz zmianę statusu roli ${r.name}?`,
      action: async () => {
        await {
          activate: roles.activateRole,
          deactivate: roles.deactivateRole,
          archive: roles.archiveRole,
          restore: roles.restoreRole,
        }[action](r.id);
        setToast({ tone: 'success', message: 'Status roli zmieniony.' });
      },
    });
  };
  if (roles.loading)
    return (
      <div className="permissions-page">
        <LoaderCircle className="permissions-spinner" /> Ładowanie uprawnień...
      </div>
    );
  if (!roles.canView || roles.error)
    return (
      <div className="permissions-page">{roles.error || 'Brak dostępu.'}</div>
    );
  return (
    <div className="permissions-page">
      <header className="permissions-header">
        <div className="permissions-heading">
          <ShieldCheck size={28} />
          <div>
            <h1>Uprawnienia</h1>
            <p>Zarządzaj dostępem do systemu.</p>
          </div>
        </div>
        <div className="permissions-actions">
          <button
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => {
              roles.refreshRoles();
              setVersion((v) => v + 1);
            }}
          >
            <RefreshCw size={16} /> Odśwież
          </button>
          {tab === 'users' && canEdit && (
            <button
              className="btn btn-primary"
              disabled={busy || !dirty.length}
              onClick={() =>
                setConfirmation({
                  title: 'Zapisać uprawnienia?',
                  text: `Liczba zmienionych kont: ${dirty.length}.`,
                  tone: 'edit',
                  action: saveUsers,
                })
              }
            >
              <Save size={16} /> Zapisz ({dirty.length})
            </button>
          )}
          {tab === 'roles' && admin && roles.canCreate && !form && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setFormError(null);
                setForm({ mode: 'create' });
              }}
            >
              <Plus size={16} /> Nowa rola
            </button>
          )}
        </div>
      </header>
      <div className="permissions-stats">
        {[
          [
            'Użytkownicy',
            canView && !loading && !loadError ? users.length : '—',
          ],
          ['Role', roles.roles.length],
          ['Uprawnienia', catalogCount],
          ['Niezapisane zmiany', dirty.length],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <nav className="permissions-tabs">
        {(
          [
            { id: 'users', label: 'Użytkownicy', Icon: Users },
            { id: 'roles', label: 'Role', Icon: Shield },
            { id: 'catalog', label: 'Katalog uprawnień', Icon: BookOpen },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            className={tab === id ? 'is-active' : ''}
            disabled={busy}
            onClick={() => switchTab(id)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </nav>
      {tab === 'users' && (
        <section className="permissions-panel">
          <h2>Lista użytkowników</h2>
          <div className="permissions-filters">
            <label className="permissions-search">
              <Search size={17} />
              <input
                className="form-input"
                placeholder="Szukaj użytkownika..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <Dropdown
              label="Rola"
              value={roleFilter}
              options={[
                { value: 'all', label: 'Wszystkie role' },
                ...roles.roles.map((r) => ({ value: r.id, label: r.name })),
              ]}
              onChange={setRoleFilter}
            />
            <Dropdown
              label="Status"
              value={status}
              options={options(statuses, 'Wszystkie statusy')}
              onChange={setStatus}
            />
            <Dropdown
              label="Typ konta"
              value={account}
              options={options(accounts, 'Wszystkie konta')}
              onChange={setAccount}
            />
            <Dropdown
              label="Sortowanie"
              value={sort}
              options={[
                { value: 'asc', label: 'A–Z' },
                { value: 'desc', label: 'Z–A' },
              ]}
              onChange={setSort}
            />
          </div>
          <div className="permissions-controls">
            <span>
              {visible.length} / {users.length}
            </span>
            <label>
              <input
                type="checkbox"
                checked={changedOnly}
                onChange={(e) => setChangedOnly(e.target.checked)}
              />{' '}
              Tylko zmienione
            </label>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setSearch('');
                setRoleFilter('all');
                setStatus('all');
                setAccount('all');
                setSort('asc');
                setChangedOnly(false);
              }}
            >
              Wyczyść filtry
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => setExpanded(visible.map((u) => u.id))}
            >
              Rozwiń wszystkie
            </button>
            <button className="btn btn-ghost" onClick={() => setExpanded([])}>
              Zwiń wszystkie
            </button>
            {dirty.length > 0 && (
              <button
                className="btn btn-secondary"
                disabled={busy}
                onClick={() =>
                  setConfirmation({
                    title: 'Cofnąć zmiany?',
                    text: 'Wszystkie niezapisane zmiany zostaną odrzucone.',
                    action: () => setDrafts({}),
                  })
                }
              >
                Cofnij zmiany
              </button>
            )}
          </div>
          {!canView ? (
            <p>Brak dostępu do listy kont.</p>
          ) : loading ? (
            <p>Ładowanie użytkowników...</p>
          ) : loadError ? (
            <p>{loadError}</p>
          ) : !visible.length ? (
            <p>Nie znaleziono użytkowników.</p>
          ) : (
            visible.map((u) => {
              const open = expanded.includes(u.id);
              const inheritedValues = inherited(u);
              const individual = drafts[u.id]?.value ?? u.individualPermissions;
              const effective = normalizePermissions([
                ...inheritedValues,
                ...individual,
              ]);
              return (
                <article className="permissions-entry" key={u.id}>
                  <button
                    className="permissions-entry-header"
                    aria-expanded={open}
                    onClick={() => toggle(u.id)}
                  >
                    <span className="permissions-avatar">
                      {name(u)
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((x) => x[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                    <span className="permissions-identity">
                      <strong>
                        {name(u)}{' '}
                        {protectedUser(u) && <LockKeyhole size={13} />}
                      </strong>
                      <small>{u.email}</small>
                      <span className="permissions-badges">
                        {assigned(u).map((r) => (
                          <RoleBadge key={r.id} role={r} size="sm" />
                        ))}
                      </span>
                    </span>
                    <span className="permissions-meta">
                      <span>{statuses[u.status] || u.status}</span>
                      <small>
                        {u.status !== 'active' || u.mustChangePassword
                          ? 'Dostęp wstrzymany'
                          : `${count(effective)} uprawnień`}
                        {dirty.includes(u.id) ? ' • Zmieniono' : ''}
                      </small>
                    </span>
                    <ChevronDown className={open ? 'is-open' : ''} size={19} />
                  </button>
                  {open && (
                    <div className="permissions-entry-body">
                      {protectedUser(u) && (
                        <p className="permissions-notice">
                          <LockKeyhole size={16} /> Konto chronione
                        </p>
                      )}
                      <details>
                        <summary>
                          Uprawnienia z ról ({count(inheritedValues)})
                        </summary>
                        <PermissionSelector value={inheritedValues} readOnly />
                      </details>
                      <details>
                        <summary>
                          Uprawnienia indywidualne ({count(individual)})
                        </summary>
                        <PermissionSelector
                          value={individual}
                          readOnly={!manageUser(u)}
                          disabled={busy}
                          canGrantPermission={roles.canGrantPermission}
                          onChange={(value) => {
                            if (
                              manageUser(u) &&
                              !busy &&
                              !value.includes('*') &&
                              value.every(roles.canGrantPermission)
                            )
                              setDrafts((old) => ({
                                ...old,
                                [u.id]: {
                                  original:
                                    old[u.id]?.original ??
                                    normalizePermissions(
                                      u.individualPermissions,
                                    ),
                                  value: normalizePermissions(value),
                                },
                              }));
                          }}
                        />
                      </details>
                      <details>
                        <summary>
                          Wszystkie nadane uprawnienia ({count(effective)})
                        </summary>
                        <PermissionSelector value={effective} readOnly />
                      </details>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}
      {tab === 'roles' && (
        <section className="permissions-panel">
          {form ? (
            <>
              <button
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => {
                  const action = () => {
                    setForm(null);
                    setFormDirty(false);
                  };
                  if (formDirty)
                    setConfirmation({
                      title: 'Odrzucić zmiany?',
                      text: 'Formularz nie zostanie zapisany.',
                      action,
                    });
                  else action();
                }}
              >
                Wróć do listy
              </button>
              <RoleForm
                key={`${form.mode}-${form.id}`}
                mode={form.mode}
                role={selectedRole}
                readOnly={form.mode === 'view' || !admin}
                submitting={busy}
                error={formError}
                onClearError={() => setFormError(null)}
                onDirtyChange={setFormDirty}
                canGrantPermission={roles.canGrantPermission}
                onSubmit={saveRole}
                onCancel={() => {
                  setForm(null);
                  setFormDirty(false);
                }}
              />
            </>
          ) : (
            <>
              <h2>Lista ról</h2>
              <div className="permissions-filters">
                <input
                  className="form-input"
                  placeholder="Szukaj roli..."
                  value={roles.filters.search}
                  onChange={(e) => roles.setSearch(e.target.value)}
                />
                <Dropdown
                  label="Status"
                  value={roles.filters.status}
                  options={options(
                    {
                      active: 'Aktywne',
                      inactive: 'Nieaktywne',
                      archived: 'Zarchiwizowane',
                    },
                    'Wszystkie',
                  )}
                  onChange={(v) =>
                    roles.setStatusFilter(
                      v as 'all' | 'active' | 'inactive' | 'archived',
                    )
                  }
                />
                <Dropdown
                  label="Typ"
                  value={roles.filters.type}
                  options={options(
                    { system: 'Systemowe', custom: 'Własne' },
                    'Wszystkie',
                  )}
                  onChange={(v) =>
                    roles.setTypeFilter(v as 'all' | 'system' | 'custom')
                  }
                />
              </div>
              <div className="permissions-controls">
                <button className="btn btn-ghost" onClick={roles.resetFilters}>
                  Wyczyść filtry
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() =>
                    setExpanded(roles.filteredRoles.map((r) => r.id))
                  }
                >
                  Rozwiń wszystkie
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => setExpanded([])}
                >
                  Zwiń wszystkie
                </button>
              </div>
              {roles.filteredRoles.map((r) => (
                <article className="permissions-entry" key={r.id}>
                  <button
                    className="permissions-entry-header"
                    aria-expanded={expanded.includes(r.id)}
                    onClick={() => toggle(r.id)}
                  >
                    <Shield size={22} style={{ color: r.color }} />
                    <span className="permissions-identity">
                      <RoleBadge role={r} showProtection />
                      <small>{r.description}</small>
                    </span>
                    <span className="permissions-meta">
                      {count(r.permissions)} uprawnień
                      <small>{statuses[r.status]}</small>
                    </span>
                    <ChevronDown
                      size={19}
                      className={expanded.includes(r.id) ? 'is-open' : ''}
                    />
                  </button>
                  {expanded.includes(r.id) && (
                    <div className="permissions-entry-body">
                      <PermissionSelector value={r.permissions} readOnly />
                      <div className="permissions-actions">
                        <button
                          className="btn btn-secondary"
                          onClick={() => {
                            setFormError(null);
                            setForm({ mode: 'view', id: r.id });
                          }}
                        >
                          Szczegóły
                        </button>
                        {manageRole(r) && (
                          <>
                            <button
                              className="btn btn-primary"
                              disabled={busy}
                              onClick={() => {
                                setFormError(null);
                                setForm({ mode: 'edit', id: r.id });
                              }}
                            >
                              Edytuj
                            </button>
                            {r.status === 'active' && (
                              <button
                                className="btn btn-secondary"
                                disabled={busy}
                                onClick={() => roleAction(r, 'deactivate')}
                              >
                                Dezaktywuj
                              </button>
                            )}
                            {r.status === 'inactive' && (
                              <button
                                className="btn btn-secondary"
                                disabled={busy}
                                onClick={() => roleAction(r, 'activate')}
                              >
                                Aktywuj
                              </button>
                            )}
                            <button
                              className="btn btn-secondary"
                              disabled={busy}
                              onClick={() =>
                                roleAction(
                                  r,
                                  r.status === 'archived'
                                    ? 'restore'
                                    : 'archive',
                                )
                              }
                            >
                              {r.status === 'archived'
                                ? 'Przywróć'
                                : 'Archiwizuj'}
                            </button>
                            {roles.canCreate && (
                              <button
                                className="btn btn-secondary"
                                disabled={busy}
                                onClick={() =>
                                  setConfirmation({
                                    title: 'Kopiuj rolę',
                                    text: `Utworzyć kopię roli ${r.name}?`,
                                    action: async () => {
                                      await roles.duplicateRole(
                                        r.id,
                                        `${r.name.slice(0, 52)} – kopia`,
                                      );
                                      setToast({
                                        tone: 'success',
                                        message: 'Rola skopiowana.',
                                      });
                                    },
                                  })
                                }
                              >
                                Kopiuj
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </>
          )}
        </section>
      )}
      {tab === 'catalog' && (
        <section className="permissions-panel">
          <h2>Katalog uprawnień</h2>
          <input
            className="form-input"
            placeholder="Szukaj uprawnienia..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {permissionGroups.map((g) => {
            const items = g.permissions.filter((p) =>
              searchText(
                `${g.label} ${p.label} ${p.description} ${p.id} ${legacyAliases[p.id] ?? ''}`,
              ).includes(searchText(search)),
            );
            return (
              items.length > 0 && (
                <details key={g.id} className="permissions-entry">
                  <summary>
                    {g.label} ({items.length})
                  </summary>
                  {items.map((p) => (
                    <div className="permissions-catalog-item" key={p.id}>
                      <strong>{p.label}</strong>
                      <p>{p.description}</p>
                      {legacyAliases[p.id] && (
                        <small>
                          Starszy identyfikator: {legacyAliases[p.id]}
                        </small>
                      )}
                      <code>{p.id}</code>
                    </div>
                  ))}
                </details>
              )
            );
          })}
        </section>
      )}
      {confirmation && (
        <Dialog
          title={confirmation.title}
          tone={confirmation.tone || 'warning'}
          onClose={() => {
            if (!busy) setConfirmation(null);
          }}
          onConfirm={() => {
            void execute();
          }}
          confirmLabel={saving ? 'Zapisywanie...' : 'Potwierdź'}
        >
          <p>{confirmation.text}</p>
        </Dialog>
      )}
      {toast && (
        <Toast message={toast.message} tone={toast.tone} onClose={closeToast} />
      )}
    </div>
  );
}
export default Permissions;

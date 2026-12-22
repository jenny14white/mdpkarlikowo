import { useState, useEffect } from 'react';
import {
  Users as UsersIcon,
  UserPlus,
  Search,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Pencil,
  Eye,
  Shield,
  Mail,
  Archive,
  Lock,
  Unlock,
  CheckCircle,
  ArrowLeftRight,
} from 'lucide-react';
import { useUsers } from '../hooks/useUsers';
import { UserForm } from './UserForm';
import { Dropdown } from './Dropdown';
import { Dialog } from './Dialog';
import { Toast } from './Toast';
import PermissionSelector from './PermissionSelector';
import { usersService } from '../services/usersService';
import {
  USER_STATUS_LABELS,
  USER_STATUS_COLORS,
  USER_GROUP_OPTIONS,
  USER_ONBOARDING_STATUS_LABELS,
  USER_ONBOARDING_STATUS_COLORS,
  getUserGroup,
} from '../types/user';
import type {
  User,
  UserGroup,
  UserStatus,
  UserFormMode,
  CreatableUserAccountType,
} from '../types/user';
import type { PermissionList } from '../types/permission';
import './Users.css';

type Confirmation = {
  title: string;
  message: string;
  tone: 'warning' | 'danger' | 'success' | 'edit';
  action: () => Promise<unknown>;
};

export function Users() {
  const h = useUsers();
  const [form, setForm] = useState<{
    mode: UserFormMode;
    id: string | null;
  } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [access, setAccess] = useState<{
    id: string;
    permissions: PermissionList;
  } | null>(null);
  const [groupChange, setGroupChange] = useState<{
    id: string;
    accountType: CreatableUserAccountType;
  } | null>(null);
  const busy = h.submitting;
  const groupTarget = groupChange ? h.getUser(groupChange.id) : null;
  const saveGroup = async () => {
    if (
      !groupChange ||
      busy ||
      !groupTarget ||
      !h.canChangeUserGroup(groupTarget)
    )
      return;
    try {
      await h.updateUserGroup({
        userId: groupChange.id,
        accountType: groupChange.accountType,
      });
      setGroupChange(null);
    } catch {
      return;
    }
  };
  const target = form?.id ? h.getUser(form.id) : null;
  const [birthData, setBirthData] = useState<{
    id: string;
    date: string | null;
    error: string | null;
  } | null>(null);
  const formId = form?.id ?? null;
  useEffect(() => {
    let active = true;
    setBirthData(null);
    if (formId && h.canViewBirthDate) {
      h.getUserBirthDate(formId).then(
        (date) => {
          if (active) setBirthData({ id: formId, date, error: null });
        },
        (error) => {
          if (active)
            setBirthData({
              id: formId,
              date: null,
              error:
                error instanceof Error
                  ? error.message
                  : 'Nie udało się pobrać daty urodzenia.',
            });
        }
      );
    }
    return () => {
      active = false;
    };
  }, [formId, h.canViewBirthDate]);
  const closeForm = () => setForm(null);
  const ask = (
    title: string,
    user: User,
    action: () => Promise<unknown>,
    tone: Confirmation['tone'] = 'warning'
  ) =>
    setConfirmation({
      title,
      message: `${title}: ${usersService.getUserDisplayName(user)}?`,
      action,
      tone,
    });
  const confirm = async () => {
    if (!confirmation || busy) return;
    const action = confirmation.action;
    setConfirmation(null);
    try {
      await action();
    } catch {
      return;
    }
  };
  const saveAccess = async () => {
    if (!access || busy) return;
    try {
      await h.updateUserPermissions({
        userId: access.id,
        individualPermissions: access.permissions,
      });
      setAccess(null);
    } catch {
      return;
    }
  };
  const toast = h.operationError ? (
    <Toast
      message={h.operationError}
      tone="danger"
      onClose={h.clearOperationError}
    />
  ) : h.successMessage ? (
    <Toast message={h.successMessage} tone="success" onClose={h.clearSuccess} />
  ) : null;
  if (h.loading)
    return <div className="panel users-state">Ładowanie użytkowników…</div>;
  if (!h.canView)
    return (
      <div className="panel users-state">
        Nie masz dostępu do modułu użytkowników.
      </div>
    );
  if (formId && target && h.canViewBirthDate && birthData?.id !== formId)
    return (
      <div className="panel users-state">Ładowanie danych użytkownika…</div>
    );
  if (formId && birthData?.id === formId && birthData.error)
    return (
      <div className="panel users-state">
        {birthData.error}
        <button className="btn btn-secondary" onClick={closeForm}>
          Wróć
        </button>
      </div>
    );
  if (form && (form.mode === 'create' ? h.canCreate : target))
    return (
      <div className="page-container users-page">
        <UserForm
          mode={form.mode}
          user={target}
          birthDate={birthData?.date ?? null}
          canEditBirthDate={h.canEditBirthDate && h.canViewBirthDate}
          submitting={busy}
          readOnly={
            form.mode === 'view' ||
            (form.mode !== 'create' &&
              (!target || !h.canEdit || !h.canManageUser(target)))
          }
          canManagePermissions={h.canManagePermissions}
          error={h.operationError}
          onCreate={async (input) => {
            await h.createUser(input);
            closeForm();
          }}
          onUpdate={async (id, input) => {
            await h.updateUser(id, input);
            closeForm();
          }}
          onCancel={closeForm}
        />
        {toast}
      </div>
    );
  return (
    <div className="page-container users-page">
      <header className="page-header">
        <div>
          <h1>Użytkownicy</h1>
          <p className="page-description">
            Zarządzaj kontami i dostępem do systemu MDP Karlikowo.
          </p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-secondary"
            onClick={h.refreshUsers}
            disabled={busy}
          >
            <RefreshCw size={16} /> Odśwież
          </button>
          {h.canCreate && (
            <button
              className="btn btn-primary"
              onClick={() => {
                h.clearMessages();
                setForm({ mode: 'create', id: null });
              }}
              disabled={busy}
            >
              <UserPlus size={17} /> Dodaj użytkownika
            </button>
          )}
        </div>
      </header>
      <div className="users-stats">
        {[
          ['Wszystkie konta', h.statistics.total],
          ['Aktywne', h.statistics.active],
          ['Oczekujące', h.statistics.pending],
          ['Zablokowane', h.statistics.blocked],
          ['Zarchiwizowane', h.statistics.archived],
        ].map(([label, value]) => (
          <div className="panel users-stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {h.error && (
        <div className="panel users-error">
          {h.error}
          <button className="btn btn-secondary" onClick={h.refreshUsers}>
            Ponów
          </button>
        </div>
      )}
      <section className="panel users-filters">
        <div className="users-search">
          <Search size={18} />
          <input
            className="form-input"
            aria-label="Szukaj użytkowników"
            placeholder="Szukaj imienia, nazwiska lub e-maila"
            value={h.filters.search ?? ''}
            onChange={(e) => h.setSearch(e.target.value)}
          />
        </div>
        <Dropdown
          label="Grupa"
          value={h.filters.group}
          options={USER_GROUP_OPTIONS}
          onChange={(v) => h.setGroupFilter(v as UserGroup | 'all')}
        />
        <Dropdown
          label="Status"
          value={h.filters.status ?? 'all'}
          options={[
            { value: 'all', label: 'Wszystkie statusy' },
            ...Object.entries(USER_STATUS_LABELS).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
          onChange={(v) => h.setStatusFilter(v as UserStatus | 'all')}
        />
        <Dropdown
          label="Sortowanie"
          value={`${h.sort.field}:${h.sort.direction}`}
          options={[
            { value: 'name:asc', label: 'Nazwisko A–Z' },
            { value: 'name:desc', label: 'Nazwisko Z–A' },
            { value: 'createdAt:desc', label: 'Najnowsze konta' },
            { value: 'lastLoginAt:desc', label: 'Ostatnie logowanie' },
          ]}
          onChange={(v) => {
            const [field, direction] = v.split(':');
            h.setSort({
              field: field as typeof h.sort.field,
              direction: direction as typeof h.sort.direction,
            });
          }}
        />
        <button
          className="btn btn-secondary"
          onClick={() => {
            h.resetFilters();
            h.resetSort();
          }}
        >
          Wyczyść
        </button>
      </section>
      <div className="users-toolbar">
        <span>Wyniki: {h.filteredUsers.length}</span>
        <div>
          <button className="btn btn-ghost btn-sm" onClick={h.expandAllGroups}>
            Rozwiń wszystkie
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={h.collapseAllGroups}
          >
            Zwiń wszystkie
          </button>
        </div>
      </div>
      {h.groupedUsers.map(({ group, users, total }) => (
        <section className="panel users-group" key={group.id}>
          <button
            className="users-group-header"
            aria-expanded={h.isGroupExpanded(group.id)}
            onClick={() => h.toggleGroup(group.id)}
          >
            <span className="users-group-icon" style={{ color: group.color }}>
              <UsersIcon size={20} />
            </span>
            <span className="users-group-name">
              <strong>{group.label}</strong>
              <small>{group.description}</small>
            </span>
            <span className="users-count">{total}</span>
            {h.isGroupExpanded(group.id) ? (
              <ChevronDown size={19} />
            ) : (
              <ChevronRight size={19} />
            )}
          </button>
          {h.isGroupExpanded(group.id) && (
            <div className="users-group-body">
              {!users.length && (
                <div className="users-state">
                  Brak użytkowników spełniających kryteria.
                </div>
              )}
              {users.map((user) => {
                const manageable = h.canManageUser(user);
                const editable = manageable && user.status !== 'archived';
                const expanded = h.isUserExpanded(user.id);
                const stage = h.getUserRegistrationStage(user);
                const showStage = stage !== 'unknown' && stage !== 'completed';
                return (
                  <article className="users-item" key={user.id}>
                    <button
                      className="users-item-header"
                      aria-expanded={expanded}
                      onClick={() => h.toggleUser(user.id)}
                    >
                      <span className="users-avatar">
                        {usersService.getUserInitials(user)}
                      </span>
                      <span className="users-identity">
                        <strong>{usersService.getUserDisplayName(user)}</strong>
                        <small>{user.email}</small>
                      </span>
                      <span
                        className="users-status"
                        style={{
                          color: showStage
                            ? USER_ONBOARDING_STATUS_COLORS[stage]
                            : USER_STATUS_COLORS[user.status],
                        }}
                      >
                        {showStage
                          ? USER_ONBOARDING_STATUS_LABELS[stage]
                          : USER_STATUS_LABELS[user.status]}
                      </span>
                      {expanded ? (
                        <ChevronDown size={16} />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                    </button>
                    {expanded && (
                      <div className="users-details">
                        <div className="users-meta">
                          <div>
                            <small>Grupa</small>
                            {getUserGroup(user) === 'administrator'
                              ? 'Administrator'
                              : group.singularLabel}
                          </div>
                          <div>
                            <small>Weryfikacja e-mail</small>
                            {user.emailVerified === true
                              ? 'Potwierdzenie zapisane w systemie'
                              : user.status === 'pending' ||
                                user.emailVerified === false
                              ? 'Brak zapisanego potwierdzenia e-mail'
                              : 'Nie zsynchronizowano weryfikacji'}
                          </div>
                        </div>
                        {user.status === 'pending' &&
                          user.emailVerified !== true && (
                            <p className="users-verification-info">
                              Po potwierdzeniu adresu e-mail użytkownik musi
                              ustawić hasło i zalogować się, aby system zapisał
                              weryfikację. Dostęp wymaga akceptacji
                              administratora.
                            </p>
                          )}
                        <div className="users-actions">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              setForm({ mode: 'view', id: user.id })
                            }
                          >
                            <Eye size={15} /> Podgląd
                          </button>
                          {editable && h.canEdit && (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() =>
                                setForm({ mode: 'edit', id: user.id })
                              }
                            >
                              <Pencil size={15} /> Edytuj
                            </button>
                          )}
                          {h.canChangeUserGroup(user) && (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() => {
                                h.clearMessages();
                                setGroupChange({
                                  id: user.id,
                                  accountType:
                                    user.accountType === 'mdp' ? 'osp' : 'mdp',
                                });
                              }}
                            >
                              <ArrowLeftRight size={15} /> Zmień grupę
                            </button>
                          )}
                          {editable && h.canManagePermissions && (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() =>
                                setAccess({
                                  id: user.id,
                                  permissions: [...user.individualPermissions],
                                })
                              }
                            >
                              <Shield size={15} /> Uprawnienia
                            </button>
                          )}
                          {editable && h.canResetUserPassword(user) && (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() =>
                                ask(
                                  'Wyślij link do resetowania hasła',
                                  user,
                                  () => h.resetUserPassword(user.id)
                                )
                              }
                            >
                              <Mail size={15} /> Zresetuj hasło
                            </button>
                          )}
                          {editable && h.canActivateUser(user) && (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() =>
                                ask(
                                  'Zaakceptuj i aktywuj konto',
                                  user,
                                  () => h.activateUser(user.id),
                                  'success'
                                )
                              }
                            >
                              <CheckCircle size={15} />{' '}
                              {user.status === 'pending'
                                ? 'Zaakceptuj konto'
                                : 'Aktywuj'}
                            </button>
                          )}
                          {editable &&
                            h.canBlock &&
                            user.status !== 'blocked' && (
                              <button
                                className="btn btn-secondary btn-sm"
                                disabled={busy}
                                onClick={() =>
                                  ask(
                                    'Zablokuj konto',
                                    user,
                                    () => h.blockUser(user.id),
                                    'danger'
                                  )
                                }
                              >
                                <Lock size={15} /> Zablokuj
                              </button>
                            )}
                          {editable &&
                            h.canUnblock &&
                            user.status === 'blocked' && (
                              <button
                                className="btn btn-secondary btn-sm"
                                disabled={busy}
                                onClick={() =>
                                  ask('Odblokuj konto', user, () =>
                                    h.unblockUser(user.id)
                                  )
                                }
                              >
                                <Unlock size={15} /> Odblokuj
                              </button>
                            )}
                          {editable && h.canArchive && (
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() =>
                                ask(
                                  'Archiwizuj konto',
                                  user,
                                  () => h.archiveUser(user.id),
                                  'danger'
                                )
                              }
                            >
                              <Archive size={15} /> Archiwizuj
                            </button>
                          )}
                          {manageable &&
                            h.canRestore &&
                            user.status === 'archived' && (
                              <button
                                className="btn btn-secondary btn-sm"
                                disabled={busy}
                                onClick={() =>
                                  ask('Przywróć konto', user, () =>
                                    h.restoreUser(user.id)
                                  )
                                }
                              >
                                <Archive size={15} /> Przywróć
                              </button>
                            )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ))}
      {groupChange && groupTarget && (
        <Dialog
          title="Zmień grupę użytkownika"
          tone="edit"
          onClose={() => {
            if (!busy) setGroupChange(null);
          }}
          onConfirm={() => void saveGroup()}
          confirmLabel="Zmień grupę"
        >
          <div className="form users-group-change">
            <div className="form-group">
              <span className="form-label">Użytkownik</span>
              <strong>{usersService.getUserDisplayName(groupTarget)}</strong>
              <span>
                Obecna grupa:{' '}
                {
                  USER_GROUP_OPTIONS.find(
                    (option) => option.value === getUserGroup(groupTarget)
                  )?.label
                }
              </span>
            </div>
            <Dropdown
              label="Nowa grupa"
              value={groupChange.accountType}
              options={[
                { value: 'mdp', label: 'Druhowie MDP' },
                { value: 'osp', label: 'Druhowie OSP' },
                { value: 'osp_management', label: 'Druhowie OSP Zarządzający' },
              ].filter((option) => option.value !== groupTarget.accountType)}
              disabled={busy}
              onChange={(value) =>
                setGroupChange((old) =>
                  old
                    ? { ...old, accountType: value as CreatableUserAccountType }
                    : old
                )
              }
            />
            <p className="form-help">
              Zmiana grupy zachowuje konto, historię i uprawnienia. Nie nadaje
              nowych uprawnień automatycznie.
            </p>
            {h.operationError && (
              <p className="form-error" role="alert">
                {h.operationError}
              </p>
            )}
          </div>
        </Dialog>
      )}
      {confirmation && (
        <Dialog
          title={confirmation.title}
          tone={confirmation.tone}
          onClose={() => setConfirmation(null)}
          onConfirm={() => void confirm()}
          confirmLabel="Potwierdź"
        >
          <p>{confirmation.message}</p>
        </Dialog>
      )}
      {access && (
        <Dialog
          title="Uprawnienia indywidualne"
          tone="edit"
          size="lg"
          showIcon={false}
          onClose={() => {
            if (!busy) setAccess(null);
          }}
          onConfirm={() => void saveAccess()}
          confirmLabel="Zapisz"
        >
          <PermissionSelector
            value={access.permissions}
            disabled={busy}
            onChange={(permissions) =>
              setAccess((old) => (old ? { ...old, permissions } : old))
            }
          />

          {h.operationError && <p className="form-error">{h.operationError}</p>}
        </Dialog>
      )}
      {toast}
    </div>
  );
}

export default Users;

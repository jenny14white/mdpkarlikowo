import { useId, useMemo, useState } from 'react';
import { Globe2, LockKeyhole, ShieldCheck, Search } from 'lucide-react';
import {
  FORUM_GROUP_LABELS,
  FORUM_LIMITS,
  type ForumAudience as Audience,
  type ForumAudienceOptions,
  type ForumVisibility,
} from '../../../types/forum';
import './ForumAudience.css';

export interface ForumAudienceProps {
  value: Audience;
  onChange: (value: Audience) => void;
  options?: ForumAudienceOptions | null;
  loading?: boolean;
  error?: string | null;
  disabled?: boolean;
  canCreatePrivate: boolean;
  onRetry?: () => void;
}

const modes = [
  { id: 'public', label: 'Wszyscy w MDP', Icon: Globe2 },
  { id: 'restricted', label: 'Wybrani odbiorcy', Icon: LockKeyhole },
  { id: 'management', label: 'Osoby zarządzające', Icon: ShieldCheck },
] as const;

export function ForumAudience({
  value,
  onChange,
  options,
  loading = false,
  error,
  disabled = false,
  canCreatePrivate,
  onRetry,
}: ForumAudienceProps) {
  const titleId = useId();
  const modeName = useId();
  const [userSearch, setUserSearch] = useState('');
  const [roleSearch, setRoleSearch] = useState('');

  const subjects = useMemo(() => {
    const term = userSearch.trim().toLocaleLowerCase('pl-PL');
    return (options?.users ?? []).filter(
      (user) =>
        value.userIds.includes(user.id) ||
        !term ||
        user.displayName.toLocaleLowerCase('pl-PL').includes(term)
    );
  }, [options, userSearch, value.userIds]);

  const roles = useMemo(() => {
    const term = roleSearch.trim().toLocaleLowerCase('pl-PL');
    return (options?.roles ?? []).filter(
      (role) =>
        value.roleIds.includes(role.id) ||
        !term ||
        role.name.toLocaleLowerCase('pl-PL').includes(term)
    );
  }, [options, roleSearch, value.roleIds]);

  const unavailableUsers = value.userIds.filter(
    (id) => !options?.users.some((user) => user.id === id)
  );
  const unavailableRoles = value.roleIds.filter(
    (id) => !options?.roles.some((role) => role.id === id)
  );

  const readOnly = disabled || !canCreatePrivate;

  function changeVisibility(visibility: ForumVisibility) {
    if (readOnly || visibility === value.visibility) return;

    onChange({
      visibility,
      accountTypes: visibility === 'restricted' ? value.accountTypes : [],
      userIds: visibility === 'restricted' ? value.userIds : [],
      roleIds: visibility === 'restricted' ? value.roleIds : [],
    });
  }

  function toggleGroup(group: keyof typeof FORUM_GROUP_LABELS) {
    if (readOnly) return;
    onChange({
      ...value,
      accountTypes: value.accountTypes.includes(group)
        ? value.accountTypes.filter((item) => item !== group)
        : [...value.accountTypes, group],
    });
  }

  function toggleId(field: 'userIds' | 'roleIds', id: string) {
    if (readOnly) return;
    const items = value[field];
    const max =
      field === 'userIds'
        ? FORUM_LIMITS.audienceUsers
        : FORUM_LIMITS.audienceRoles;
    if (!items.includes(id) && items.length >= max) return;

    onChange({
      ...value,
      [field]: items.includes(id)
        ? items.filter((item) => item !== id)
        : [...items, id],
    });
  }

  const restricted = value.visibility === 'restricted';
  const emptyRestricted =
    restricted &&
    !value.accountTypes.length &&
    !value.userIds.length &&
    !value.roleIds.length;

  return (
    <section className="forum-audience" aria-labelledby={titleId}>
      <h3 id={titleId} className="forum-audience-title">
        Widoczność dyskusji
      </h3>

      <fieldset className="forum-audience-fieldset" disabled={readOnly}>
        <legend className="forum-audience-sr-only">
          Wybierz zakres widoczności
        </legend>
        <div className="forum-audience-modes">
          {modes.map(({ id, label, Icon }) => (
            <label
              key={id}
              className={
                'forum-audience-mode' +
                (value.visibility === id ? ' is-selected' : '')
              }
            >
              <input
                type="radio"
                name={modeName}
                value={id}
                checked={value.visibility === id}
                onChange={() => changeVisibility(id)}
              />
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {value.visibility !== 'public' && (
        <p className="forum-audience-hint">
          <LockKeyhole size={15} aria-hidden="true" />
          Dostęp do dyskusji mają wybrani odbiorcy oraz uprawnieni moderatorzy.
        </p>
      )}

      {restricted && (
        <fieldset
          className="forum-audience-fieldset forum-audience-choices"
          disabled={readOnly}
        >
          <legend className="forum-audience-sr-only">Odbiorcy dyskusji</legend>
          <div className="forum-audience-group">
            <h4>Grupy użytkowników</h4>
            <div className="forum-audience-groups">
              {(
                Object.keys(FORUM_GROUP_LABELS) as Array<
                  keyof typeof FORUM_GROUP_LABELS
                >
              ).map((group) => (
                <label className="forum-audience-checkbox" key={group}>
                  <input
                    type="checkbox"
                    checked={value.accountTypes.includes(group)}
                    onChange={() => toggleGroup(group)}
                  />
                  <span>{FORUM_GROUP_LABELS[group]}</span>
                </label>
              ))}
            </div>
          </div>

          {loading && (
            <p className="forum-audience-muted" role="status">
              Wczytywanie użytkowników i ról…
            </p>
          )}

          {error && (
            <div className="forum-audience-error" role="alert">
              <span>{error}</span>
              {onRetry && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onRetry}
                >
                  Ponów
                </button>
              )}
            </div>
          )}

          <div className="forum-audience-columns">
            <div className="forum-audience-group">
              <h4>
                Osoby{' '}
                <span>
                  {value.userIds.length} / {FORUM_LIMITS.audienceUsers}
                </span>
              </h4>
              <label className="forum-audience-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Szukaj odbiorców"
                  placeholder="Szukaj osoby…"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                />
              </label>
              <div className="forum-audience-list">
                {subjects.map((user) => (
                  <label key={user.id} className="forum-audience-checkbox">
                    <input
                      type="checkbox"
                      checked={value.userIds.includes(user.id)}
                      disabled={
                        loading ||
                        (!value.userIds.includes(user.id) &&
                          value.userIds.length >= FORUM_LIMITS.audienceUsers)
                      }
                      onChange={() => toggleId('userIds', user.id)}
                    />
                    <span className="forum-audience-person">
                      <strong>{user.displayName}</strong>
                      <small>{FORUM_GROUP_LABELS[user.accountType]}</small>
                    </span>
                  </label>
                ))}
                {!subjects.length && !loading && !error && (
                  <p className="forum-audience-muted">
                    {options
                      ? 'Brak pasujących osób.'
                      : 'Lista osób niedostępna.'}
                  </p>
                )}
                {!loading &&
                  options &&
                  unavailableUsers.map((id) => (
                    <label key={id} className="forum-audience-checkbox">
                      <input
                        type="checkbox"
                        checked
                        onChange={() => toggleId('userIds', id)}
                      />
                      <span>Niedostępny odbiorca — usuń wybór</span>
                    </label>
                  ))}
              </div>
            </div>

            <div className="forum-audience-group">
              <h4>
                Role{' '}
                <span>
                  {value.roleIds.length} / {FORUM_LIMITS.audienceRoles}
                </span>
              </h4>
              <label className="forum-audience-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Szukaj ról"
                  placeholder="Szukaj roli…"
                  value={roleSearch}
                  onChange={(event) => setRoleSearch(event.target.value)}
                />
              </label>
              <div className="forum-audience-list">
                {roles.map((role) => (
                  <label key={role.id} className="forum-audience-checkbox">
                    <input
                      type="checkbox"
                      checked={value.roleIds.includes(role.id)}
                      disabled={
                        loading ||
                        (!value.roleIds.includes(role.id) &&
                          value.roleIds.length >= FORUM_LIMITS.audienceRoles)
                      }
                      onChange={() => toggleId('roleIds', role.id)}
                    />
                    <span>{role.name}</span>
                  </label>
                ))}
                {!roles.length && !loading && !error && (
                  <p className="forum-audience-muted">
                    {options
                      ? 'Brak pasujących ról.'
                      : 'Lista ról niedostępna.'}
                  </p>
                )}
                {!loading &&
                  options &&
                  unavailableRoles.map((id) => (
                    <label key={id} className="forum-audience-checkbox">
                      <input
                        type="checkbox"
                        checked
                        onChange={() => toggleId('roleIds', id)}
                      />
                      <span>Niedostępna rola — usuń wybór</span>
                    </label>
                  ))}
              </div>
            </div>
          </div>

          {emptyRestricted && (
            <p className="forum-audience-warning" role="status">
              Wybierz przynajmniej jedną grupę, osobę lub rolę.
            </p>
          )}
        </fieldset>
      )}
    </section>
  );
}

export default ForumAudience;

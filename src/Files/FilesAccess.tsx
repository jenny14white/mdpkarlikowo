import { useState } from 'react';
import {
  AlertCircle,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Save,
  Search,
  X,
} from 'lucide-react';
import type { FormEvent } from 'react';
import type { UseFilesReturn } from '../../hooks/useFiles';
import {
  FILE_GROUP_LABELS,
  FILE_LIMITS,
  defaultFileAccess,
  type FileAccess,
  type FileAccessOptions,
  type FileGroup,
} from '../../types/file';

interface AccessFieldsProps {
  value: FileAccess;
  parentId: string | null;
  options: FileAccessOptions | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
  onChange: (access: FileAccess) => void;
  onRetry: () => void;
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

export function FileAccessFields({
  value,
  parentId,
  options,
  loading,
  error,
  disabled,
  onChange,
  onRetry,
}: AccessFieldsProps) {
  const [search, setSearch] = useState('');
  const term = search.trim().toLocaleLowerCase('pl-PL');
  const users = (options?.users ?? []).filter(
    (user) =>
      !term || user.displayName.toLocaleLowerCase('pl-PL').includes(term)
  );

  function setMode(mode: FileAccess['mode']) {
    if (mode === 'inherit') onChange(defaultFileAccess(parentId));
    else onChange({ ...value, mode: 'restricted' });
  }

  return (
    <section className="files-section files-access">
      <div className="files-section-title">
        <h3>Dostęp</h3>
        <LockKeyhole size={16} className="files-muted" />
      </div>
      {parentId !== null && (
        <div
          className="files-access-modes"
          role="group"
          aria-label="Zakres dostępu"
        >
          <label className="files-access-option">
            <input
              type="radio"
              name="files-access-mode"
              checked={value.mode === 'inherit'}
              disabled={disabled}
              onChange={() => setMode('inherit')}
            />
            Odziedzicz dostęp
          </label>
          <label className="files-access-option">
            <input
              type="radio"
              name="files-access-mode"
              checked={value.mode === 'restricted'}
              disabled={disabled}
              onChange={() => setMode('restricted')}
            />
            Własny dostęp
          </label>
        </div>
      )}

      {value.mode === 'inherit' ? (
        <p className="files-help">Dostęp taki sam jak w folderze nadrzędnym.</p>
      ) : (
        <>
          <label className="files-checkbox">
            <input
              type="checkbox"
              checked={value.wholeUnit}
              disabled={disabled}
              onChange={(event) =>
                onChange({
                  ...value,
                  wholeUnit: event.target.checked,
                  accountTypes: [],
                  userIds: [],
                  roleIds: [],
                })
              }
            />
            Cała jednostka
          </label>

          {!value.wholeUnit && (
            <>
              <div className="files-section-title">
                <strong>Grupy członkowskie</strong>
              </div>
              <div className="files-access-groups">
                {(Object.keys(FILE_GROUP_LABELS) as FileGroup[]).map(
                  (group) => (
                    <label key={group} className="files-checkbox">
                      <input
                        type="checkbox"
                        checked={value.accountTypes.includes(group)}
                        disabled={disabled}
                        onChange={() =>
                          onChange({
                            ...value,
                            accountTypes: toggle(value.accountTypes, group),
                          })
                        }
                      />
                      {FILE_GROUP_LABELS[group]}
                    </label>
                  )
                )}
              </div>

              {loading ? (
                <div className="files-message" role="status">
                  <Loader2 size={16} className="files-spin" />
                  <span>Wczytywanie odbiorców...</span>
                </div>
              ) : error ? (
                <div className="files-message files-message-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                  <button
                    type="button"
                    className="files-icon-button"
                    onClick={onRetry}
                    disabled={disabled}
                    aria-label="Odśwież odbiorców"
                  >
                    <RefreshCw size={17} />
                  </button>
                </div>
              ) : (
                options && (
                  <>
                    {!!options.roles.length && (
                      <>
                        <div className="files-section-title">
                          <strong>Role</strong>
                          <small className="files-muted">
                            {value.roleIds.length} wybranych
                          </small>
                        </div>
                        <div className="files-access-list">
                          {options.roles.map((role) => (
                            <label key={role.id} className="files-checkbox">
                              <input
                                type="checkbox"
                                checked={value.roleIds.includes(role.id)}
                                disabled={
                                  disabled ||
                                  (!value.roleIds.includes(role.id) &&
                                    value.roleIds.length >=
                                      FILE_LIMITS.audienceRoles)
                                }
                                onChange={() =>
                                  onChange({
                                    ...value,
                                    roleIds: toggle(value.roleIds, role.id),
                                  })
                                }
                              />
                              <span>{role.name}</span>
                            </label>
                          ))}
                        </div>
                      </>
                    )}
                    <div className="files-section-title">
                      <strong>Użytkownicy</strong>
                      <small className="files-muted">
                        {value.userIds.length} wybranych
                      </small>
                    </div>
                    <div className="files-search">
                      <Search size={16} />
                      <input
                        className="files-input"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Szukaj użytkownika..."
                        aria-label="Szukaj użytkownika"
                        disabled={disabled}
                      />
                      {search && (
                        <button
                          type="button"
                          className="files-icon-button files-search-clear"
                          onClick={() => setSearch('')}
                          aria-label="Wyczyść wyszukiwanie"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                    <div className="files-access-list">
                      {users.length ? (
                        users.map((user) => (
                          <label key={user.id} className="files-checkbox">
                            <input
                              type="checkbox"
                              checked={value.userIds.includes(user.id)}
                              disabled={
                                disabled ||
                                (!value.userIds.includes(user.id) &&
                                  value.userIds.length >=
                                    FILE_LIMITS.audienceUsers)
                              }
                              onChange={() =>
                                onChange({
                                  ...value,
                                  userIds: toggle(value.userIds, user.id),
                                })
                              }
                            />
                            <span>{user.displayName}</span>
                            <small>{FILE_GROUP_LABELS[user.accountType]}</small>
                          </label>
                        ))
                      ) : (
                        <span className="files-muted">
                          Brak użytkowników do wyświetlenia.
                        </span>
                      )}
                    </div>
                  </>
                )
              )}
              {!value.accountTypes.length &&
                !value.userIds.length &&
                !value.roleIds.length && (
                  <p className="files-help">
                    Bez odbiorców dostęp mają twórca oraz osoby zarządzające
                    wszystkimi plikami.
                  </p>
                )}
            </>
          )}
          {parentId !== null && (
            <p className="files-help">
              Odbiorca musi mieć również dostęp do folderów nadrzędnych.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default function FilesAccess({ h }: { h: UseFilesReturn }) {
  const entry = h.selectedEntry;
  if (!entry || !entry.capabilities.canShare || !entry.access)
    return <p className="files-muted">Ustawienia dostępu są niedostępne.</p>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!h.busy) await h.saveAccess();
  }

  return (
    <form className="files-form" onSubmit={submit}>
      <div className="files-detail-intro">
        <span className="files-entry-icon">
          <LockKeyhole size={21} />
        </span>
        <div>
          <strong>{entry.name}</strong>
          <small className="files-muted">
            {entry.kind === 'folder' ? 'Folder' : 'Plik'}
          </small>
        </div>
      </div>
      <FileAccessFields
        value={h.accessForm}
        parentId={entry.parentId}
        options={h.accessOptions}
        loading={h.accessOptionsLoading}
        error={h.accessOptionsError}
        disabled={h.busy}
        onChange={h.updateAccessForm}
        onRetry={h.refreshAccessOptions}
      />
      <div className="files-dialog-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={h.busy}
          onClick={h.closePanel}
        >
          <X size={17} /> Anuluj
        </button>
        <button type="submit" className="btn btn-primary" disabled={h.busy}>
          {h.busy ? (
            <Loader2 className="files-spin" size={17} />
          ) : (
            <Save size={17} />
          )}{' '}
          Zapisz dostęp
        </button>
      </div>
    </form>
  );
}

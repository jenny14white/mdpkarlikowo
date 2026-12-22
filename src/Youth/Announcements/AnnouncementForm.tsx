import { Dropdown } from '../../../components/Dropdown';
import { DatePicker } from '../../../components/DatePicker';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Megaphone,
  X,
  Save,
  Users,
  CalendarDays,
  Settings2,
  Search,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { UseYouthAnnouncementsReturn } from '../../../hooks/useYouthAnnouncements';
import {
  ANNOUNCEMENT_LIMITS,
  ANNOUNCEMENT_GROUP_LABELS,
  ANNOUNCEMENT_PRIORITY_LABELS,
  type AnnouncementGroup,
  type AnnouncementPriority,
  type AnnouncementAudience,
} from '../../../types/announcement';

interface AnnouncementFormProps {
  h: UseYouthAnnouncementsReturn;
}

const WARSAW_FORMATTER = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function toDateTimeInput(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return '';
  }

  const parts = WARSAW_FORMATTER.formatToParts(new Date(value));

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return (
    `${get('year')}-${get('month')}-${get('day')}` +
    `T${get('hour')}:${get('minute')}`
  );
}

function fromDateTimeInput(value: string): number | null {
  if (!value) return null;

  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    throw new Error('Nieprawidłowa data lub godzina.');
  }

  const utc = Date.parse(`${value}:00Z`);

  if (!Number.isFinite(utc)) {
    throw new Error('Nieprawidłowa data.');
  }

  const candidates = [utc - 60 * 60 * 1000, utc - 120 * 60 * 1000].filter(
    (candidate) => toDateTimeInput(candidate) === value,
  );

  if (candidates.length === 0) {
    throw new Error('Wybrana godzina nie istnieje w strefie Europe/Warsaw.');
  }

  if (candidates.length > 1) {
    throw new Error(
      'Wybrana godzina jest niejednoznaczna z powodu zmiany czasu. Wybierz inną godzinę.',
    );
  }

  return candidates[0];
}

function toggleValue<T>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function calendarDate(value: string): Date | null {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

function calendarDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0',
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

export function AnnouncementForm({ h }: AnnouncementFormProps) {
  const editing = h.panelMode === 'edit';

  const form = h.form;

  const [userSearch, setUserSearch] = useState('');

  const [roleSearch, setRoleSearch] = useState('');

  const [localError, setLocalError] = useState<string | null>(null);

  const [visibleFrom, setVisibleFrom] = useState(() =>
    toDateTimeInput(form.visibleFrom),
  );

  const [visibleUntil, setVisibleUntil] = useState(() =>
    toDateTimeInput(form.visibleUntil),
  );

  const [deadline, setDeadline] = useState(() =>
    toDateTimeInput(form.deadline),
  );

  const dialogRef = useRef<HTMLElement | null>(null);

  const titleRef = useRef<HTMLInputElement | null>(null);

  const busyRef = useRef(h.busy);

  const closeRef = useRef(h.closePanel);

  busyRef.current = h.busy;
  closeRef.current = h.closePanel;

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    titleRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
        ),
      ).filter((element) => element.getClientRects().length > 0);

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        event.preventDefault();
        return;
      }

      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !dialogRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !dialogRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;

      document.removeEventListener('keydown', handleKeyDown);

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  const canSave = editing ? h.canEdit : h.canCreate;

  const filteredUsers = h.audienceOptions.users.filter((user) =>
    user.displayName
      .toLocaleLowerCase('pl-PL')
      .includes(userSearch.trim().toLocaleLowerCase('pl-PL')),
  );

  const filteredRoles = h.audienceOptions.roles.filter((role) =>
    role.name
      .toLocaleLowerCase('pl-PL')
      .includes(roleSearch.trim().toLocaleLowerCase('pl-PL')),
  );

  function updateAudience(values: Partial<AnnouncementAudience>) {
    h.updateForm({
      audience: {
        ...form.audience,
        ...values,
      },
    });
  }

  function changeGroup(group: AnnouncementGroup) {
    updateAudience({
      accountTypes: toggleValue(form.audience.accountTypes, group),
    });
  }

  function changeUser(userId: string) {
    if (
      !form.audience.userIds.includes(userId) &&
      form.audience.userIds.length >= ANNOUNCEMENT_LIMITS.audienceUsers
    ) {
      setLocalError('Osiągnięto maksymalną liczbę odbiorców.');

      return;
    }

    setLocalError(null);

    updateAudience({
      userIds: toggleValue(form.audience.userIds, userId),
    });
  }

  function changeRole(roleId: string) {
    if (
      !form.audience.roleIds.includes(roleId) &&
      form.audience.roleIds.length >= ANNOUNCEMENT_LIMITS.audienceRoles
    ) {
      setLocalError('Osiągnięto maksymalną liczbę ról.');

      return;
    }

    setLocalError(null);

    updateAudience({
      roleIds: toggleValue(form.audience.roleIds, roleId),
    });
  }

  function changeDate(
    field: 'visibleFrom' | 'visibleUntil' | 'deadline',
    value: string,
  ) {
    setLocalError(null);

    if (field === 'visibleFrom') {
      setVisibleFrom(value);
    } else if (field === 'visibleUntil') {
      setVisibleUntil(value);
    } else {
      setDeadline(value);
    }

    try {
      const parsed = fromDateTimeInput(value);

      if (field === 'visibleFrom') {
        h.updateForm({
          visibleFrom: parsed ?? 0,
        });
      } else if (field === 'visibleUntil') {
        h.updateForm({
          visibleUntil: parsed,
        });
      } else {
        h.updateForm({
          deadline: parsed,
        });
      }
    } catch (error) {
      setLocalError(
        error instanceof Error ? error.message : 'Nieprawidłowa data.',
      );
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (h.busy || !canSave) return;

    setLocalError(null);

    try {
      const start = fromDateTimeInput(visibleFrom);

      const end = fromDateTimeInput(visibleUntil);

      const due = fromDateTimeInput(deadline);

      if (start === null) {
        throw new Error('Podaj datę rozpoczęcia publikacji.');
      }

      if (end !== null && end <= start) {
        throw new Error(
          'Zakończenie publikacji musi być późniejsze od rozpoczęcia.',
        );
      }

      if (due !== null && due < start) {
        throw new Error(
          'Termin wykonania nie może być wcześniejszy od rozpoczęcia publikacji.',
        );
      }

      if (
        start !== form.visibleFrom ||
        end !== form.visibleUntil ||
        due !== form.deadline
      ) {
        h.updateForm({
          visibleFrom: start,
          visibleUntil: end,
          deadline: due,
        });

        throw new Error(
          'Zaktualizowano terminy. Sprawdź daty i ponownie kliknij Zapisz.',
        );
      }

      if (
        !form.audience.allMdp &&
        !form.audience.accountTypes.length &&
        !form.audience.userIds.length &&
        !form.audience.roleIds.length
      ) {
        throw new Error('Wybierz przynajmniej jednego odbiorcę.');
      }

      await h.saveAnnouncement();
    } catch (error) {
      setLocalError(
        error instanceof Error
          ? error.message
          : 'Nie udało się zapisać ogłoszenia.',
      );
    }
  }

  const error = localError || h.formError;

  return (
    <div className="youth-announcements-overlay">
      <section
        ref={dialogRef}
        className="panel youth-announcements-dialog is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-form-title"
      >
        <div className="youth-announcements-dialog-heading">
          <h2 id="announcement-form-title">
            <Megaphone size={21} />

            {editing ? 'Edytuj ogłoszenie' : 'Nowe ogłoszenie'}
          </h2>

          <button
            type="button"
            className="youth-announcements-icon-button"
            aria-label="Zamknij formularz"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={21} />
          </button>
        </div>

        <form
          className="youth-announcements-form"
          onSubmit={(event) => void submit(event)}
        >
          <div className="youth-announcements-field">
            <label htmlFor="announcement-title">Tytuł ogłoszenia *</label>

            <input
              ref={titleRef}
              id="announcement-title"
              type="text"
              value={form.title}
              placeholder="Wprowadź tytuł ogłoszenia"
              minLength={2}
              maxLength={ANNOUNCEMENT_LIMITS.title}
              required
              disabled={h.busy}
              onChange={(event) =>
                h.updateForm({
                  title: event.target.value,
                })
              }
            />

            <small className="youth-announcements-counter">
              {form.title.length}
              {' / '}
              {ANNOUNCEMENT_LIMITS.title}
            </small>
          </div>

          <div className="youth-announcements-field">
            <label htmlFor="announcement-description">Treść ogłoszenia *</label>

            <textarea
              id="announcement-description"
              value={form.description}
              placeholder="Wpisz informacje, zadania lub instrukcje dla druhów..."
              rows={7}
              required
              maxLength={ANNOUNCEMENT_LIMITS.description}
              disabled={h.busy}
              onChange={(event) =>
                h.updateForm({
                  description: event.target.value,
                })
              }
            />

            <small className="youth-announcements-counter">
              {form.description.length}
              {' / '}
              {ANNOUNCEMENT_LIMITS.description}
            </small>
          </div>

          <div className="youth-announcements-field">
            <Dropdown
              label="Priorytet"
              value={form.priority}
              disabled={h.busy}
              options={Object.entries(ANNOUNCEMENT_PRIORITY_LABELS).map(
                ([value, label]) => ({ value, label }),
              )}
              onChange={(value) =>
                h.updateForm({ priority: value as AnnouncementPriority })
              }
            />
          </div>

          <section className="youth-announcements-form-section">
            <h3>
              <CalendarDays size={18} />
              Terminy
            </h3>

            <div className="youth-announcements-form-grid">
              <div className="youth-announcements-field">
                <DatePicker
                  label="Widoczne od *"
                  value={calendarDate(visibleFrom)}
                  disabled={h.busy}
                  inline
                  onChange={(date) =>
                    changeDate(
                      'visibleFrom',
                      `${calendarDay(date)}T${visibleFrom.slice(11) || '12:00'}`,
                    )
                  }
                />
                <label htmlFor="visibleFrom-time">Godzina</label>
                <input
                  id="visibleFrom-time"
                  type="time"
                  value={visibleFrom.slice(11)}
                  disabled={h.busy || !visibleFrom}
                  onChange={(event) => {
                    if (event.target.value)
                      changeDate(
                        'visibleFrom',
                        `${visibleFrom.slice(0, 10)}T${event.target.value}`,
                      );
                  }}
                />
              </div>

              <div className="youth-announcements-field">
                <DatePicker
                  label="Widoczne do"
                  value={calendarDate(visibleUntil)}
                  disabled={h.busy}
                  inline
                  onChange={(date) =>
                    changeDate(
                      'visibleUntil',
                      `${calendarDay(date)}T${
                        visibleUntil.slice(11) || '12:00'
                      }`,
                    )
                  }
                  minDate={calendarDate(visibleFrom) ?? undefined}
                  onClear={() => changeDate('visibleUntil', '')}
                />
                <label htmlFor="visibleUntil-time">Godzina</label>
                <input
                  id="visibleUntil-time"
                  type="time"
                  value={visibleUntil.slice(11)}
                  disabled={h.busy || !visibleUntil}
                  onChange={(event) => {
                    if (event.target.value)
                      changeDate(
                        'visibleUntil',
                        `${visibleUntil.slice(0, 10)}T${event.target.value}`,
                      );
                  }}
                />

                <small>Pozostaw puste, aby nie ustalać daty zakończenia.</small>
              </div>
            </div>

            <div className="youth-announcements-field">
              <DatePicker
                label="Termin wykonania zadania"
                value={calendarDate(deadline)}
                disabled={h.busy}
                inline
                onChange={(date) =>
                  changeDate(
                    'deadline',
                    `${calendarDay(date)}T${deadline.slice(11) || '12:00'}`,
                  )
                }
                minDate={calendarDate(visibleFrom) ?? undefined}
                onClear={() => changeDate('deadline', '')}
              />
              <label htmlFor="deadline-time">Godzina</label>
              <input
                id="deadline-time"
                type="time"
                value={deadline.slice(11)}
                disabled={h.busy || !deadline}
                onChange={(event) => {
                  if (event.target.value)
                    changeDate(
                      'deadline',
                      `${deadline.slice(0, 10)}T${event.target.value}`,
                    );
                }}
              />

              <small>
                Opcjonalny termin wykonania zadania przez odbiorców.
              </small>
            </div>

            <small className="youth-announcements-muted">
              Wszystkie daty i godziny dotyczą strefy czasowej Europe/Warsaw.
            </small>
          </section>

          {h.canManageAudience ? (
            <section className="youth-announcements-form-section">
              <h3>
                <Users size={18} />
                Odbiorcy ogłoszenia
              </h3>

              <label className="youth-announcements-check">
                <input
                  type="checkbox"
                  checked={form.audience.allMdp}
                  disabled={h.busy}
                  onChange={(event) =>
                    updateAudience({
                      allMdp: event.target.checked,
                    })
                  }
                />

                <span>
                  Wszyscy druhowie MDP
                  <small>
                    Ogłoszenie dla wszystkich uprawnionych kont członków MDP.
                  </small>
                </span>
              </label>

              <div className="youth-announcements-audience-heading">
                Grupy użytkowników
              </div>

              {(
                Object.entries(ANNOUNCEMENT_GROUP_LABELS) as [
                  AnnouncementGroup,
                  string,
                ][]
              ).map(([group, label]) => (
                <label key={group} className="youth-announcements-check">
                  <input
                    type="checkbox"
                    checked={
                      form.audience.accountTypes.includes(group) ||
                      (group === 'mdp' && form.audience.allMdp)
                    }
                    disabled={
                      h.busy || (group === 'mdp' && form.audience.allMdp)
                    }
                    onChange={() => changeGroup(group)}
                  />

                  <span>{label}</span>
                </label>
              ))}

              {h.audienceLoading ? (
                <div className="youth-announcements-muted">
                  <Loader2 size={17} className="youth-spin" /> Wczytywanie
                  użytkowników i ról…
                </div>
              ) : h.audienceError ? (
                <div className="youth-announcements-error" role="alert">
                  <AlertCircle size={18} />

                  <span>{h.audienceError}</span>
                </div>
              ) : (
                <>
                  <div className="youth-announcements-audience-heading">
                    Konkretni użytkownicy
                    <small>Wybrano: {form.audience.userIds.length}</small>
                  </div>

                  <div className="youth-announcements-search">
                    <Search size={16} />

                    <input
                      type="search"
                      value={userSearch}
                      placeholder="Szukaj imienia i nazwiska..."
                      aria-label="Szukaj odbiorców"
                      disabled={h.busy}
                      onChange={(event) => setUserSearch(event.target.value)}
                    />
                  </div>

                  <div className="youth-announcements-audience-list">
                    {filteredUsers.length ? (
                      filteredUsers.map((user) => (
                        <label
                          key={user.id}
                          className="youth-announcements-check"
                        >
                          <input
                            type="checkbox"
                            checked={form.audience.userIds.includes(user.id)}
                            disabled={h.busy}
                            onChange={() => changeUser(user.id)}
                          />

                          <span>
                            {user.displayName}

                            <small>
                              {ANNOUNCEMENT_GROUP_LABELS[user.accountType]}
                            </small>
                          </span>
                        </label>
                      ))
                    ) : (
                      <p className="youth-announcements-muted">
                        Brak użytkowników.
                      </p>
                    )}
                  </div>

                  <div className="youth-announcements-audience-heading">
                    Wybrane role
                    <small>Wybrano: {form.audience.roleIds.length}</small>
                  </div>

                  <div className="youth-announcements-search">
                    <Search size={16} />

                    <input
                      type="search"
                      value={roleSearch}
                      placeholder="Szukaj roli..."
                      aria-label="Szukaj ról"
                      disabled={h.busy}
                      onChange={(event) => setRoleSearch(event.target.value)}
                    />
                  </div>

                  <div className="youth-announcements-audience-list">
                    {filteredRoles.length ? (
                      filteredRoles.map((role) => (
                        <label
                          key={role.id}
                          className="youth-announcements-check"
                        >
                          <input
                            type="checkbox"
                            checked={form.audience.roleIds.includes(role.id)}
                            disabled={h.busy}
                            onChange={() => changeRole(role.id)}
                          />

                          <span>{role.name}</span>
                        </label>
                      ))
                    ) : (
                      <p className="youth-announcements-muted">
                        Brak dostępnych ról.
                      </p>
                    )}
                  </div>
                </>
              )}

              <small className="youth-announcements-muted">
                Odbiorcy z wybranych grup, ról i indywidualnych kont zostaną
                połączeni bez powtórzeń.
              </small>
            </section>
          ) : (
            <p>
              {h.panelMode === 'edit'
                ? 'Odbiorcy pozostają bez zmian.'
                : 'Odbiorcy: wszyscy druhowie MDP.'}{' '}
              Zmiana odbiorców wymaga dodatkowego uprawnienia.
            </p>
          )}

          <section className="youth-announcements-form-section">
            <h3>
              <Settings2 size={18} />
              Dodatkowe ustawienia
            </h3>

            <label className="youth-announcements-check">
              <input
                type="checkbox"
                checked={form.pinned}
                disabled={h.busy}
                onChange={(event) =>
                  h.updateForm({
                    pinned: event.target.checked,
                  })
                }
              />

              <span>
                Przypnij ogłoszenie na górze
                <small>
                  Ogłoszenie będzie wyświetlane przed standardowymi wpisami.
                </small>
              </span>
            </label>

            <label className="youth-announcements-check">
              <input
                type="checkbox"
                checked={form.requiresConfirmation}
                disabled={h.busy}
                onChange={(event) =>
                  h.updateForm({
                    requiresConfirmation: event.target.checked,
                  })
                }
              />

              <span>
                Wymagaj potwierdzenia zapoznania się
                <small>
                  Uprawnieni zarządzający będą mogli sprawdzić potwierdzenia
                  odbiorców.
                </small>
              </span>
            </label>
          </section>

          {!editing && (
            <p className="youth-announcements-muted">
              Nowe ogłoszenie zostanie zapisane jako szkic. Po zapisaniu będzie
              można je opublikować.
            </p>
          )}

          {error && (
            <div className="youth-announcements-error" role="alert">
              <AlertCircle size={19} />

              <span>{error}</span>
            </div>
          )}

          <div className="youth-announcements-dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={h.closePanel}
            >
              Anuluj
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={h.busy || !canSave || h.audienceLoading}
            >
              {h.busy ? (
                <Loader2 size={17} className="youth-spin" />
              ) : (
                <Save size={17} />
              )}

              {h.busy
                ? 'Zapisywanie…'
                : editing
                  ? 'Zapisz zmiany'
                  : 'Zapisz szkic'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default AnnouncementForm;

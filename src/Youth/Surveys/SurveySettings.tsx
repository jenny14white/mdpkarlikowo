import { Dropdown } from '../../../components/Dropdown';
import { DatePicker } from '../../../components/DatePicker';
import { useState } from 'react';
import {
  ShieldCheck,
  Users,
  Repeat,
  CalendarDays,
  Settings2,
  Search,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { UseYouthSurveysReturn } from '../../../hooks/useYouthSurveys';
import {
  ANNOUNCEMENT_GROUP_LABELS,
  ANNOUNCEMENT_LIMITS,
  type AnnouncementAudience,
  type AnnouncementGroup,
} from '../../../types/announcement';
import { SURVEY_LIMITS } from '../../../types/survey';

const formatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function formatInputDate(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value <= 0) {
    return '';
  }

  return formatter.format(new Date(value)).replace(' ', 'T');
}

function parseInputDate(value: string): number | null {
  if (!value) return null;

  const utc = Date.parse(`${value}:00Z`);

  if (!Number.isFinite(utc)) {
    throw new Error('Nieprawidłowa data.');
  }

  const candidates = [utc - 3600000, utc - 7200000].filter(
    (candidate) => formatInputDate(candidate) === value,
  );

  if (candidates.length !== 1) {
    throw new Error(
      'Wybrana godzina jest nieprawidłowa lub niejednoznaczna z powodu zmiany czasu.',
    );
  }

  return candidates[0];
}

function toggle<T>(items: T[], value: T): T[] {
  return items.includes(value)
    ? items.filter((item) => item !== value)
    : [...items, value];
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

export function SurveySettings({ h }: { h: UseYouthSurveysReturn }) {
  const { form } = h;
  const { settings, audience } = form;

  const [userSearch, setUserSearch] = useState('');
  const [roleSearch, setRoleSearch] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  const disabled = h.busy;

  const anonymous = settings.privacy === 'anonymous';
  const multiple = settings.submissionMode === 'multiple';

  const users = h.audienceOptions.users.filter((user) =>
    user.displayName
      .toLocaleLowerCase('pl-PL')
      .includes(userSearch.trim().toLocaleLowerCase('pl-PL')),
  );

  const roles = h.audienceOptions.roles.filter((role) =>
    role.name
      .toLocaleLowerCase('pl-PL')
      .includes(roleSearch.trim().toLocaleLowerCase('pl-PL')),
  );

  function updateAudience(values: Partial<AnnouncementAudience>) {
    h.updateForm({
      audience: {
        ...audience,
        ...values,
      },
    });
  }

  function changeDate(field: 'startsAt' | 'endsAt', value: string) {
    setDateError(null);

    try {
      const parsed = parseInputDate(value);

      if (field === 'startsAt') {
        h.updateForm({
          startsAt: parsed ?? 0,
        });
      } else {
        h.updateForm({
          endsAt: parsed,
        });
      }
    } catch (error) {
      h.updateForm(field === 'startsAt' ? { startsAt: 0 } : { endsAt: 0 });

      setDateError(
        error instanceof Error ? error.message : 'Nieprawidłowa data.',
      );
    }
  }

  return (
    <>
      <section className="youth-surveys-section">
        <h3>
          <ShieldCheck size={19} />
          Prywatność odpowiedzi
        </h3>

        <label
          className={
            'youth-surveys-setting-option' + (!anonymous ? ' is-selected' : '')
          }
        >
          <input
            type="radio"
            name="survey-privacy"
            checked={!anonymous}
            disabled={disabled}
            onChange={() =>
              h.updateSettings({
                privacy: 'named',
              })
            }
          />

          <span>
            <strong>Ankieta imienna</strong>

            <small>
              Uprawnieni zarządzający będą mogli zobaczyć imię i nazwisko
              respondenta oraz jego odpowiedzi.
            </small>
          </span>
        </label>

        <label
          className={
            'youth-surveys-setting-option' + (anonymous ? ' is-selected' : '')
          }
        >
          <input
            type="radio"
            name="survey-privacy"
            checked={anonymous}
            disabled={disabled}
            onChange={() =>
              h.updateSettings({
                privacy: 'anonymous',
                allowEditResponse: false,
              })
            }
          />

          <span>
            <strong>Ankieta anonimowa</strong>

            <small>
              Wyniki i raporty nie będą zawierały danych identyfikujących
              respondentów.
            </small>
          </span>
        </label>

        {anonymous && (
          <div className="youth-surveys-privacy-info">
            <ShieldCheck size={20} />

            <span>
              W trybie anonimowym zarządzający otrzymają wyniki zbiorcze bez
              listy respondentów. Edycja przesłanych odpowiedzi będzie
              niedostępna. Odpowiedzi tekstowe nie powinny zawierać danych
              osobowych.
            </span>
          </div>
        )}
      </section>

      <section className="youth-surveys-section">
        <h3>
          <Repeat size={19} />
          Liczba wypełnień formularza
        </h3>

        <label
          className={
            'youth-surveys-setting-option' + (!multiple ? ' is-selected' : '')
          }
        >
          <input
            type="radio"
            name="survey-submission-mode"
            checked={!multiple}
            disabled={disabled}
            onChange={() =>
              h.updateSettings({
                submissionMode: 'single',
                maxSubmissions: 1,
              })
            }
          />

          <span>
            <strong>Jednokrotne wypełnienie</strong>

            <small>
              Każdy uprawniony użytkownik może przesłać formularz tylko jeden
              raz.
            </small>
          </span>
        </label>

        <label
          className={
            'youth-surveys-setting-option' + (multiple ? ' is-selected' : '')
          }
        >
          <input
            type="radio"
            name="survey-submission-mode"
            checked={multiple}
            disabled={disabled}
            onChange={() =>
              h.updateSettings({
                submissionMode: 'multiple',
                maxSubmissions: null,
              })
            }
          />

          <span>
            <strong>Wielokrotne wypełnienie</strong>

            <small>Użytkownik może przesłać więcej niż jeden formularz.</small>
          </span>
        </label>

        {multiple && (
          <>
            <div className="youth-surveys-field">
              <Dropdown
                label="Limit wypełnień na użytkownika"
                value={
                  settings.maxSubmissions === null
                    ? 'unlimited'
                    : String(settings.maxSubmissions)
                }
                disabled={disabled}
                options={[
                  { value: 'unlimited', label: 'Bez limitu' },
                  ...Array.from(
                    { length: SURVEY_LIMITS.maxSubmissions - 1 },
                    (_, index) => ({
                      value: String(index + 2),
                      label: `${index + 2} wypełnień`,
                    }),
                  ),
                ]}
                onChange={(value) =>
                  h.updateSettings({
                    maxSubmissions:
                      value === 'unlimited' ? null : Number(value),
                  })
                }
              />
            </div>

            <p className="youth-surveys-muted">
              Każde przesłanie formularza będzie liczone jako osobny zestaw
              odpowiedzi.
            </p>
          </>
        )}

        {!anonymous && (
          <label className="youth-surveys-check">
            <input
              type="checkbox"
              checked={settings.allowEditResponse}
              disabled={disabled}
              onChange={(event) =>
                h.updateSettings({
                  allowEditResponse: event.target.checked,
                })
              }
            />

            <span>
              Zezwalaj na edycję odpowiedzi
              <small>
                Uczestnik będzie mógł zmienić wcześniej przesłane odpowiedzi
                podczas trwania ankiety.
              </small>
            </span>
          </label>
        )}
      </section>

      <section className="youth-surveys-section">
        <h3>
          <CalendarDays size={19} />
          Terminy ankiety
        </h3>

        <div className="youth-surveys-form-grid">
          <div className="youth-surveys-field">
            <DatePicker
              label="Rozpoczęcie *"
              value={calendarDate(formatInputDate(form.startsAt))}
              disabled={disabled}
              inline
              onChange={(date) =>
                changeDate(
                  'startsAt',
                  `${calendarDay(date)}T${
                    formatInputDate(form.startsAt).slice(11) || '12:00'
                  }`,
                )
              }
            />
            <label htmlFor="startsAt-time">Godzina</label>
            <input
              id="startsAt-time"
              type="time"
              value={formatInputDate(form.startsAt).slice(11)}
              disabled={disabled || !formatInputDate(form.startsAt)}
              onChange={(event) => {
                if (event.target.value)
                  changeDate(
                    'startsAt',
                    `${formatInputDate(form.startsAt).slice(0, 10)}T${
                      event.target.value
                    }`,
                  );
              }}
            />
          </div>

          <div className="youth-surveys-field">
            <DatePicker
              label="Zakończenie"
              value={calendarDate(formatInputDate(form.endsAt))}
              disabled={disabled}
              inline
              onChange={(date) =>
                changeDate(
                  'endsAt',
                  `${calendarDay(date)}T${
                    formatInputDate(form.endsAt).slice(11) || '12:00'
                  }`,
                )
              }
              minDate={
                calendarDate(formatInputDate(form.startsAt)) ?? undefined
              }
              onClear={() => changeDate('endsAt', '')}
            />
            <label htmlFor="endsAt-time">Godzina</label>
            <input
              id="endsAt-time"
              type="time"
              value={formatInputDate(form.endsAt).slice(11)}
              disabled={disabled || !formatInputDate(form.endsAt)}
              onChange={(event) => {
                if (event.target.value)
                  changeDate(
                    'endsAt',
                    `${formatInputDate(form.endsAt).slice(0, 10)}T${
                      event.target.value
                    }`,
                  );
              }}
            />

            <small>
              Pozostaw puste, aby ankieta nie miała terminu zakończenia.
            </small>
          </div>
        </div>

        <p className="youth-surveys-muted">Strefa czasowa: Europe/Warsaw.</p>

        {dateError && (
          <div className="youth-surveys-error" role="alert">
            <AlertCircle size={18} />
            <span>{dateError}</span>
          </div>
        )}
      </section>

      {h.canManageAudience ? (
        <section className="youth-surveys-section">
          <h3>
            <Users size={19} />
            Odbiorcy ankiety
          </h3>

          <label className="youth-surveys-check">
            <input
              type="checkbox"
              checked={audience.allMdp}
              disabled={disabled}
              onChange={(event) =>
                updateAudience({
                  allMdp: event.target.checked,
                })
              }
            />

            <span>
              Wszyscy druhowie MDP
              <small>
                Ankieta dostępna dla wszystkich uprawnionych członków MDP.
              </small>
            </span>
          </label>

          <div className="youth-surveys-audience-heading">
            Grupy użytkowników
          </div>

          {(
            Object.entries(ANNOUNCEMENT_GROUP_LABELS) as [
              AnnouncementGroup,
              string,
            ][]
          ).map(([group, label]) => (
            <label key={group} className="youth-surveys-check">
              <input
                type="checkbox"
                checked={
                  audience.accountTypes.includes(group) ||
                  (group === 'mdp' && audience.allMdp)
                }
                disabled={disabled || (group === 'mdp' && audience.allMdp)}
                onChange={() =>
                  updateAudience({
                    accountTypes: toggle(audience.accountTypes, group),
                  })
                }
              />

              <span>{label}</span>
            </label>
          ))}

          {h.audienceLoading ? (
            <p className="youth-surveys-muted">
              <Loader2 size={17} className="youth-spin" /> Wczytywanie
              odbiorców…
            </p>
          ) : h.audienceError ? (
            <div className="youth-surveys-error" role="alert">
              <AlertCircle size={18} />
              <span>{h.audienceError}</span>
            </div>
          ) : (
            <>
              <div className="youth-surveys-audience-heading">
                Konkretni użytkownicy
                <small>
                  {audience.userIds.length}
                  {' / '}
                  {ANNOUNCEMENT_LIMITS.audienceUsers}
                </small>
              </div>

              <div className="youth-surveys-search">
                <Search size={16} />

                <input
                  type="search"
                  placeholder="Szukaj użytkowników..."
                  aria-label="Szukaj użytkowników"
                  value={userSearch}
                  disabled={disabled}
                  onChange={(event) => setUserSearch(event.target.value)}
                />
              </div>

              <div className="youth-surveys-audience-list">
                {users.length ? (
                  users.map((user) => {
                    const checked = audience.userIds.includes(user.id);

                    return (
                      <label key={user.id} className="youth-surveys-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={
                            disabled ||
                            (!checked &&
                              audience.userIds.length >=
                                ANNOUNCEMENT_LIMITS.audienceUsers)
                          }
                          onChange={() =>
                            updateAudience({
                              userIds: toggle(audience.userIds, user.id),
                            })
                          }
                        />

                        <span>
                          {user.displayName}

                          <small>
                            {ANNOUNCEMENT_GROUP_LABELS[user.accountType]}
                          </small>
                        </span>
                      </label>
                    );
                  })
                ) : (
                  <p className="youth-surveys-muted">Brak użytkowników.</p>
                )}
              </div>

              <div className="youth-surveys-audience-heading">
                Wybrane role
                <small>
                  {audience.roleIds.length}
                  {' / '}
                  {ANNOUNCEMENT_LIMITS.audienceRoles}
                </small>
              </div>

              <div className="youth-surveys-search">
                <Search size={16} />

                <input
                  type="search"
                  placeholder="Szukaj ról..."
                  aria-label="Szukaj ról"
                  value={roleSearch}
                  disabled={disabled}
                  onChange={(event) => setRoleSearch(event.target.value)}
                />
              </div>

              <div className="youth-surveys-audience-list">
                {roles.length ? (
                  roles.map((role) => {
                    const checked = audience.roleIds.includes(role.id);

                    return (
                      <label key={role.id} className="youth-surveys-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={
                            disabled ||
                            (!checked &&
                              audience.roleIds.length >=
                                ANNOUNCEMENT_LIMITS.audienceRoles)
                          }
                          onChange={() =>
                            updateAudience({
                              roleIds: toggle(audience.roleIds, role.id),
                            })
                          }
                        />

                        <span>{role.name}</span>
                      </label>
                    );
                  })
                ) : (
                  <p className="youth-surveys-muted">Brak dostępnych ról.</p>
                )}
              </div>
            </>
          )}

          <p className="youth-surveys-muted">
            Odbiorcy wybrani przez grupy, role i indywidualne konta zostaną
            połączeni bez powtórzeń.
          </p>
        </section>
      ) : (
        <p>
          {h.panelMode === 'edit'
            ? 'Odbiorcy pozostają bez zmian.'
            : 'Odbiorcy: wszyscy druhowie MDP.'}{' '}
          Zmiana odbiorców wymaga dodatkowego uprawnienia.
        </p>
      )}

      <section className="youth-surveys-section">
        <h3>
          <Settings2 size={19} />
          Dodatkowe ustawienia
        </h3>

        <label className="youth-surveys-check">
          <input
            type="checkbox"
            checked={settings.pinned}
            disabled={disabled}
            onChange={(event) =>
              h.updateSettings({
                pinned: event.target.checked,
              })
            }
          />

          <span>
            Przypnij ankietę
            <small>Formularz będzie wyświetlany na górze listy ankiet.</small>
          </span>
        </label>

        <label className="youth-surveys-check">
          <input
            type="checkbox"
            checked={settings.showResultsToParticipants}
            disabled={disabled}
            onChange={(event) =>
              h.updateSettings({
                showResultsToParticipants: event.target.checked,
              })
            }
          />

          <span>
            Udostępnij wyniki uczestnikom
            <small>
              Uczestnicy będą mogli zobaczyć dozwolone wyniki zbiorcze. Dane
              innych respondentów pozostaną niedostępne.
            </small>
          </span>
        </label>

        <div className="youth-surveys-field">
          <label htmlFor="survey-confirmation-message">
            Komunikat po przesłaniu formularza
          </label>

          <textarea
            id="survey-confirmation-message"
            value={settings.confirmationMessage}
            rows={3}
            maxLength={1000}
            disabled={disabled}
            placeholder="Dziękujemy za wypełnienie formularza."
            onChange={(event) =>
              h.updateSettings({
                confirmationMessage: event.target.value,
              })
            }
          />

          <small className="youth-surveys-counter">
            {settings.confirmationMessage.length}
            {' / 1000'}
          </small>
        </div>
      </section>
    </>
  );
}

export default SurveySettings;

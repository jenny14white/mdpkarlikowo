import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarCheck,
  User,
  Users,
  UserCheck,
  UserX,
  Clock,
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  Flame,
  Shield,
  ShieldCheck,
  Search,
  FilterX,
  History,
  FileText,
} from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import type { useAttendance } from '../../hooks/useAttendance';
import {
  ATTENDANCE_GROUP_LABELS,
  ATTENDANCE_GROUP_COLORS,
  ATTENDANCE_MEMBER_TYPE_OPTIONS,
  ATTENDANCE_MEMBER_STATUS_OPTIONS,
  calculateAttendanceDraftStatistics,
  filterAttendanceDraftEntries,
  formatAttendanceDate,
  validateAttendanceForm,
  type AttendanceMemberFilters,
} from '../../types/attendance';
import './AttendanceSummary.css';

interface AttendanceSummaryProps {
  h: ReturnType<typeof useAttendance>;
}

const defaultFilters: AttendanceMemberFilters = {
  search: '',
  accountType: 'all',
  status: 'all',
  selection: 'all',
};

const groups = [
  {
    value: 'mdp',
    icon: Flame,
  },
  {
    value: 'osp',
    icon: Shield,
  },
  {
    value: 'osp_management',
    icon: ShieldCheck,
  },
] as const;

const statuses = {
  present: {
    label: 'Obecny',
    icon: Check,
  },
  absent: {
    label: 'Nieobecny',
    icon: X,
  },
  excused: {
    label: 'Nieobecność usprawiedliwiona',
    icon: Clock,
  },
  unmarked: {
    label: 'Nieoznaczony',
    icon: AlertCircle,
  },
};

function formatPercentage(value: number) {
  return value.toLocaleString('pl-PL', {
    maximumFractionDigits: 1,
  });
}

export function AttendanceSummary({ h }: AttendanceSummaryProps) {
  const [filters, setFilters] = useState<AttendanceMemberFilters>({
    ...defaultFilters,
  });

  const editing = h.mode === 'edit';
  const creatingFromEvent = h.mode === 'createEvent';

  const selectedEntries = useMemo(
    () => h.form.entries.filter((entry) => entry.included),
    [h.form.entries],
  );

  const statistics = useMemo(
    () => calculateAttendanceDraftStatistics(selectedEntries),
    [selectedEntries],
  );

  const filteredEntries = useMemo(
    () => filterAttendanceDraftEntries(selectedEntries, filters, true),
    [selectedEntries, filters],
  );

  const validation = useMemo(
    () => validateAttendanceForm(h.form, creatingFromEvent),
    [h.form, creatingFromEvent],
  );

  const groupStatistics = useMemo(
    () =>
      groups.map((group) => {
        const entries = selectedEntries.filter(
          (entry) => entry.accountType === group.value,
        );

        return {
          ...group,
          label: ATTENDANCE_GROUP_LABELS[group.value],
          color: ATTENDANCE_GROUP_COLORS[group.value],
          ...calculateAttendanceDraftStatistics(entries),
        };
      }),
    [selectedEntries],
  );

  const eventName =
    h.eventOptions.find((option) => option.value === h.form.eventId)?.label ||
    (h.selectedList?.eventId === h.form.eventId
      ? h.selectedList?.eventName
      : null);

  const authorName = h.author?.displayName || 'Nieznany użytkownik';

  const originalAuthor = h.selectedList?.createdByName || authorName;

  const hasPermission = editing ? h.canEdit : h.canCreate;

  const canSave =
    validation.valid &&
    statistics.total > 0 &&
    statistics.unmarked === 0 &&
    hasPermission;

  const hasFilters =
    Boolean(filters.search.trim()) ||
    filters.accountType !== 'all' ||
    filters.status !== 'all';

  const entriesWithNotes = selectedEntries.filter(
    (entry) => entry.notes.trim().length > 0,
  ).length;

  const validationMessages = Array.from(
    new Set(
      Object.values(validation.errors).filter(
        (message): message is string =>
          typeof message === 'string' && message.trim().length > 0,
      ),
    ),
  );

  const statisticCards = [
    {
      label: 'Uczestnicy',
      value: statistics.total,
      icon: Users,
      className: 'total',
      color: 'var(--text)',
    },
    {
      label: 'Obecni',
      value: statistics.present,
      icon: UserCheck,
      className: 'present',
      color: '#22c55e',
    },
    {
      label: 'Nieobecni',
      value: statistics.absent,
      icon: UserX,
      className: 'absent',
      color: '#ef4444',
    },
    {
      label: 'Usprawiedliwieni',
      value: statistics.excused,
      icon: Clock,
      className: 'excused',
      color: '#f59e0b',
    },
    ...(statistics.unmarked > 0
      ? [
          {
            label: 'Nieoznaczeni',
            value: statistics.unmarked,
            icon: AlertCircle,
            className: 'unmarked',
            color: '#9299a3',
          },
        ]
      : []),
  ];

  const distribution = [
    {
      value: statistics.present,
      className: 'present',
    },
    {
      value: statistics.absent,
      className: 'absent',
    },
    {
      value: statistics.excused,
      className: 'excused',
    },
    {
      value: statistics.unmarked,
      className: 'unmarked',
    },
  ];

  const clearFilters = () => {
    setFilters({
      ...defaultFilters,
    });
  };

  const selectGroup = (accountType: AttendanceMemberFilters['accountType']) => {
    setFilters((previous) => ({
      ...defaultFilters,
      accountType: previous.accountType === accountType ? 'all' : accountType,
    }));
  };

  return (
    <div className="attendance-final-summary" aria-busy={h.busy}>
      <header className="attendance-final-heading">
        <div className="attendance-final-heading-content">
          <h2>Sprawdź listę przed zapisaniem</h2>

          <p>Sprawdź dane i oznaczenia obecności przed zapisaniem.</p>
        </div>
      </header>

      <div
        className={[
          'attendance-final-readiness',
          canSave ? 'ready' : 'not-ready',
        ].join(' ')}
        role={canSave ? 'status' : 'alert'}
      >
        <div className="attendance-final-readiness-icon">
          {canSave ? <CheckCircle2 size={21} /> : <AlertCircle size={21} />}
        </div>

        <div className="attendance-final-readiness-content">
          <strong>
            {canSave
              ? editing
                ? 'Zmiany są gotowe do zapisania'
                : 'Lista jest gotowa do zapisania'
              : 'Lista wymaga uzupełnienia'}
          </strong>

          {!canSave && (
            <>
              <p>
                Wróć do odpowiedniego etapu kreatora i popraw wymagane dane.
              </p>

              {validationMessages.length > 0 && (
                <ul className="attendance-final-validation-errors">
                  {validationMessages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              )}

              {statistics.total === 0 && !validation.errors.entries && (
                <p>Wybierz przynajmniej jednego uczestnika.</p>
              )}

              {statistics.unmarked > 0 && !validation.errors.entries && (
                <p>Nieoznaczeni uczestnicy: {statistics.unmarked}.</p>
              )}

              {!hasPermission && (
                <p>Nie posiadasz wymaganych uprawnień do zapisania listy.</p>
              )}
            </>
          )}
        </div>
      </div>

      <section className="attendance-final-information">
        <div className="attendance-final-information-header">
          <div className="attendance-final-information-name">
            <span>Nazwa listy obecności</span>

            <h3>{h.form.name.trim() || 'Nie podano nazwy'}</h3>
          </div>

          <span className="attendance-final-mode-badge">
            {editing
              ? 'Edycja listy'
              : creatingFromEvent
                ? 'Lista z wydarzenia'
                : 'Nowa lista'}
          </span>
        </div>

        <div className="attendance-final-information-grid">
          <div className="attendance-final-field">
            <CalendarDays size={17} />

            <div className="attendance-final-field-content">
              <span>Data listy</span>

              <strong>{formatAttendanceDate(h.form.date)}</strong>
            </div>
          </div>

          <div className="attendance-final-field">
            <User size={17} />

            <div className="attendance-final-field-content">
              <span>{editing ? 'Osoba edytująca' : 'Autor listy'}</span>

              <strong>{authorName}</strong>
            </div>
          </div>

          {editing && (
            <div className="attendance-final-field">
              <History size={17} />

              <div className="attendance-final-field-content">
                <span>Pierwotny autor</span>

                <strong>{originalAuthor}</strong>
              </div>
            </div>
          )}

          <div className="attendance-final-field">
            <CalendarCheck size={17} />

            <div className="attendance-final-field-content">
              <span>Powiązane wydarzenie</span>

              <strong
                className={
                  h.form.eventId ? undefined : 'attendance-final-muted'
                }
              >
                {h.form.eventId
                  ? eventName || 'Powiązane wydarzenie'
                  : 'Brak powiązania'}
              </strong>
            </div>
          </div>
        </div>

        {h.form.description.trim() && (
          <div className="attendance-final-description">
            <strong>Opis</strong>

            <p>{h.form.description}</p>
          </div>
        )}

        {h.form.eventId && (
          <div className="attendance-final-event-information">
            <Info size={15} />

            <p>
              Jedno wydarzenie może posiadać wiele niezależnych list obecności.
              Deklaracje udziału nie wpływają na zapisywaną obecność ani
              obliczaną frekwencję.
            </p>
          </div>
        )}
      </section>

      <section className="attendance-final-statistics-panel">
        <div className="attendance-final-section-header">
          <h3>Statystyki obecności</h3>

          <div className="attendance-final-rate-inline">
            <span>Frekwencja</span>

            <strong>
              {statistics.total > 0
                ? `${formatPercentage(statistics.percentage)}%`
                : '—'}
            </strong>
          </div>
        </div>

        <div
          className={[
            'attendance-final-statistics',
            statistics.unmarked > 0 ? 'has-unmarked' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {statisticCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.className}
                className={['attendance-final-stat-card', item.className].join(
                  ' ',
                )}
              >
                <div
                  className="attendance-final-stat-icon"
                  style={{ color: item.color }}
                >
                  <Icon size={19} />
                </div>

                <div className="attendance-final-stat-content">
                  <strong style={{ color: item.color }}>{item.value}</strong>

                  <span>{item.label}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="attendance-final-distribution">
          <div
            className="attendance-final-distribution-track"
            role="img"
            aria-label={`Obecni: ${statistics.present}, nieobecni: ${statistics.absent}, usprawiedliwieni: ${statistics.excused}, nieoznaczeni: ${statistics.unmarked}`}
          >
            {distribution.map((item) => (
              <div
                key={item.className}
                className={[
                  'attendance-final-distribution-segment',
                  item.className,
                ].join(' ')}
                style={{
                  width:
                    statistics.total > 0
                      ? `${(item.value / statistics.total) * 100}%`
                      : '0%',
                }}
              />
            ))}
          </div>

          <div className="attendance-final-distribution-footer">
            <span>
              Frekwencja: liczba obecnych w stosunku do wszystkich uczestników.
            </span>

            {entriesWithNotes > 0 && (
              <span>
                Z uwagami: <strong>{entriesWithNotes}</strong>
              </span>
            )}
          </div>
        </div>
      </section>

      <details className="aw-extra">
        <summary>Statystyki grup</summary>
        <section className="attendance-final-groups">
          <div className="attendance-final-section-header">
            <h3>Podsumowanie według grup</h3>

            {filters.accountType !== 'all' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={h.busy}
                onClick={clearFilters}
              >
                <FilterX size={14} />
                Pokaż wszystkich
              </button>
            )}
          </div>

          <div className="attendance-final-group-grid">
            {groupStatistics.map((group) => {
              const Icon = group.icon;

              const selected = filters.accountType === group.value;

              return (
                <button
                  key={group.value}
                  type="button"
                  className={[
                    'attendance-final-group-card',
                    group.value,
                    selected ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={h.busy || group.total === 0}
                  aria-pressed={selected}
                  aria-label={`Filtruj uczestników: ${group.label}`}
                  onClick={() => selectGroup(group.value)}
                >
                  <div className="attendance-final-group-header">
                    <div
                      className="attendance-final-group-icon"
                      style={{ color: group.color }}
                    >
                      <Icon size={19} />
                    </div>

                    <div className="attendance-final-group-name">
                      <strong style={{ color: group.color }}>
                        {group.label}
                      </strong>

                      <span>{group.total} uczestników</span>
                    </div>

                    <div className="attendance-final-group-percentage">
                      {group.total > 0
                        ? `${formatPercentage(group.percentage)}%`
                        : '—'}
                    </div>
                  </div>

                  <div className="attendance-final-group-statistics">
                    <div className="present" title="Obecni">
                      <Check size={14} />
                      <strong>{group.present}</strong>
                      <span>Obecni</span>
                    </div>

                    <div className="absent" title="Nieobecni">
                      <X size={14} />
                      <strong>{group.absent}</strong>
                      <span>Nieobecni</span>
                    </div>

                    <div className="excused" title="Usprawiedliwieni">
                      <Clock size={14} />
                      <strong>{group.excused}</strong>
                      <span>Uspraw.</span>
                    </div>

                    {group.unmarked > 0 && (
                      <div className="unmarked" title="Nieoznaczeni">
                        <AlertCircle size={14} />
                        <strong>{group.unmarked}</strong>
                        <span>Nieozn.</span>
                      </div>
                    )}
                  </div>

                  <div
                    className="attendance-final-group-rate-track"
                    aria-hidden="true"
                  >
                    <div
                      className="attendance-final-group-rate-fill"
                      style={{
                        width: `${group.percentage}%`,
                        backgroundColor: group.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </details>
      <details className="aw-extra">
        <summary>Sprawdź uczestników i uwagi ({statistics.total})</summary>
        <section className="attendance-final-members-panel">
          <div className="attendance-final-members-header">
            <div className="attendance-final-section-title">
              <h3>Lista uczestników</h3>

              <p>Końcowy podgląd obecności i uwag.</p>
            </div>

            <span className="attendance-final-members-count">
              <Users size={15} />
              <strong>{statistics.total}</strong>
              uczestników
            </span>
          </div>

          <div className="attendance-final-filters">
            <div className="attendance-final-search">
              <label className="form-label" htmlFor="attendance-final-search">
                Wyszukaj uczestnika
              </label>

              <div className="attendance-final-search-input">
                <Search size={16} />

                <input
                  id="attendance-final-search"
                  type="search"
                  className="form-input"
                  placeholder="Imię lub nazwisko..."
                  value={filters.search}
                  disabled={h.busy}
                  autoComplete="off"
                  onChange={(event) =>
                    setFilters((previous) => ({
                      ...previous,
                      search: event.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <Dropdown
              label="Grupa członków"
              value={filters.accountType}
              options={ATTENDANCE_MEMBER_TYPE_OPTIONS}
              disabled={h.busy}
              onChange={(value) =>
                setFilters((previous) => ({
                  ...previous,
                  accountType: value as AttendanceMemberFilters['accountType'],
                }))
              }
            />

            <Dropdown
              label="Status obecności"
              value={filters.status}
              options={ATTENDANCE_MEMBER_STATUS_OPTIONS}
              disabled={h.busy}
              onChange={(value) =>
                setFilters((previous) => ({
                  ...previous,
                  status: value as AttendanceMemberFilters['status'],
                }))
              }
            />

            <button
              type="button"
              className="btn btn-secondary attendance-final-clear-filters"
              disabled={h.busy || !hasFilters}
              onClick={clearFilters}
            >
              <FilterX size={16} />
              Wyczyść
            </button>
          </div>

          <div className="attendance-final-table-information">
            <span>
              Wyświetlono <strong>{filteredEntries.length}</strong>
              {' z '}
              {statistics.total}
            </span>

            <span>Podgląd bez możliwości edycji</span>
          </div>

          {filteredEntries.length > 0 ? (
            <div className="table-wrapper attendance-final-table-wrapper">
              <table className="data-table attendance-final-table">
                <thead>
                  <tr>
                    <th scope="col">Lp.</th>

                    <th scope="col">Imię i nazwisko</th>

                    <th scope="col">Grupa</th>

                    <th scope="col">Obecność</th>

                    <th scope="col">Uwagi</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredEntries.map((entry, index) => {
                    const status = entry.status || 'unmarked';

                    const statusDefinition = statuses[status];

                    const StatusIcon = statusDefinition.icon;

                    const group = groups.find(
                      (item) => item.value === entry.accountType,
                    );

                    const GroupIcon = group?.icon || Users;

                    return (
                      <tr
                        key={entry.memberId}
                        className={[
                          'attendance-final-member-row',
                          `status-${status}`,
                        ].join(' ')}
                      >
                        <td className="attendance-final-member-number">
                          {index + 1}
                        </td>

                        <td>
                          <div className="attendance-final-member-profile">
                            <div className="attendance-final-member-avatar">
                              {entry.photoURL ? (
                                <img
                                  src={entry.photoURL}
                                  alt=""
                                  loading="lazy"
                                />
                              ) : (
                                <>
                                  {entry.firstName.charAt(0)}
                                  {entry.lastName.charAt(0)}
                                </>
                              )}
                            </div>

                            <strong>
                              {entry.firstName} {entry.lastName}
                            </strong>
                          </div>
                        </td>

                        <td>
                          <span
                            className={[
                              'attendance-final-member-group',
                              entry.accountType,
                            ].join(' ')}
                          >
                            <GroupIcon size={14} />

                            {ATTENDANCE_GROUP_LABELS[entry.accountType]}
                          </span>
                        </td>

                        <td>
                          <span
                            className={[
                              'attendance-final-member-status',
                              status,
                            ].join(' ')}
                          >
                            <StatusIcon size={15} />

                            {statusDefinition.label}
                          </span>
                        </td>

                        <td className="attendance-final-member-notes">
                          {entry.notes.trim() ? (
                            <span>{entry.notes}</span>
                          ) : (
                            <span className="attendance-final-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="attendance-final-empty">
              <Users size={30} />

              <strong>
                {statistics.total === 0
                  ? 'Brak uczestników'
                  : 'Nie znaleziono uczestników'}
              </strong>

              <p>
                {statistics.total === 0
                  ? 'Wróć do etapu wybierania uczestników.'
                  : 'Zmień kryteria wyszukiwania lub wyczyść filtry.'}
              </p>

              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={h.busy}
                  onClick={clearFilters}
                >
                  <FilterX size={15} />
                  Wyczyść filtry
                </button>
              )}
            </div>
          )}
        </section>
      </details>
      <div className="attendance-final-bottom-information">
        {editing && (
          <div className="attendance-final-edit-information">
            <History size={16} />

            <span>
              Pierwotny autor i data utworzenia listy pozostaną bez zmian. Data
              aktualizacji zostanie zapisana automatycznie.
            </span>
          </div>
        )}

        {h.canExport && (
          <div className="attendance-final-export-information">
            <FileText size={16} />

            <span>
              Eksport do PDF, XLSX, CSV oraz drukowanie będą dostępne w
              szczegółach zapisanej listy.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default AttendanceSummary;

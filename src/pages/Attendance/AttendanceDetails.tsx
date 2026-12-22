import { useMemo, useState } from 'react';
import {
  Pencil,
  CalendarDays,
  CalendarCheck,
  User,
  Users,
  UserCheck,
  UserX,
  Clock,
  Check,
  X,
  Search,
  FilterX,
  Flame,
  Shield,
  ShieldCheck,
  Link2,
  History,
  FileText,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ClipboardList,
} from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import { USER_ACCOUNT_TYPE_LABELS } from '../../types/user';
import {
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_COLORS,
  ATTENDANCE_MEMBER_TYPE_OPTIONS,
  formatAttendanceDate,
  type AttendanceList,
} from '../../types/attendance';
import { AttendanceExport } from './AttendanceExport';
import './AttendanceDetails.css';

interface AttendanceDetailsProps {
  list: AttendanceList;
  canEdit: boolean;
  canExport: boolean;
  canStatistics: boolean;
  onEdit: () => void;
  onBack: () => void;
  onOpenEvent?: (eventId: string) => void;
}

type AttendanceSort = 'lastName' | 'firstName' | 'accountType' | 'status';

const groups = [
  {
    value: 'mdp',
    label: 'Druhowie MDP',
    color: '#fb923c',
    icon: Flame,
  },
  {
    value: 'osp',
    label: 'Druhowie OSP',
    color: '#60a5fa',
    icon: Shield,
  },
  {
    value: 'osp_management',
    label: 'OSP Zarządzający',
    color: '#c084fc',
    icon: ShieldCheck,
  },
] as const;

const statusOptions = [
  {
    value: 'all',
    label: 'Wszystkie statusy',
  },
  ...Object.entries(ATTENDANCE_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

const sortOptions = [
  {
    value: 'lastName',
    label: 'Nazwisko A–Z',
  },
  {
    value: 'firstName',
    label: 'Imię A–Z',
  },
  {
    value: 'accountType',
    label: 'Według grupy',
  },
  {
    value: 'status',
    label: 'Według obecności',
  },
];

const pageSizeOptions = [
  {
    value: '10',
    label: '10',
  },
  {
    value: '20',
    label: '20',
  },
  {
    value: '50',
    label: '50',
  },
  {
    value: '100',
    label: '100',
  },
];

const statusOrder = {
  present: 0,
  absent: 1,
  excused: 2,
};

const statusIcons = {
  present: Check,
  absent: X,
  excused: Clock,
};

function normalizeSearch(value: string) {
  return value
    .toLocaleLowerCase('pl-PL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatPercentage(value: number) {
  return value.toLocaleString('pl-PL', {
    maximumFractionDigits: 1,
  });
}

function formatTimestamp(
  value: AttendanceList['createdAt'] | null | undefined
) {
  if (!value) {
    return '—';
  }

  const date = value.toDate();

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function calculateStatistics(entries: AttendanceList['entries']) {
  const total = entries.length;

  const present = entries.filter((entry) => entry.status === 'present').length;

  const absent = entries.filter((entry) => entry.status === 'absent').length;

  const excused = entries.filter((entry) => entry.status === 'excused').length;

  const percentage = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;

  return {
    total,
    present,
    absent,
    excused,
    percentage,
  };
}

function compareNames(
  first: AttendanceList['entries'][number],
  second: AttendanceList['entries'][number]
) {
  return (
    first.lastName.localeCompare(second.lastName, 'pl-PL') ||
    first.firstName.localeCompare(second.firstName, 'pl-PL') ||
    first.memberId.localeCompare(second.memberId)
  );
}

function AttendanceDetailsContent({
  list,
  canEdit,
  canExport,
  canStatistics,
  onEdit,
  onOpenEvent,
}: AttendanceDetailsProps) {
  const [showGroups, setShowGroups] = useState(false);
  const [showInformation, setShowInformation] = useState(false);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState<AttendanceSort>('lastName');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const statistics = useMemo(
    () => calculateStatistics(list.entries),
    [list.entries]
  );

  const groupStatistics = useMemo(
    () =>
      groups.map((group) => {
        const entries = list.entries.filter(
          (entry) => entry.accountType === group.value
        );

        return {
          ...group,
          ...calculateStatistics(entries),
        };
      }),
    [list.entries]
  );

  const filtered = useMemo(() => {
    const tokens = normalizeSearch(search).split(' ').filter(Boolean);

    const entries = list.entries.filter((entry) => {
      const searchable = normalizeSearch(
        [
          entry.firstName,
          entry.lastName,
          USER_ACCOUNT_TYPE_LABELS[entry.accountType],
          ATTENDANCE_STATUS_LABELS[entry.status],
          entry.notes || '',
        ].join(' ')
      );

      return (
        tokens.every((token) => searchable.includes(token)) &&
        (type === 'all' || entry.accountType === type) &&
        (status === 'all' || entry.status === status)
      );
    });

    return entries.sort((first, second) => {
      if (sort === 'firstName') {
        return (
          first.firstName.localeCompare(second.firstName, 'pl-PL') ||
          compareNames(first, second)
        );
      }

      if (sort === 'accountType') {
        return (
          USER_ACCOUNT_TYPE_LABELS[first.accountType].localeCompare(
            USER_ACCOUNT_TYPE_LABELS[second.accountType],
            'pl-PL'
          ) || compareNames(first, second)
        );
      }

      if (sort === 'status') {
        return (
          statusOrder[first.status] - statusOrder[second.status] ||
          compareNames(first, second)
        );
      }

      return compareNames(first, second);
    });
  }, [list.entries, search, type, status, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * pageSize;

  const visibleEntries = filtered.slice(startIndex, startIndex + pageSize);

  const firstVisible = filtered.length > 0 ? startIndex + 1 : 0;

  const lastVisible = Math.min(startIndex + pageSize, filtered.length);

  const hasFilters =
    Boolean(search.trim()) || type !== 'all' || status !== 'all';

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
      color: '#4ade80',
    },
    {
      label: 'Nieobecni',
      value: statistics.absent,
      icon: UserX,
      className: 'absent',
      color: '#f87171',
    },
    {
      label: 'Usprawiedliwieni',
      value: statistics.excused,
      icon: Clock,
      className: 'excused',
      color: '#fbbf24',
    },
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
  ];

  const clearFilters = () => {
    setSearch('');
    setType('all');
    setStatus('all');
    setPage(1);
  };

  const selectGroup = (value: string) => {
    setType((previous) => (previous === value ? 'all' : value));

    setPage(1);
  };

  const handleOpenEvent = () => {
    if (list.eventId && onOpenEvent) {
      onOpenEvent(list.eventId);
    }
  };

  return (
    <div className="attendance-details">
      <section className="panel attendance-details-header">
        <div className="attendance-details-heading">
          <div className="attendance-details-heading-icon">
            <ClipboardList size={25} />
          </div>

          <div className="attendance-details-title">
            <h2>{list.name}</h2>

            <div className="attendance-details-meta">
              <span>
                <CalendarDays size={15} />

                {formatAttendanceDate(list.date)}
              </span>

              <span>
                <User size={15} />

                {list.createdByName}
              </span>
            </div>
          </div>
        </div>

        {(canEdit || canExport) && (
          <div className="attendance-details-actions">
            {canEdit && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onEdit}
              >
                <Pencil size={16} />
                Edytuj
              </button>
            )}

            {canExport && (
              <span title="Eksport obejmuje całą zapisaną listę, niezależnie od filtrów.">
                <AttendanceExport list={list} />
              </span>
            )}
          </div>
        )}

        <div className="attendance-details-header-bottom">
          <div
            className={[
              'attendance-details-link-status',
              list.eventId ? 'is-linked' : 'is-manual',
            ].join(' ')}
          >
            {list.eventId ? <Link2 size={15} /> : <FileText size={15} />}

            <span>
              {list.eventId
                ? 'Lista powiązana z wydarzeniem'
                : 'Samodzielna lista obecności'}
            </span>
          </div>

          {list.eventId && onOpenEvent && (
            <button
              type="button"
              className="btn btn-secondary btn-sm attendance-details-open-event"
              onClick={handleOpenEvent}
            >
              <CalendarCheck size={15} />
              Otwórz wydarzenie
            </button>
          )}
        </div>
      </section>

      {canStatistics && (
        <>
          <section className="panel attendance-details-statistics-panel">
            <header className="attendance-details-section-header">
              <h3>Statystyki obecności</h3>

              <div className="attendance-details-rate">
                <span>Frekwencja</span>

                <strong
                  style={{
                    color:
                      statistics.total === 0
                        ? 'var(--muted)'
                        : statistics.percentage >= 75
                        ? '#4ade80'
                        : statistics.percentage >= 50
                        ? '#fbbf24'
                        : '#f87171',
                  }}
                >
                  {statistics.total > 0
                    ? `${formatPercentage(statistics.percentage)}%`
                    : '—'}
                </strong>
              </div>
            </header>

            <div className="attendance-details-statistics">
              {statisticCards.map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.className}
                    className={[
                      'attendance-details-stat-card',
                      item.className,
                    ].join(' ')}
                  >
                    <div
                      className="attendance-details-stat-icon"
                      style={{ color: item.color }}
                    >
                      <Icon size={21} />
                    </div>

                    <div className="attendance-details-stat-content">
                      <strong style={{ color: item.color }}>
                        {item.value}
                      </strong>

                      <span>{item.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="attendance-details-distribution">
              <div
                className="attendance-details-distribution-track"
                role="img"
                aria-label={`Obecni: ${statistics.present}, nieobecni: ${statistics.absent}, usprawiedliwieni: ${statistics.excused}`}
              >
                {distribution.map((item) => (
                  <div
                    key={item.className}
                    className={[
                      'attendance-details-distribution-segment',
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
            </div>
          </section>

          <section className="panel attendance-details-groups">
            <header className="attendance-details-section-header">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-expanded={showGroups}
                aria-controls="attendance-details-group-grid"
                onClick={() => setShowGroups((value) => !value)}
              >
                <Users size={16} />
                Obecność według grup
                <ChevronDown
                  size={15}
                  style={{
                    transform: showGroups ? 'rotate(180deg)' : undefined,
                  }}
                />
              </button>

              {type !== 'all' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setType('all');
                    setPage(1);
                  }}
                >
                  <FilterX size={14} />
                  Wszystkie grupy
                </button>
              )}
            </header>

            <div
              id="attendance-details-group-grid"
              className="attendance-details-group-grid"
              style={{ display: showGroups ? undefined : 'none' }}
            >
              {groupStatistics
                .filter((group) => group.total > 0)
                .map((group) => {
                  const Icon = group.icon;

                  const selected = type === group.value;

                  return (
                    <button
                      key={group.value}
                      type="button"
                      className={[
                        'attendance-details-group-card',
                        group.value,
                        selected ? 'is-selected' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      disabled={group.total === 0}
                      aria-pressed={selected}
                      aria-label={`Filtruj uczestników: ${group.label}`}
                      onClick={() => selectGroup(group.value)}
                    >
                      <div className="attendance-details-group-header">
                        <div
                          className="attendance-details-group-icon"
                          style={{ color: group.color }}
                        >
                          <Icon size={19} />
                        </div>

                        <div className="attendance-details-group-name">
                          <strong style={{ color: group.color }}>
                            {group.label}
                          </strong>

                          <span>Uczestnicy: {group.total}</span>
                        </div>

                        <strong className="attendance-details-group-percentage">
                          {group.total > 0
                            ? `${formatPercentage(group.percentage)}%`
                            : '—'}
                        </strong>
                      </div>

                      <div className="attendance-details-group-statistics">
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
                      </div>

                      <div
                        className="attendance-details-group-rate-track"
                        aria-hidden="true"
                      >
                        <div
                          className="attendance-details-group-rate-fill"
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
        </>
      )}

      <section className="panel attendance-details-members">
        <header className="attendance-details-members-header">
          <div className="attendance-details-section-title">
            <h3>Lista uczestników</h3>
          </div>

          <div className="attendance-details-members-count">
            <Users size={16} />

            <span>
              Uczestnicy: <strong>{list.entries.length}</strong>
            </span>
          </div>
        </header>

        <div className="attendance-details-filters">
          <div className="attendance-details-search">
            <label className="form-label" htmlFor="attendance-details-search">
              Wyszukaj uczestnika
            </label>

            <div className="attendance-details-search-input">
              <Search size={16} />

              <input
                id="attendance-details-search"
                type="search"
                className="form-input"
                placeholder="Imię lub nazwisko..."
                value={search}
                autoComplete="off"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <Dropdown
            label="Grupa członków"
            value={type}
            options={ATTENDANCE_MEMBER_TYPE_OPTIONS}
            onChange={(value) => {
              setType(value);
              setPage(1);
            }}
          />

          <Dropdown
            label="Obecność"
            value={status}
            options={statusOptions}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />

          <Dropdown
            label="Sortowanie"
            value={sort}
            options={sortOptions}
            onChange={(value) => {
              setSort(value as AttendanceSort);
              setPage(1);
            }}
          />

          <button
            type="button"
            className="btn btn-secondary attendance-details-clear-filters"
            disabled={!hasFilters}
            onClick={clearFilters}
          >
            <FilterX size={16} />
            Wyczyść
          </button>
        </div>

        <div className="attendance-details-table-information">
          <span>
            Wyniki: <strong>{filtered.length}</strong>
            {' z '}
            {list.entries.length}
          </span>

          {hasFilters && (
            <span className="attendance-details-active-filters">
              Aktywne filtry
            </span>
          )}
        </div>

        {visibleEntries.length > 0 ? (
          <div className="table-wrapper attendance-details-table-wrapper">
            <table className="data-table attendance-details-table">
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
                {visibleEntries.map((entry, index) => {
                  const StatusIcon = statusIcons[entry.status];

                  const group = groups.find(
                    (item) => item.value === entry.accountType
                  );

                  const GroupIcon = group?.icon || Users;

                  return (
                    <tr
                      key={entry.memberId}
                      className="attendance-details-member-row"
                    >
                      <td className="attendance-details-member-number">
                        {startIndex + index + 1}
                      </td>

                      <td>
                        <div className="attendance-details-member-profile">
                          <div
                            className={[
                              'attendance-details-member-avatar',
                              entry.accountType,
                            ].join(' ')}
                            aria-hidden="true"
                          >
                            {entry.firstName.charAt(0)}
                            {entry.lastName.charAt(0)}
                          </div>

                          <strong>
                            {entry.firstName} {entry.lastName}
                          </strong>
                        </div>
                      </td>

                      <td>
                        <span
                          className={[
                            'attendance-details-member-group',
                            entry.accountType,
                          ].join(' ')}
                          style={{
                            color: group?.color,
                          }}
                        >
                          <GroupIcon size={14} />

                          {USER_ACCOUNT_TYPE_LABELS[entry.accountType]}
                        </span>
                      </td>

                      <td>
                        <span
                          className={[
                            'attendance-details-status',
                            entry.status,
                          ].join(' ')}
                          style={{
                            color: ATTENDANCE_STATUS_COLORS[entry.status],
                          }}
                        >
                          <StatusIcon size={15} />

                          {ATTENDANCE_STATUS_LABELS[entry.status]}
                        </span>
                      </td>

                      <td className="attendance-details-notes">
                        {entry.notes?.trim() ? (
                          <span>{entry.notes}</span>
                        ) : (
                          <span className="attendance-details-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="attendance-details-empty">
            <div className="attendance-details-empty-icon">
              <Users size={30} />
            </div>

            <strong>
              {list.entries.length === 0
                ? 'Brak uczestników'
                : 'Nie znaleziono uczestników'}
            </strong>

            <p>
              {list.entries.length === 0
                ? 'Na tej liście nie ma zapisanych uczestników.'
                : 'Zmień kryteria wyszukiwania lub wyczyść filtry.'}
            </p>

            {hasFilters && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearFilters}
              >
                <FilterX size={15} />
                Wyczyść filtry
              </button>
            )}
          </div>
        )}

        <footer className="attendance-details-pagination">
          <div className="attendance-details-pagination-information">
            <span>
              Wyświetlono{' '}
              <strong>
                {firstVisible}–{lastVisible}
              </strong>
              {' z '}
              {filtered.length}
            </span>
          </div>

          <div className="attendance-details-page-size">
            <Dropdown
              label="Na stronę"
              value={String(pageSize)}
              options={pageSizeOptions}
              onChange={(value) => {
                setPageSize(Number(value));
                setPage(1);
              }}
            />
          </div>

          <div className="attendance-details-pagination-actions">
            <button
              type="button"
              className="btn btn-secondary attendance-details-page-button"
              aria-label="Poprzednia strona"
              title="Poprzednia strona"
              disabled={currentPage <= 1}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
            >
              <ChevronLeft size={17} />
            </button>

            <span className="attendance-details-page-number">
              <strong>{currentPage}</strong>

              <span>/</span>

              {totalPages}
            </span>

            <button
              type="button"
              className="btn btn-secondary attendance-details-page-button"
              aria-label="Następna strona"
              title="Następna strona"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      <section className="panel attendance-details-information">
        <header className="attendance-details-section-header">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-expanded={showInformation}
            aria-controls="attendance-details-information-content"
            onClick={() => setShowInformation((value) => !value)}
          >
            <FileText size={16} />
            Informacje o liście
            <ChevronDown
              size={15}
              style={{
                transform: showInformation ? 'rotate(180deg)' : undefined,
              }}
            />
          </button>
        </header>

        <div
          id="attendance-details-information-content"
          hidden={!showInformation}
        >
          <dl className="attendance-details-information-grid">
            <div className="attendance-details-information-field">
              <div className="attendance-details-information-icon">
                <CalendarDays size={18} />
              </div>

              <div className="attendance-details-information-content">
                <dt>Data obecności</dt>

                <dd>{formatAttendanceDate(list.date)}</dd>
              </div>
            </div>

            <div className="attendance-details-information-field">
              <div className="attendance-details-information-icon">
                <CalendarCheck size={18} />
              </div>

              <div className="attendance-details-information-content">
                <dt>Powiązane wydarzenie</dt>

                <dd>
                  {list.eventId ? (
                    onOpenEvent ? (
                      <button
                        type="button"
                        className="attendance-details-event-link"
                        onClick={handleOpenEvent}
                      >
                        <span>{list.eventName || 'Powiązane wydarzenie'}</span>

                        <Link2 size={14} />
                      </button>
                    ) : (
                      <span className="attendance-details-event-name">
                        {list.eventName || 'Powiązane wydarzenie'}
                      </span>
                    )
                  ) : (
                    <span className="attendance-details-muted">
                      Brak powiązania
                    </span>
                  )}
                </dd>
              </div>
            </div>

            <div className="attendance-details-information-field">
              <div className="attendance-details-information-icon">
                <User size={18} />
              </div>

              <div className="attendance-details-information-content">
                <dt>Autor listy</dt>

                <dd>{list.createdByName}</dd>

                <span className="attendance-details-information-secondary">
                  {formatTimestamp(list.createdAt)}
                </span>
              </div>
            </div>

            <div className="attendance-details-information-field">
              <div className="attendance-details-information-icon">
                <History size={18} />
              </div>

              <div className="attendance-details-information-content">
                <dt>Ostatnia edycja</dt>

                {list.updatedAt ? (
                  <>
                    <dd>{list.updatedByName || 'Nieznany użytkownik'}</dd>

                    <span className="attendance-details-information-secondary">
                      {formatTimestamp(list.updatedAt)}
                    </span>
                  </>
                ) : (
                  <dd className="attendance-details-muted">Nie edytowano</dd>
                )}
              </div>
            </div>
          </dl>

          {list.description?.trim() && (
            <div className="attendance-details-description">
              <div className="attendance-details-description-heading">
                <FileText size={17} />

                <h4>Opis listy</h4>
              </div>

              <p>{list.description}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function AttendanceDetails(props: AttendanceDetailsProps) {
  return <AttendanceDetailsContent key={props.list.id} {...props} />;
}

export default AttendanceDetails;

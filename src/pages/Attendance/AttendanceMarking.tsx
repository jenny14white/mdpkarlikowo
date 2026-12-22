import { useMemo, useState } from 'react';
import {
  Check,
  X,
  Clock,
  Search,
  ClipboardCheck,
  RotateCcw,
} from 'lucide-react';
import type { useAttendance } from '../../hooks/useAttendance';
import {
  ATTENDANCE_LIMITS,
  ATTENDANCE_MEMBER_TYPE_OPTIONS,
  ATTENDANCE_MEMBER_STATUS_OPTIONS,
  ATTENDANCE_GROUP_LABELS,
  filterAttendanceDraftEntries,
  calculateAttendanceDraftStatistics,
  type AttendanceDraftEntry,
  type AttendanceMemberFilters,
  type AttendanceStatus,
} from '../../types/attendance';
import './AttendanceSteps.css';

interface AttendanceMarkingProps {
  h: ReturnType<typeof useAttendance>;
}

const statusOptions = [
  {
    value: 'present' as AttendanceStatus,
    label: 'Tak',
    description: 'Obecny',
    plural: 'Obecni',
    icon: Check,
    color: '#22c55e',
  },
  {
    value: 'absent' as AttendanceStatus,
    label: 'Nie',
    description: 'Nieobecny',
    plural: 'Nieobecni',
    icon: X,
    color: '#ef4444',
  },
  {
    value: 'excused' as AttendanceStatus,
    label: 'Uspraw.',
    description: 'Nieobecność usprawiedliwiona',
    plural: 'Usprawiedliwieni',
    icon: Clock,
    color: '#f59e0b',
  },
];

const defaultFilters: AttendanceMemberFilters = {
  search: '',
  accountType: 'all',
  status: 'all',
  selection: 'all',
};

export function AttendanceMarking({ h }: AttendanceMarkingProps) {
  const [filters, setFilters] = useState<AttendanceMemberFilters>({
    ...defaultFilters,
  });

  const selectedEntries = useMemo(
    () => h.form.entries.filter((entry) => entry.included),
    [h.form.entries],
  );

  const statistics = useMemo(
    () => calculateAttendanceDraftStatistics(selectedEntries),
    [selectedEntries],
  );

  const filteredMembers = useMemo(
    () => filterAttendanceDraftEntries(selectedEntries, filters, true),
    [selectedEntries, filters],
  );

  const markedCount = statistics.total - statistics.unmarked;

  const progress =
    statistics.total > 0
      ? Math.round((markedCount / statistics.total) * 100)
      : 0;

  const completed = statistics.total > 0 && statistics.unmarked === 0;

  const hasFilters =
    Boolean(filters.search.trim()) ||
    filters.accountType !== 'all' ||
    filters.status !== 'all';

  const visibleMarkedCount = filteredMembers.filter(
    (entry) => entry.status !== null,
  ).length;

  const clearFilters = () => {
    setFilters({
      ...defaultFilters,
    });
  };

  const showUnmarked = () => {
    setFilters({
      ...defaultFilters,
      status: 'unmarked',
    });
  };

  const setStatus = (entry: AttendanceDraftEntry, status: AttendanceStatus) => {
    if (h.busy || !entry.included || entry.status === status) {
      return;
    }

    h.setMemberStatus(entry.memberId, status);
  };

  const clearStatus = (entry: AttendanceDraftEntry) => {
    if (h.busy || !entry.included || entry.status === null) {
      return;
    }

    h.updateEntry(entry.memberId, {
      status: null,
    });
  };

  const setBulkStatus = (
    entries: AttendanceDraftEntry[],
    status: AttendanceStatus,
    onlyUnmarked = false,
  ) => {
    if (h.busy) {
      return;
    }

    entries
      .filter(
        (entry) =>
          entry.included &&
          entry.status !== status &&
          (!onlyUnmarked || entry.status === null),
      )
      .forEach((entry) => {
        h.setMemberStatus(entry.memberId, status);
      });
  };

  const setVisibleStatus = (status: AttendanceStatus) => {
    if (h.busy || filteredMembers.length === 0) {
      return;
    }

    const changedEntries = filteredMembers.filter(
      (entry) => entry.status !== status,
    );

    if (changedEntries.length === 0) {
      return;
    }

    const overwrittenCount = changedEntries.filter(
      (entry) => entry.status !== null,
    ).length;

    const option = statusOptions.find((item) => item.value === status);

    if (
      overwrittenCount > 0 &&
      !window.confirm(
        `Ustawić status „${option?.description || status}” dla ${
          changedEntries.length
        } widocznych uczestników? Zmienione zostaną również ${overwrittenCount} wcześniejsze oznaczenia. Uwagi pozostaną bez zmian.`,
      )
    ) {
      return;
    }

    setBulkStatus(changedEntries, status);
  };

  const clearVisibleStatuses = () => {
    if (h.busy || visibleMarkedCount === 0) {
      return;
    }

    if (
      !window.confirm(
        `Wyczyścić oznaczenia obecności ${visibleMarkedCount} widocznych uczestników? Uwagi zostaną zachowane.`,
      )
    ) {
      return;
    }

    filteredMembers
      .filter((entry) => entry.included && entry.status !== null)
      .forEach((entry) => {
        h.updateEntry(entry.memberId, {
          status: null,
        });
      });
  };

  return (
    <section className="aw-card">
      <header className="aw-head">
        <h2>
          <ClipboardCheck size={20} /> Oznacz obecność
        </h2>
        <span aria-live="polite">
          {completed
            ? 'Gotowe'
            : 'Oznaczono ' + markedCount + ' z ' + statistics.total}
        </span>
      </header>
      <div className="aw-meter">
        <i style={{ width: progress + '%' }} />
      </div>
      <div className="aw-tools">
        <label className="aw-search">
          <Search size={16} />
          <input
            aria-label="Wyszukaj uczestnika"
            placeholder="Imię lub nazwisko…"
            type="search"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          />
        </label>
        {hasFilters ? (
          <button className="aw-link" onClick={clearFilters}>
            Wyczyść filtry
          </button>
        ) : (
          statistics.unmarked > 0 && (
            <button className="aw-link" onClick={showUnmarked}>
              Nieoznaczeni ({statistics.unmarked})
            </button>
          )
        )}
        <details className="aw-extra">
          <summary>Filtry i akcje zbiorcze</summary>
          <div className="aw-controls">
            <label>
              Grupa
              <select
                value={filters.accountType}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    accountType: e.target
                      .value as AttendanceMemberFilters['accountType'],
                  })
                }
              >
                {ATTENDANCE_MEMBER_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={filters.status}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    status: e.target.value as AttendanceMemberFilters['status'],
                  })
                }
              >
                {ATTENDANCE_MEMBER_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="aw-actions">
            Wszyscy bez oznaczenia ({statistics.unmarked})
            {statusOptions.map((o) => (
              <button
                key={o.value}
                disabled={h.busy || !statistics.unmarked}
                onClick={() => setBulkStatus(selectedEntries, o.value, true)}
              >
                {o.plural}
              </button>
            ))}
          </div>
          <div className="aw-actions">
            Widoczni ({filteredMembers.length})
            {statusOptions.map((o) => (
              <button
                key={o.value}
                disabled={h.busy || !filteredMembers.length}
                onClick={() => setVisibleStatus(o.value)}
              >
                {o.plural}
              </button>
            ))}
            <button
              disabled={h.busy || !visibleMarkedCount}
              onClick={clearVisibleStatuses}
            >
              Wyczyść oznaczenia
            </button>
          </div>
        </details>
      </div>
      {!filteredMembers.length && (
        <p className="aw-hint">
          {completed
            ? 'Wszyscy mają już oznaczoną obecność.'
            : 'Brak osób pasujących do filtrów.'}
        </p>
      )}
      <div className="aw-people">
        {filteredMembers.map((entry) => (
          <article key={entry.memberId} className="aw-mark">
            <div className="aw-who">
              <strong>
                {entry.firstName} {entry.lastName}
              </strong>
              <small>{ATTENDANCE_GROUP_LABELS[entry.accountType]}</small>
            </div>
            <div
              className="aw-status"
              role="group"
              aria-label={entry.firstName + ' ' + entry.lastName}
            >
              {statusOptions.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className={o.value}
                  aria-pressed={entry.status === o.value}
                  disabled={h.busy}
                  onClick={() => setStatus(entry, o.value)}
                >
                  <o.icon size={16} />
                  {o.value === 'excused' ? 'Usprawiedliwiony' : o.description}
                </button>
              ))}
              <button
                aria-label={
                  'Wyczyść oznaczenie: ' +
                  entry.firstName +
                  ' ' +
                  entry.lastName
                }
                disabled={h.busy || !entry.status}
                onClick={() => clearStatus(entry)}
              >
                <RotateCcw size={15} />
              </button>
            </div>
            <details className="aw-note">
              <summary>
                {entry.notes
                  ? 'Uwagi (' + entry.notes.length + ')'
                  : 'Dodaj uwagę'}
              </summary>
              <textarea
                className="form-input"
                disabled={h.busy}
                rows={2}
                placeholder="Uwagi…"
                aria-label={'Uwagi: ' + entry.firstName + ' ' + entry.lastName}
                maxLength={ATTENDANCE_LIMITS.notes}
                value={entry.notes}
                onChange={(e) =>
                  h.updateEntry(entry.memberId, { notes: e.target.value })
                }
              />
            </details>
          </article>
        ))}
      </div>
    </section>
  );
}
export default AttendanceMarking;

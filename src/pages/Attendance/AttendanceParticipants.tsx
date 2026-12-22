import { useMemo } from 'react';
import {
  Search,
  Check,
  Users,
  Loader2,
  CalendarDays,
  Flame,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import type { useAttendance } from '../../hooks/useAttendance';
import {
  ATTENDANCE_LIMITS,
  ATTENDANCE_MEMBER_TYPE_OPTIONS,
  ATTENDANCE_MEMBER_SELECTION_OPTIONS,
  ATTENDANCE_GROUP_LABELS,
  filterAttendanceDraftEntries,
  type AttendanceDraftEntry,
  type AttendanceMemberFilters,
} from '../../types/attendance';
import './AttendanceSteps.css';

interface AttendanceParticipantsProps {
  h: ReturnType<typeof useAttendance>;
}

const GROUPS = [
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

export function AttendanceParticipants({ h }: AttendanceParticipantsProps) {
  const entries = h.form.entries;

  const creatingFromEvent = h.mode === 'createEvent';

  const selectedEntries = useMemo(
    () => entries.filter((entry) => entry.included),
    [entries],
  );

  const totalCount = entries.length;

  const selectedCount = selectedEntries.length;

  const limitReached = selectedCount >= ATTENDANCE_LIMITS.members;

  const disabled = h.busy || h.membersLoading;

  const filteredMembers = useMemo(
    () =>
      filterAttendanceDraftEntries(entries, {
        ...h.memberFilters,
        status: 'all',
      }),
    [entries, h.memberFilters],
  );

  const selectedVisibleCount = filteredMembers.filter(
    (entry) => entry.included,
  ).length;

  const allVisibleSelected =
    filteredMembers.length > 0 &&
    selectedVisibleCount === filteredMembers.length;

  const someVisibleSelected = selectedVisibleCount > 0 && !allVisibleSelected;

  const canSelectVisible =
    selectedCount + filteredMembers.length - selectedVisibleCount <=
    ATTENDANCE_LIMITS.members;

  const groupStatistics = useMemo(
    () =>
      GROUPS.map((group) => {
        const members = entries.filter(
          (entry) => entry.accountType === group.value,
        );

        const selected = members.filter((entry) => entry.included).length;

        return {
          ...group,
          label: ATTENDANCE_GROUP_LABELS[group.value],
          total: members.length,
          selected,
          unselected: members.length - selected,
          allSelected: members.length > 0 && selected === members.length,
        };
      }),
    [entries],
  );

  const activeMemberIds = useMemo(
    () => new Set(h.members.map((member) => member.id)),
    [h.members],
  );

  const historicalCount = useMemo(
    () =>
      selectedEntries.filter((entry) => !activeMemberIds.has(entry.memberId))
        .length,
    [selectedEntries, activeMemberIds],
  );

  const hasFilters =
    Boolean(h.memberFilters.search.trim()) ||
    h.memberFilters.accountType !== 'all' ||
    (h.memberFilters.selection || 'all') !== 'all';

  const eventName =
    h.eventOptions.find((option) => option.value === h.form.eventId)?.label ||
    h.selectedList?.eventName ||
    'Wybrane wydarzenie';

  const clearFilters = () => {
    h.setMemberFilters({
      search: '',
      accountType: 'all',
      status: 'all',
      selection: 'all',
    });
  };

  const setEntriesIncluded = (
    targetEntries: AttendanceDraftEntry[],
    included: boolean,
  ) => {
    if (disabled) {
      return;
    }

    const changedEntries = targetEntries.filter(
      (entry) => entry.included !== included,
    );

    if (
      included &&
      selectedCount + changedEntries.length > ATTENDANCE_LIMITS.members
    ) {
      return;
    }

    changedEntries.forEach((entry) => {
      h.updateEntry(entry.memberId, {
        included,
      });
    });
  };

  const selectVisible = (included: boolean) => {
    setEntriesIncluded(filteredMembers, included);
  };

  const selectAll = (included: boolean) => {
    setEntriesIncluded(entries, included);
  };

  const selectGroup = (
    accountType: AttendanceDraftEntry['accountType'],
    included: boolean,
  ) => {
    setEntriesIncluded(
      entries.filter((entry) => entry.accountType === accountType),
      included,
    );
  };

  const toggleMember = (entry: AttendanceDraftEntry) => {
    if (disabled) {
      return;
    }

    if (!entry.included && limitReached) {
      return;
    }

    h.toggleMember(entry.memberId);
  };

  return (
    <div className="aw-card" aria-busy={h.busy || h.membersLoading}>
      {creatingFromEvent && (
        <div className="attendance-participants-event-banner">
          <div className="attendance-participants-event-icon">
            <CalendarDays size={21} />
          </div>

          <div className="attendance-participants-event-content">
            <strong>Uczestnicy wydarzenia</strong>

            <span>{eventName}</span>

            <p>
              Uczestnicy zapisani w wydarzeniu zostali wstępnie zaznaczeni.
              Możesz zmienić ich wybór.
            </p>
          </div>
        </div>
      )}

      <header className="aw-head">
        <h2>
          <Users size={20} /> Wybierz uczestników
        </h2>
        <span aria-live="polite">
          Wybrano {selectedCount} z {totalCount}
        </span>
      </header>
      <div className="aw-tools">
        <label className="aw-search">
          <Search size={17} />
          <input
            aria-label="Wyszukaj członka"
            type="search"
            placeholder="Imię lub nazwisko…"
            disabled={disabled}
            value={h.memberFilters.search}
            onChange={(e) => {
              const search = e.target.value;
              h.setMemberFilters((prev) => ({ ...prev, search }));
            }}
          />
        </label>
        {hasFilters && (
          <button type="button" className="aw-link" onClick={clearFilters}>
            Wyczyść filtry
          </button>
        )}
        <details className="aw-extra">
          <summary>
            Grupy i filtry
            {h.memberFilters.accountType !== 'all' ||
            h.memberFilters.selection !== 'all'
              ? ' · aktywne'
              : ''}
          </summary>
          <div className="aw-controls">
            <label>
              Grupa
              <select
                disabled={disabled}
                value={h.memberFilters.accountType}
                onChange={(e) => {
                  const accountType = e.target
                    .value as AttendanceMemberFilters['accountType'];
                  h.setMemberFilters((prev) => ({ ...prev, accountType }));
                }}
              >
                {ATTENDANCE_MEMBER_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Wybór
              <select
                disabled={disabled}
                value={h.memberFilters.selection || 'all'}
                onChange={(e) => {
                  const selection = e.target
                    .value as AttendanceMemberFilters['selection'];
                  h.setMemberFilters((prev) => ({ ...prev, selection }));
                }}
              >
                {ATTENDANCE_MEMBER_SELECTION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="aw-actions">
            {groupStatistics
              .filter((g) => g.total)
              .map((g) => (
                <button
                  type="button"
                  key={g.value}
                  aria-pressed={g.allSelected}
                  disabled={
                    disabled ||
                    (!g.allSelected &&
                      selectedCount + g.unselected > ATTENDANCE_LIMITS.members)
                  }
                  onClick={() => selectGroup(g.value, !g.allSelected)}
                >
                  <g.icon size={16} />
                  {g.label} · {g.selected}/{g.total}
                </button>
              ))}
            {hasFilters && (
              <button
                type="button"
                disabled={disabled || totalCount > ATTENDANCE_LIMITS.members}
                onClick={() => selectAll(true)}
              >
                Zaznacz wszystkich
              </button>
            )}
            <button
              type="button"
              disabled={disabled || !selectedCount}
              onClick={() => selectAll(false)}
            >
              Odznacz wszystkich
            </button>
          </div>
        </details>
      </div>
      {h.membersError && <p role="alert">{h.membersError}</p>}
      {h.membersLoading ? (
        <p>
          <Loader2 className="attendance-spinner" /> Wczytywanie…
        </p>
      ) : !filteredMembers.length ? (
        <p className="aw-hint">
          {hasFilters
            ? 'Brak wyników. Zmień filtry.'
            : 'Brak dostępnych członków.'}
        </p>
      ) : (
        <>
          <label className="aw-all">
            <input
              type="checkbox"
              ref={(el) => {
                if (el) el.indeterminate = someVisibleSelected;
              }}
              checked={allVisibleSelected}
              disabled={disabled || (!allVisibleSelected && !canSelectVisible)}
              onChange={(e) => selectVisible(e.target.checked)}
            />
            {hasFilters ? 'Zaznacz widocznych' : 'Zaznacz wszystkich'} (
            {filteredMembers.length})
          </label>
          <div className="aw-people">
            {filteredMembers.map((entry) => (
              <label
                className={'aw-person' + (entry.included ? ' chosen' : '')}
                key={entry.memberId}
              >
                <input
                  type="checkbox"
                  checked={entry.included}
                  aria-label={
                    'Wybierz ' + entry.firstName + ' ' + entry.lastName
                  }
                  disabled={disabled || (!entry.included && limitReached)}
                  onChange={() => toggleMember(entry)}
                />
                <span className="aw-avatar">
                  {entry.photoURL ? (
                    <img src={entry.photoURL} alt="" loading="lazy" />
                  ) : (
                    entry.firstName.charAt(0) + entry.lastName.charAt(0)
                  )}
                </span>
                <strong>
                  {entry.firstName} {entry.lastName}
                  {!h.membersError && !activeMemberIds.has(entry.memberId) && (
                    <small> · Dane historyczne</small>
                  )}
                </strong>
                <small>{ATTENDANCE_GROUP_LABELS[entry.accountType]}</small>
                {entry.included && <Check size={17} />}
              </label>
            ))}
          </div>
        </>
      )}
      {historicalCount > 0 && (
        <p className="aw-hint">
          Wybrano osoby spoza aktywnej listy: {historicalCount}
        </p>
      )}
      {limitReached && (
        <p className="aw-hint">
          Limit uczestników: {ATTENDANCE_LIMITS.members}
        </p>
      )}
    </div>
  );
}
export default AttendanceParticipants;

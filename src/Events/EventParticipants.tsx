import { useState } from 'react';
import {
  Users,
  Search,
  CheckSquare,
  Square,
  Info,
  UserCheck,
  Building2,
  Flame,
  Shield,
  ShieldCheck,
  UserRoundPlus,
} from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import type { useEvents } from '../../hooks/useEvents';
import {
  EVENT_ACCOUNT_TYPE_OPTIONS,
  EVENT_AUDIENCE_GROUP_OPTIONS,
  EVENT_LIMITS,
  type EventAudience,
  type EventAudienceGroup,
  getEventAudienceLabel,
  isEventAudienceUser,
  setEventAudienceWholeUnit,
  setEventAudienceGroup,
  setEventAudienceUser,
  clearEventAudienceUsers,
} from '../../types/event';
import './EventParticipants.css';

interface EventParticipantsProps {
  h: ReturnType<typeof useEvents>;
}

const accountLabels = {
  mdp: 'Druh MDP',
  osp: 'Druh OSP',
  osp_management: 'Druh OSP Zarządzający',
};

const groupIcons = {
  mdp: Flame,
  osp: Shield,
  osp_management: ShieldCheck,
};

export function EventParticipants({ h }: EventParticipantsProps) {
  const audience = h.form.audience;

  const [customEnabled, setCustomEnabled] = useState(
    audience.userIds.length > 0
  );

  const disabled =
    h.saving ||
    !h.canManageAudience ||
    h.membersLoading ||
    Boolean(h.membersError);

  const selectedParticipants = h.participantOptions.filter(
    (member) =>
      (member.active || audience.userIds.includes(member.id)) &&
      isEventAudienceUser(audience, member)
  );

  const selectedCount = selectedParticipants.length;

  const mdpCount = selectedParticipants.filter(
    (member) => member.accountType === 'mdp'
  ).length;

  const ospCount = selectedParticipants.filter(
    (member) => member.accountType === 'osp'
  ).length;

  const managementCount = selectedParticipants.filter(
    (member) => member.accountType === 'osp_management'
  ).length;

  const activeMembersCount = h.participantOptions.filter(
    (member) => member.active
  ).length;

  const filteredParticipants = h.participantOptions.filter((member) => {
    const search = h.participantFilters.search.trim().toLocaleLowerCase('pl');

    const selected = isEventAudienceUser(audience, member);

    if (!member.active && !audience.userIds.includes(member.id)) {
      return false;
    }

    if (
      search &&
      !`${member.firstName} ${member.lastName} ${member.lastName} ${member.firstName}`
        .toLocaleLowerCase('pl')
        .includes(search)
    ) {
      return false;
    }

    if (
      h.participantFilters.accountType !== 'all' &&
      member.accountType !== h.participantFilters.accountType
    ) {
      return false;
    }

    if (h.participantFilters.selection === 'selected' && !selected) {
      return false;
    }

    if (h.participantFilters.selection === 'unselected' && selected) {
      return false;
    }

    return true;
  });

  function updateAudience(nextAudience: EventAudience) {
    if (disabled) return;

    const participantIds = Array.from(
      new Set(
        h.participantOptions
          .filter(
            (member) =>
              (member.active || nextAudience.userIds.includes(member.id)) &&
              isEventAudienceUser(nextAudience, member)
          )
          .map((member) => member.id)
      )
    );

    if (participantIds.length > EVENT_LIMITS.participants) {
      h.setFormError(
        `Możesz przypisać maksymalnie ${EVENT_LIMITS.participants} uczestników.`
      );

      return;
    }

    h.setFormError('');

    h.updateForm({
      audience: nextAudience,
      participantIds,
    });
  }

  function handleWholeUnitChange(checked: boolean) {
    updateAudience(setEventAudienceWholeUnit(audience, checked));
  }

  function handleGroupChange(group: EventAudienceGroup, checked: boolean) {
    updateAudience(setEventAudienceGroup(audience, group, checked));
  }

  function handleCustomChange(checked: boolean) {
    if (disabled) return;

    setCustomEnabled(checked);

    if (!checked) {
      updateAudience(clearEventAudienceUsers(audience));
    }
  }

  function handleParticipantChange(memberId: string, checked: boolean) {
    updateAudience(setEventAudienceUser(audience, memberId, checked));
  }

  function isSelectedByGroup(accountType: EventAudienceGroup): boolean {
    return audience.wholeUnit || audience.accountTypes.includes(accountType);
  }

  function selectParticipants(visibleOnly: boolean) {
    if (disabled) return;

    const source = visibleOnly ? filteredParticipants : h.participantOptions;

    const userIds = new Set(audience.userIds);

    for (const member of source) {
      if (!member.active) continue;

      if (isSelectedByGroup(member.accountType)) {
        continue;
      }

      userIds.add(member.id);
    }

    if (userIds.size > EVENT_LIMITS.audienceUsers) {
      h.setFormError(
        `Możesz wybrać maksymalnie ${EVENT_LIMITS.audienceUsers} spersonalizowanych odbiorców.`
      );

      return;
    }

    updateAudience({
      ...audience,
      userIds: Array.from(userIds),
    });
  }

  function clearCustomParticipants() {
    updateAudience(clearEventAudienceUsers(audience));
  }

  function clearAllAudience() {
    updateAudience({
      wholeUnit: false,
      accountTypes: [],
      userIds: [],
    });

    setCustomEnabled(false);
  }

  return (
    <div className="event-participants">
      <div className="event-participants-heading">
        <Users size={24} />

        <div>
          <h2>Wybieranie odbiorców wydarzenia</h2>

          <p>
            Wskaż grupy lub konkretne osoby, dla których wydarzenie będzie
            dostępne.
          </p>
        </div>
      </div>

      <div className="event-participants-summary">
        <div className="event-participants-stat total">
          <UserCheck size={19} />

          <strong>{selectedCount}</strong>

          <span>Wybrani odbiorcy</span>
        </div>

        <div className="event-participants-stat">
          <strong>{mdpCount}</strong>

          <span>Druhowie MDP</span>
        </div>

        <div className="event-participants-stat">
          <strong>{ospCount}</strong>

          <span>Druhowie OSP</span>
        </div>

        <div className="event-participants-stat">
          <strong>{managementCount}</strong>

          <span>OSP Zarządzający</span>
        </div>
      </div>

      {h.membersError && (
        <div className="event-participants-error">{h.membersError}</div>
      )}

      {!h.canManageAudience && (
        <div className="event-participants-info">
          <Info size={17} />

          <p>Nie masz uprawnień do zmiany odbiorców wydarzenia.</p>
        </div>
      )}

      <div className="event-audience-section">
        <div className="event-audience-heading">
          <div>
            <h3>Wydarzenie dostępne dla:</h3>

            <p>Możesz zaznaczyć więcej niż jedną grupę.</p>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={
              disabled ||
              (!audience.wholeUnit &&
                audience.accountTypes.length === 0 &&
                audience.userIds.length === 0)
            }
            onClick={clearAllAudience}
          >
            <Square size={15} />
            Wyczyść wszystko
          </button>
        </div>

        <div className="event-audience-options">
          <label
            className={[
              'event-audience-option',
              'event-audience-whole-unit',
              audience.wholeUnit ? 'is-selected' : '',
              disabled ? 'is-disabled' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <input
              type="checkbox"
              checked={audience.wholeUnit}
              disabled={disabled}
              onChange={(event) => handleWholeUnitChange(event.target.checked)}
            />

            <div className="event-audience-icon whole-unit">
              <Building2 size={23} />
            </div>

            <div className="event-audience-option-content">
              <strong>Cała jednostka</strong>

              <span>Wszyscy druhowie MDP, OSP oraz OSP Zarządzający.</span>

              <small>Wydarzenie będzie widoczne w kalendarzu jednostki.</small>
            </div>

            <span className="event-audience-count">{activeMembersCount}</span>
          </label>

          <div className="event-audience-divider" />

          {EVENT_AUDIENCE_GROUP_OPTIONS.map((group) => {
            const Icon = groupIcons[group.value];

            const checked = audience.accountTypes.includes(group.value);

            const count = h.participantOptions.filter(
              (member) => member.active && member.accountType === group.value
            ).length;

            return (
              <label
                key={group.value}
                className={[
                  'event-audience-option',
                  checked ? 'is-selected' : '',
                  disabled ? 'is-disabled' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={(event) =>
                    handleGroupChange(group.value, event.target.checked)
                  }
                />

                <div className={`event-audience-icon ${group.value}`}>
                  <Icon size={21} />
                </div>

                <div className="event-audience-option-content">
                  <strong>{group.label}</strong>

                  <span>{group.description}</span>
                </div>

                <span className="event-audience-count">{count}</span>
              </label>
            );
          })}

          <div className="event-audience-divider" />

          <label
            className={[
              'event-audience-option',
              'event-audience-custom',
              customEnabled ? 'is-selected' : '',
              disabled ? 'is-disabled' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <input
              type="checkbox"
              checked={customEnabled}
              disabled={disabled}
              onChange={(event) => handleCustomChange(event.target.checked)}
            />

            <div className="event-audience-icon custom">
              <UserRoundPlus size={21} />
            </div>

            <div className="event-audience-option-content">
              <strong>Inne – spersonalizowani odbiorcy</strong>

              <span>Wybierz konkretne osoby niezależnie od ich grupy.</span>
            </div>

            <span className="event-audience-count">
              {audience.userIds.length}
            </span>
          </label>
        </div>
      </div>

      {customEnabled && (
        <div className="event-audience-custom-section">
          <div className="event-audience-custom-heading">
            <UserRoundPlus size={21} />

            <div>
              <h3>Spersonalizowani odbiorcy</h3>

              <p>
                Wybierz dodatkowych użytkowników, którym chcesz udostępnić
                wydarzenie.
              </p>
            </div>
          </div>

          <div className="event-participants-filters">
            <div className="event-participants-search">
              <Search size={17} />

              <input
                className="form-input"
                placeholder="Szukaj członka..."
                value={h.participantFilters.search}
                disabled={h.saving}
                onChange={(event) =>
                  h.setParticipantFilters((previous) => ({
                    ...previous,
                    search: event.target.value,
                  }))
                }
              />
            </div>

            <Dropdown
              label="Grupa"
              value={h.participantFilters.accountType}
              options={EVENT_ACCOUNT_TYPE_OPTIONS}
              disabled={h.saving}
              onChange={(accountType) =>
                h.setParticipantFilters((previous) => ({
                  ...previous,
                  accountType: accountType as typeof previous.accountType,
                }))
              }
            />

            <Dropdown
              label="Zaznaczenie"
              value={h.participantFilters.selection}
              disabled={h.saving}
              options={[
                {
                  value: 'all',
                  label: 'Wszyscy członkowie',
                },
                {
                  value: 'selected',
                  label: 'Zaznaczeni',
                },
                {
                  value: 'unselected',
                  label: 'Niezaznaczeni',
                },
              ]}
              onChange={(selection) =>
                h.setParticipantFilters((previous) => ({
                  ...previous,
                  selection: selection as typeof previous.selection,
                }))
              }
            />
          </div>

          <div className="event-participants-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={disabled || audience.wholeUnit}
              onClick={() => selectParticipants(false)}
            >
              <CheckSquare size={15} />
              Zaznacz wszystkich
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={
                disabled ||
                audience.wholeUnit ||
                filteredParticipants.length === 0
              }
              onClick={() => selectParticipants(true)}
            >
              <CheckSquare size={15} />
              Zaznacz widocznych
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={disabled || audience.userIds.length === 0}
              onClick={clearCustomParticipants}
            >
              <Square size={15} />
              Wyczyść indywidualnych
            </button>
          </div>

          {audience.accountTypes.length > 0 && (
            <div className="event-participants-info">
              <Info size={17} />

              <p>
                Użytkownicy należący do zaznaczonych grup są automatycznie
                uwzględnieni. Nie musisz wybierać ich ponownie.
              </p>
            </div>
          )}

          <div className="event-participants-table">
            <div className="event-participants-table-header">
              <span>CZŁONEK</span>

              <span>GRUPA</span>

              <span>WYBRANY</span>
            </div>

            {h.membersLoading ? (
              <div className="event-participants-empty">
                Trwa pobieranie członków...
              </div>
            ) : filteredParticipants.length === 0 ? (
              <div className="event-participants-empty">
                Nie znaleziono członków.
              </div>
            ) : (
              filteredParticipants.map((member) => {
                const selectedByGroup = isSelectedByGroup(member.accountType);

                const selectedIndividually = audience.userIds.includes(
                  member.id
                );

                const selected = selectedByGroup || selectedIndividually;

                return (
                  <label
                    key={member.id}
                    className={[
                      'event-participant-row',
                      selected ? 'is-selected' : '',
                      !member.active ? 'is-inactive' : '',
                      selectedByGroup ? 'is-group-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="event-participant-person">
                      <div className="event-participant-avatar">
                        {member.photoURL ? (
                          <img src={member.photoURL} alt="" loading="lazy" />
                        ) : (
                          <>
                            {member.firstName.charAt(0)}
                            {member.lastName.charAt(0)}
                          </>
                        )}
                      </div>

                      <div className="event-participant-name">
                        <strong>
                          {member.firstName} {member.lastName}
                        </strong>

                        {!member.active && <small>Uczestnik historyczny</small>}

                        {selectedByGroup && (
                          <small className="event-participant-group-label">
                            Wybrany przez grupę
                          </small>
                        )}

                        {!selectedByGroup && selectedIndividually && (
                          <small className="event-participant-custom-label">
                            Wybrany indywidualnie
                          </small>
                        )}
                      </div>
                    </div>

                    <span className="event-participant-type">
                      {accountLabels[member.accountType]}
                    </span>

                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={
                        disabled ||
                        selectedByGroup ||
                        (!member.active && !selectedIndividually) ||
                        (!selected &&
                          selectedCount >= EVENT_LIMITS.participants)
                      }
                      onChange={(event) =>
                        handleParticipantChange(member.id, event.target.checked)
                      }
                    />
                  </label>
                );
              })
            )}
          </div>

          <div className="event-participants-footer">
            <span>Widocznych: {filteredParticipants.length}</span>

            <strong>Indywidualnie: {audience.userIds.length}</strong>
          </div>
        </div>
      )}

      <div className="event-audience-summary">
        <div className="event-audience-summary-icon">
          <Users size={23} />
        </div>

        <div className="event-audience-summary-content">
          <h3>Podsumowanie odbiorców</h3>

          <strong>{getEventAudienceLabel(audience)}</strong>

          <span>Aktualna liczba przypisanych uczestników: {selectedCount}</span>

          <div className="event-audience-summary-tags">
            {audience.wholeUnit ? (
              <span className="event-audience-tag whole-unit">
                <Building2 size={14} />
                Cała jednostka
              </span>
            ) : (
              EVENT_AUDIENCE_GROUP_OPTIONS.filter((group) =>
                audience.accountTypes.includes(group.value)
              ).map((group) => {
                const Icon = groupIcons[group.value];

                return (
                  <span
                    key={group.value}
                    className={`event-audience-tag ${group.value}`}
                  >
                    <Icon size={14} />

                    {group.label}
                  </span>
                );
              })
            )}

            {audience.userIds.length > 0 && (
              <span className="event-audience-tag custom">
                <UserRoundPlus size={14} />
                Indywidualni: {audience.userIds.length}
              </span>
            )}
          </div>
        </div>
      </div>

      {!audience.wholeUnit &&
        audience.accountTypes.length === 0 &&
        audience.userIds.length === 0 && (
          <div className="event-audience-warning">
            <Info size={18} />

            <p>
              Wybierz przynajmniej jedną grupę lub jednego spersonalizowanego
              odbiorcę, aby przejść dalej.
            </p>
          </div>
        )}

      <div className="event-participants-info">
        <Info size={18} />

        <div>
          <strong>Widoczność wydarzenia w kalendarzu</strong>

          <p>
            Po opublikowaniu wydarzenie pojawi się w osobistym kalendarzu autora
            oraz wybranych odbiorców posiadających dostęp do kalendarza.
          </p>

          {audience.wholeUnit ? (
            <p>Wydarzenie będzie również widoczne w kalendarzu jednostki.</p>
          ) : (
            <p>
              Wydarzenie nie będzie widoczne w kalendarzu jednostki, ponieważ
              nie zostało udostępnione wszystkim grupom.
            </p>
          )}

          <p>
            Odbiorcy grupowi są ustalani według aktualnego typu konta, a
            odbiorcy indywidualni według identyfikatora użytkownika.
          </p>

          <p>
            Lista przypisanych uczestników zostanie wykorzystana podczas
            tworzenia list obecności do wydarzenia.
          </p>
        </div>
      </div>
    </div>
  );
}

export default EventParticipants;

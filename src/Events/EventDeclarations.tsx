import { useMemo, useState, useEffect } from 'react';
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  Search,
  RefreshCw,
  AlertCircle,
  Loader2,
  RotateCcw,
  Info,
  UserCheck,
  Flame,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { Dropdown } from '../../components/Dropdown';
import { useEventDeclarations } from '../../hooks/useEventDeclarations';
import type { EventRecord } from '../../types/event';
import {
  EVENT_DECLARATION_LABELS,
  EVENT_DECLARATION_FILTER_OPTIONS,
  EVENT_DECLARATION_GROUP_FILTER_OPTIONS,
  calculateEventDeclarationDetailedStatistics,
  filterEventDeclarationMembers,
  getEventDeclarationGroupLabel,
  getEventDeclarationGroupColor,
  formatEventDeclarationDate,
  type EventDeclarationFilter,
  type EventDeclarationGroupFilter,
} from '../../types/eventDeclaration';
import type { EventDeclarationRecipient } from '../../services/eventDeclarationsService';
import './EventDeclarations.css';

interface EventDeclarationsProps {
  event: EventRecord;
  recipients?: readonly EventDeclarationRecipient[];
}

const groupIcons = {
  mdp: Flame,
  osp: Shield,
  osp_management: ShieldCheck,
};

export function EventDeclarations({
  event,
  recipients,
}: EventDeclarationsProps) {
  const h = useEventDeclarations({
    event,
    recipients,
  });

  const [groupFilter, setGroupFilter] =
    useState<EventDeclarationGroupFilter>('all');

  useEffect(() => {
    setGroupFilter('all');
  }, [event.id, h.userId]);

  const statistics = useMemo(
    () => calculateEventDeclarationDetailedStatistics(h.members),
    [h.members]
  );

  const filteredMembers = useMemo(
    () =>
      filterEventDeclarationMembers(h.members, h.search, h.filter, groupFilter),
    [h.members, h.search, h.filter, groupFilter]
  );

  const recipientsAvailable = recipients !== undefined;

  const canShowPanel =
    h.canViewStatistics && !h.loading && !h.error && recipientsAvailable;

  const canShowPersonal = h.canViewOwnDeclaration;

  const hasActiveFilters =
    h.search.trim() !== '' || h.filter !== 'all' || groupFilter !== 'all';

  const handleResetFilters = () => {
    h.resetFilters();
    setGroupFilter('all');
  };

  if (event.declarationsEnabled !== true) {
    return null;
  }

  if (!h.ready || !h.canView) {
    return null;
  }

  if (h.loading) {
    return (
      <section
        className="event-declarations"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="event-declarations-state">
          <Loader2 size={24} className="event-declarations-spinner" />

          <span>Wczytywanie deklaracji udziału...</span>
        </div>
      </section>
    );
  }

  if (h.error) {
    return (
      <section className="event-declarations">
        <div className="event-declarations-error" role="alert">
          <AlertCircle size={19} />

          <span>{h.error}</span>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={h.refresh}
          >
            <RefreshCw size={15} />
            Spróbuj ponownie
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="event-declarations" aria-busy={h.busy}>
      <div className="event-declarations-heading">
        <div className="event-declarations-heading-icon">
          <ClipboardCheck size={22} />
        </div>

        <div>
          <h3>Deklaracje udziału</h3>

          <p>
            {h.canViewStatistics
              ? 'Odpowiedzi zaproszonych osób.'
              : 'Czy weźmiesz udział?'}
          </p>
        </div>

        {h.canViewStatistics && (
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Odśwież deklaracje"
            title="Odśwież deklaracje"
            disabled={h.busy}
            onClick={h.refresh}
          >
            <RefreshCw size={17} />
          </button>
        )}
      </div>

      {event.publicationStatus === 'draft' && h.canViewStatistics && (
        <div className="event-declarations-notice">
          <Info size={17} />

          <span>
            Deklaracje będą dostępne dla zaproszonych odbiorców po opublikowaniu
            wydarzenia.
          </span>
        </div>
      )}

      {event.publicationStatus === 'cancelled' && h.canViewStatistics && (
        <div className="event-declarations-notice">
          <Info size={17} />

          <span>
            Wydarzenie zostało odwołane. Zapisane odpowiedzi pozostają dostępne
            do wglądu, ale nie można już składać ani zmieniać deklaracji.
          </span>
        </div>
      )}

      {canShowPersonal && (
        <div className="event-declarations-personal">
          <div className="event-declarations-personal-heading">
            <UserCheck size={19} />

            <div>
              <strong>Twoja deklaracja</strong>

              <span>Odpowiedź jest dobrowolna.</span>
            </div>
          </div>

          <div className="event-declarations-personal-options">
            <button
              type="button"
              className={[
                'event-declarations-choice',
                'is-yes',
                h.ownStatus === 'yes' ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={!h.canRespond || h.busy}
              aria-pressed={h.ownStatus === 'yes'}
              onClick={() => void h.declareYes()}
            >
              <CheckCircle2 size={21} />

              <span>
                {h.ownStatus === 'yes' ? 'Zadeklarowano: Będę' : 'Będę'}
              </span>
            </button>

            <button
              type="button"
              className={[
                'event-declarations-choice',
                'is-no',
                h.ownStatus === 'no' ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={!h.canRespond || h.busy}
              aria-pressed={h.ownStatus === 'no'}
              onClick={() => void h.declareNo()}
            >
              <XCircle size={21} />

              <span>
                {h.ownStatus === 'no'
                  ? 'Zadeklarowano: Nie będzie mnie'
                  : 'Nie będzie mnie'}
              </span>
            </button>
          </div>

          <div className="event-declarations-personal-footer">
            {h.ownStatus === 'none' ? (
              <span className="event-declarations-no-response">
                <Clock size={15} />
                Nie udzielono jeszcze odpowiedzi.
              </span>
            ) : (
              <div
                className={[
                  'event-declarations-current-response',
                  h.ownStatus,
                ].join(' ')}
              >
                {h.ownStatus === 'yes' ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <XCircle size={16} />
                )}

                <span>
                  Aktualna odpowiedź:{' '}
                  <strong>{EVENT_DECLARATION_LABELS[h.ownStatus]}</strong>
                </span>
              </div>
            )}

            {h.canWithdraw && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={h.busy}
                onClick={() => void h.withdraw()}
              >
                <RotateCcw size={14} />
                Wycofaj odpowiedź
              </button>
            )}
          </div>

          {h.ownDeclaration?.updatedAt && (
            <div className="event-declarations-personal-updated">
              <Clock size={14} />

              <span>
                Ostatnia aktualizacja:{' '}
                {formatEventDeclarationDate(h.ownDeclaration.updatedAt)}
              </span>
            </div>
          )}

          {h.canDeclare && (
            <div className="event-declarations-notice">
              <Info size={16} />

              <span>
                Możesz zmienić lub wycofać odpowiedź przed rozpoczęciem.
              </span>
            </div>
          )}

          {!h.canDeclare && h.isClosed && (
            <div className="event-declarations-notice is-closed">
              <Clock size={16} />

              <span>
                Termin składania deklaracji został zakończony lub wydarzenie nie
                przyjmuje już odpowiedzi.
              </span>
            </div>
          )}
        </div>
      )}

      {h.success && (
        <div className="event-declarations-success" role="status">
          <CheckCircle2 size={17} />

          <span>{h.success}</span>
        </div>
      )}

      {h.operationError && (
        <div className="event-declarations-error" role="alert">
          <AlertCircle size={17} />

          <span>{h.operationError}</span>
        </div>
      )}

      {h.canViewStatistics && !recipientsAvailable && (
        <div className="event-declarations-notice" role="status">
          <AlertCircle size={17} />

          <span>
            Aktualna lista odbiorców jest niedostępna. Statystyki zostaną
            wyświetlone po wczytaniu danych odbiorców wydarzenia.
          </span>
        </div>
      )}

      {canShowPanel && (
        <div className="event-declarations-organizer">
          <div className="event-declarations-organizer-heading">
            <div>
              <h4>Podsumowanie odpowiedzi</h4>

              <p>Zaproszeni: {statistics.total}</p>
            </div>
          </div>

          <div className="event-declarations-statistics">
            <div className="event-declarations-stat yes">
              <CheckCircle2 size={18} />

              <strong>{statistics.yes}</strong>

              <span>Będą</span>
            </div>

            <div className="event-declarations-stat no">
              <XCircle size={18} />

              <strong>{statistics.no}</strong>

              <span>Nie będą</span>
            </div>

            <div className="event-declarations-stat none">
              <Clock size={18} />

              <strong>{statistics.none}</strong>

              <span>Bez odpowiedzi</span>
            </div>
          </div>

          <div className="event-declarations-response-rate">
            <div className="event-declarations-response-rate-header">
              <span>Poziom odpowiedzi</span>

              <strong>{statistics.responseRate}%</strong>
            </div>

            <div
              className="event-declarations-progress"
              role="progressbar"
              aria-valuenow={statistics.responseRate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Poziom odpowiedzi wszystkich odbiorców"
            >
              <div
                style={{
                  width: `${statistics.responseRate}%`,
                }}
              />
            </div>

            <span>
              Odpowiedziało {statistics.responded} z {statistics.total}{' '}
              zaproszonych odbiorców.
            </span>
          </div>

          <div className="event-declarations-members-heading">
            <div>
              <h4>Imienna lista odbiorców</h4>
            </div>

            <span className="event-declarations-members-count">
              {statistics.total}
            </span>
          </div>

          <div className="event-declarations-filters">
            <div className="event-declarations-search">
              <Search size={16} />

              <input
                type="search"
                value={h.search}
                placeholder="Szukaj odbiorcy..."
                aria-label="Szukaj odbiorcy"
                onChange={(change) => h.setSearch(change.target.value)}
              />
            </div>

            <Dropdown
              label="Grupa członkowska"
              value={groupFilter}
              options={EVENT_DECLARATION_GROUP_FILTER_OPTIONS}
              onChange={(value) =>
                setGroupFilter(value as EventDeclarationGroupFilter)
              }
            />

            <Dropdown
              label="Deklaracja udziału"
              value={h.filter}
              options={EVENT_DECLARATION_FILTER_OPTIONS}
              onChange={(value) => h.setFilter(value as EventDeclarationFilter)}
            />

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-ghost btn-sm event-declarations-reset-filters"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} />
                Wyczyść filtry
              </button>
            )}
          </div>

          <div className="event-declarations-list">
            <div className="event-declarations-list-header">
              <span>ODBIORCA</span>

              <span>DEKLARACJA</span>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="event-declarations-empty">
                <Users size={24} />

                <strong>
                  {statistics.total === 0
                    ? 'Brak aktywnych odbiorców'
                    : 'Nie znaleziono odbiorców'}
                </strong>

                <span>
                  {statistics.total === 0
                    ? 'Obecnie nie ma aktywnych osób uprawnionych do złożenia deklaracji.'
                    : 'Zmień wyszukiwanie lub ustawienia filtrów.'}
                </span>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleResetFilters}
                  >
                    <RotateCcw size={14} />
                    Wyczyść filtry
                  </button>
                )}
              </div>
            ) : (
              filteredMembers.map((member) => {
                const Icon = groupIcons[member.accountType];

                return (
                  <div
                    className="event-declarations-member"
                    key={member.userId}
                  >
                    <div className="event-declarations-member-avatar">
                      {member.photoURL ? (
                        <img src={member.photoURL} alt="" loading="lazy" />
                      ) : (
                        `${member.firstName.charAt(0)}${member.lastName.charAt(
                          0
                        )}`
                      )}
                    </div>

                    <div className="event-declarations-member-name">
                      <strong>
                        {member.firstName} {member.lastName}
                      </strong>

                      <span
                        className={[
                          'event-declarations-member-group',
                          member.accountType,
                        ].join(' ')}
                        style={{
                          color: getEventDeclarationGroupColor(
                            member.accountType
                          ),
                        }}
                      >
                        <Icon size={12} />

                        {getEventDeclarationGroupLabel(member.accountType)}
                      </span>

                      <span className="event-declarations-member-updated">
                        {member.updatedAt
                          ? `Aktualizacja: ${formatEventDeclarationDate(
                              member.updatedAt
                            )}`
                          : 'Nie udzielono odpowiedzi'}
                      </span>
                    </div>

                    <span
                      className={[
                        'event-declarations-member-status',
                        member.status,
                      ].join(' ')}
                    >
                      {member.status === 'yes' && <CheckCircle2 size={14} />}

                      {member.status === 'no' && <XCircle size={14} />}

                      {member.status === 'none' && <Clock size={14} />}

                      {EVENT_DECLARATION_LABELS[member.status]}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="event-declarations-list-footer">
            <span>
              Wyświetlono {filteredMembers.length} z {statistics.total}{' '}
              odbiorców
            </span>
          </div>
        </div>
      )}

      {h.busy && (
        <div className="event-declarations-busy" role="status">
          <Loader2 size={16} className="event-declarations-spinner" />
          Zapisywanie odpowiedzi...
        </div>
      )}
    </section>
  );
}

export default EventDeclarations;

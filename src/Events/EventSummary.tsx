import {
  ClipboardCheck,
  CalendarDays,
  Clock,
  MapPin,
  AlignLeft,
  Users,
  User,
  Pencil,
  Info,
  Building2,
  Shield,
  ShieldCheck,
  Flame,
  UserCheck,
  CheckCircle2,
  XCircle,
  ChevronDown,
} from 'lucide-react';
import type { useEvents } from '../../hooks/useEvents';
import {
  EVENT_TYPES,
  formatEventDateRange,
  formatEventTimeRange,
  normalizeEventAudience,
  getEventAudienceLabel,
  isEventAudienceUser,
} from '../../types/event';
import { isEligibleEventDeclarationMember } from '../../services/eventDeclarationsService';
import './EventSummary.css';

interface EventSummaryProps {
  h: ReturnType<typeof useEvents>;
}

const accountLabels = {
  mdp: 'Druh MDP',
  osp: 'Druh OSP',
  osp_management: 'Druh OSP Zarządzający',
};

export function EventSummary({ h }: EventSummaryProps) {
  const { form, author, selectedParticipants } = h;

  const definition = EVENT_TYPES[form.type];

  const audience = normalizeEventAudience(form.audience);

  const allUnitSelected = audience.wholeUnit;

  const allMdpSelected = audience.accountTypes.includes('mdp');

  const allOspSelected = audience.accountTypes.includes('osp');

  const allManagementSelected =
    audience.accountTypes.includes('osp_management');

  const customCount = audience.userIds.length;

  const audienceLabel = getEventAudienceLabel(audience);

  const participantCount = h.selectedParticipantIds.length;

  const mdpCount = selectedParticipants.filter(
    (member) => member.accountType === 'mdp'
  ).length;

  const ospCount = selectedParticipants.filter(
    (member) => member.accountType === 'osp'
  ).length;

  const managementCount = selectedParticipants.filter(
    (member) => member.accountType === 'osp_management'
  ).length;

  const hasAudience =
    audience.accountTypes.length > 0 || audience.userIds.length > 0;

  const declarationsEnabled = form.declarationsEnabled === true;

  const declarationRecipientsAvailable = h.declarationRecipients !== undefined;

  const declarationRecipients = Array.from(
    new Map(
      (h.declarationRecipients ?? [])
        .filter(
          (member) =>
            isEligibleEventDeclarationMember(member) &&
            isEventAudienceUser(audience, member)
        )
        .map((member) => [member.id, member])
    ).values()
  );

  const declarationRecipientCount = declarationRecipients.length;

  const declarationMdpCount = declarationRecipients.filter(
    (member) => member.accountType === 'mdp'
  ).length;

  const declarationOspCount = declarationRecipients.filter(
    (member) => member.accountType === 'osp'
  ).length;

  const declarationManagementCount = declarationRecipients.filter(
    (member) => member.accountType === 'osp_management'
  ).length;

  const authorName =
    h.editingEvent?.createdByName ?? author?.displayName ?? '—';

  const audienceGroups = [
    {
      key: 'mdp',
      label: 'Druhowie MDP',
      icon: Flame,
      selected: allMdpSelected,
    },
    {
      key: 'osp',
      label: 'Druhowie OSP',
      icon: Shield,
      selected: allOspSelected,
    },
    {
      key: 'osp_management',
      label: 'Druhowie OSP Zarządzający',
      icon: ShieldCheck,
      selected: allManagementSelected,
    },
  ];

  return (
    <div className="event-summary">
      <div className="event-summary-heading">
        <ClipboardCheck size={24} />

        <div>
          <h2>Podsumowanie wydarzenia</h2>

          <p>
            Sprawdź dane wydarzenia, odbiorców oraz ustawienia przed zapisaniem.
          </p>
        </div>
      </div>

      <section className="event-summary-section">
        <div className="event-summary-section-header">
          <h3>
            <CalendarDays size={16} />
            DANE WYDARZENIA
          </h3>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={h.saving}
            onClick={() => h.goToStep(1)}
          >
            <Pencil size={14} />
            Zmień
          </button>
        </div>

        <div
          className="event-summary-title"
          style={{
            borderLeftColor: definition.color,
          }}
        >
          <CalendarDays size={28} style={{ color: definition.color }} />

          <div>
            <h2>{form.name}</h2>

            <span style={{ color: definition.color }}>{definition.label}</span>
          </div>
        </div>

        <div className="event-summary-information">
          <div className="event-summary-item">
            <CalendarDays size={19} />

            <div>
              <span>Termin wydarzenia</span>

              <strong>{formatEventDateRange(form)}</strong>
            </div>
          </div>

          <div className="event-summary-item">
            <Clock size={19} />

            <div>
              <span>Godziny wydarzenia</span>

              <strong>{formatEventTimeRange(form)}</strong>
            </div>
          </div>

          <div className="event-summary-item">
            <MapPin size={19} />

            <div>
              <span>Lokalizacja</span>

              <strong>{form.location}</strong>
            </div>
          </div>

          <div className="event-summary-item">
            <User size={19} />

            <div>
              <span>Autor wydarzenia</span>

              <strong>{authorName}</strong>
            </div>
          </div>

          <div className="event-summary-item full-width">
            <AlignLeft size={19} />

            <div>
              <span>Opis wydarzenia</span>

              <p>{form.description.trim() || 'Nie dodano opisu wydarzenia.'}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="event-summary-section">
        <div className="event-summary-section-header">
          <h3>
            <Users size={16} />
            ODBIORCY WYDARZENIA
          </h3>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={h.saving}
            onClick={() => h.goToStep(2)}
          >
            <Pencil size={14} />
            Zmień
          </button>
        </div>

        <div
          className={[
            'event-summary-audience',
            allUnitSelected ? 'is-whole-unit' : 'is-limited',
          ].join(' ')}
        >
          <div className="event-summary-audience-icon">
            {allUnitSelected ? <Building2 size={26} /> : <Users size={26} />}
          </div>

          <div className="event-summary-audience-content">
            <span>Wybrani odbiorcy</span>

            <strong>{audienceLabel}</strong>
          </div>
        </div>

        {!allUnitSelected && hasAudience && (
          <div className="event-summary-audience-groups">
            {audienceGroups
              .filter((group) => group.selected)
              .map((group) => {
                const Icon = group.icon;

                return (
                  <div
                    key={group.key}
                    className={[
                      'event-summary-audience-group',
                      group.key,
                      'is-selected',
                    ].join(' ')}
                  >
                    <div className="event-summary-group-icon">
                      <Icon size={21} />
                    </div>

                    <div className="event-summary-group-content">
                      <strong>{group.label}</strong>

                      <span>Cała grupa</span>
                    </div>

                    <CheckCircle2
                      size={18}
                      className="event-summary-group-check"
                    />
                  </div>
                );
              })}

            {customCount > 0 && (
              <div className="event-summary-audience-group custom is-selected">
                <div className="event-summary-group-icon">
                  <UserCheck size={21} />
                </div>

                <div className="event-summary-group-content">
                  <strong>Spersonalizowani odbiorcy</strong>

                  <span>Indywidualnie wybrane osoby</span>
                </div>

                <span className="event-summary-group-count">{customCount}</span>
              </div>
            )}
          </div>
        )}

        {!hasAudience && (
          <div className="event-summary-warning">
            Nie wybrano odbiorców wydarzenia.
          </div>
        )}
      </section>

      <section className="event-summary-section">
        <div className="event-summary-section-header">
          <h3>
            <Users size={16} />
            UCZESTNICY ({participantCount})
          </h3>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={h.saving}
            onClick={() => h.goToStep(2)}
          >
            <Pencil size={14} />
            Zmień
          </button>
        </div>

        <div className="event-summary-participant-statistics">
          <div className="event-summary-participant-stat total">
            <UserCheck size={18} />

            <strong>{participantCount}</strong>

            <span>Łącznie uczestników</span>
          </div>

          <div className="event-summary-participant-stat mdp">
            <Flame size={18} />

            <strong>{mdpCount}</strong>

            <span>Druhowie MDP</span>
          </div>

          <div className="event-summary-participant-stat osp">
            <Shield size={18} />

            <strong>{ospCount}</strong>

            <span>Druhowie OSP</span>
          </div>

          <div className="event-summary-participant-stat osp_management">
            <ShieldCheck size={18} />

            <strong>{managementCount}</strong>

            <span>OSP Zarządzający</span>
          </div>
        </div>

        {selectedParticipants.length === 0 ? (
          <div className="event-summary-empty">
            <Users size={26} />

            <strong>
              {hasAudience
                ? 'Brak aktualnie przypisanych uczestników'
                : 'Nie wybrano uczestników'}
            </strong>

            <p>
              {hasAudience
                ? 'Wybrano odbiorców, ale nie ma obecnie uczestników do zapisania na liście.'
                : 'Wróć do poprzedniego etapu i wybierz odbiorców wydarzenia.'}
            </p>
          </div>
        ) : (
          <details className="event-summary-members-collapse">
            <summary className="event-summary-members-toggle">
              <Users size={17} />

              <span>Imienna lista uczestników ({participantCount})</span>

              <ChevronDown size={18} className="event-summary-collapse-icon" />
            </summary>

            <div className="event-summary-members">
              {selectedParticipants.map((member) => (
                <div className="event-summary-member" key={member.id}>
                  <div className="event-summary-avatar">
                    {member.photoURL ? (
                      <img src={member.photoURL} alt="" loading="lazy" />
                    ) : (
                      `${member.firstName.charAt(0)}${member.lastName.charAt(
                        0
                      )}`
                    )}
                  </div>

                  <div className="event-summary-member-name">
                    <strong>
                      {member.firstName} {member.lastName}
                    </strong>

                    <span>{accountLabels[member.accountType]}</span>
                  </div>

                  {!member.active ? (
                    <span className="event-summary-inactive">Nieaktywny</span>
                  ) : (
                    <CheckCircle2
                      size={17}
                      className="event-summary-member-check"
                    />
                  )}
                </div>
              ))}
            </div>
          </details>
        )}

        {selectedParticipants.length !== participantCount && (
          <div className="event-summary-warning">
            Nie udało się wczytać danych wszystkich uczestników.
          </div>
        )}
      </section>

      <section className="event-summary-section">
        <div className="event-summary-section-header">
          <h3>
            <ClipboardCheck size={16} />
            DEKLARACJE UDZIAŁU
          </h3>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={h.saving}
            onClick={() => h.goToStep(1)}
          >
            <Pencil size={14} />
            Zmień
          </button>
        </div>

        <div
          className={[
            'event-summary-declarations',
            declarationsEnabled ? 'is-enabled' : 'is-disabled',
          ].join(' ')}
        >
          <div className="event-summary-declarations-header">
            <div className="event-summary-declarations-icon">
              <ClipboardCheck size={24} />
            </div>

            <div className="event-summary-declarations-content">
              <strong>Deklaracje udziału</strong>

              <span>
                {declarationsEnabled
                  ? 'Wszyscy aktywni zaproszeni odbiorcy mogą zadeklarować udział po opublikowaniu wydarzenia.'
                  : 'Dla tego wydarzenia nie będą zbierane deklaracje udziału.'}
              </span>
            </div>

            <span
              className={[
                'event-summary-declarations-status',
                declarationsEnabled ? 'is-enabled' : 'is-disabled',
              ].join(' ')}
            >
              {declarationsEnabled ? (
                <CheckCircle2 size={15} />
              ) : (
                <XCircle size={15} />
              )}

              {declarationsEnabled ? 'Włączone' : 'Wyłączone'}
            </span>
          </div>

          {declarationsEnabled && (
            <>
              <div className="event-summary-declarations-options">
                <div className="event-summary-declarations-option is-yes">
                  <CheckCircle2 size={20} />

                  <div>
                    <strong>Będę</strong>

                    <span>Planuję uczestniczyć</span>
                  </div>
                </div>

                <div className="event-summary-declarations-option is-no">
                  <XCircle size={20} />

                  <div>
                    <strong>Nie będzie mnie</strong>

                    <span>Nie planuję uczestniczyć</span>
                  </div>
                </div>
              </div>

              {declarationRecipientsAvailable ? (
                <>
                  <div className="event-summary-declarations-stat">
                    <Users size={19} />

                    <div>
                      <span>Aktualni odbiorcy deklaracji</span>

                      <strong>{declarationRecipientCount}</strong>
                    </div>
                  </div>

                  <div className="event-summary-declarations-groups">
                    <div className="event-summary-declarations-group mdp">
                      <Flame size={18} />

                      <div>
                        <span>Druhowie MDP</span>

                        <strong>{declarationMdpCount}</strong>
                      </div>
                    </div>

                    <div className="event-summary-declarations-group osp">
                      <Shield size={18} />

                      <div>
                        <span>Druhowie OSP</span>

                        <strong>{declarationOspCount}</strong>
                      </div>
                    </div>

                    <div className="event-summary-declarations-group osp_management">
                      <ShieldCheck size={18} />

                      <div>
                        <span>OSP Zarządzający</span>

                        <strong>{declarationManagementCount}</strong>
                      </div>
                    </div>
                  </div>

                  {declarationRecipientCount === 0 && (
                    <div className="event-summary-warning" role="status">
                      Deklaracje są włączone, ale obecnie nie ma aktywnych
                      odbiorców uprawnionych do udzielenia odpowiedzi.
                    </div>
                  )}
                </>
              ) : (
                <div className="event-summary-warning" role="status">
                  Aktualna lista odbiorców deklaracji jest niedostępna. Nie
                  można obecnie ustalić liczby uprawnionych osób.
                </div>
              )}

              <div className="event-summary-declarations-info">
                <Info size={18} />

                <div>
                  <strong>Zasady składania deklaracji</strong>

                  <p>
                    Odpowiedzi są dobrowolne. Deklaracje są dostępne po
                    opublikowaniu wydarzenia.
                  </p>

                  <p>
                    Odpowiedź można zmienić lub wycofać do rozpoczęcia
                    wydarzenia.
                  </p>

                  <p>Organizator i administrator mają dostęp do odpowiedzi.</p>
                </div>
              </div>
            </>
          )}

          <div className="event-summary-declarations-info">
            <Info size={18} />

            <div>
              <strong>Informacja dla organizatora</strong>

              <p>
                Deklaracje udziału mają charakter wyłącznie informacyjny. Nie
                wpływają na listę obecności, frekwencję ani statystyki członków.
              </p>

              <p>
                Lista obecności nadal będzie tworzona na podstawie zapisanych
                uczestników wydarzenia, niezależnie od udzielonych odpowiedzi.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="event-summary-info">
        <Info size={20} />

        <div>
          <strong>Informacja o zapisie</strong>

          <p>
            Wersja robocza pozwala zachować wydarzenie bez udostępniania go
            odbiorcom.
          </p>

          <p>
            Po opublikowaniu wydarzenie będzie dostępne dla wybranych odbiorców.
            Jeżeli deklaracje udziału są włączone, uprawnieni odbiorcy będą
            mogli udzielić odpowiedzi do rozpoczęcia wydarzenia.
          </p>
        </div>
      </div>
    </div>
  );
}

export default EventSummary;

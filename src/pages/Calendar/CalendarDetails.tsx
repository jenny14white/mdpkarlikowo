import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { appRoutes } from '../../config/navigation';
import {
  CalendarDays,
  Clock,
  MapPin,
  AlignLeft,
  User,
  Users,
  Building2,
  CheckCircle2,
  XCircle,
  ClipboardCheck,
  ClipboardList,
  RotateCcw,
  AlertCircle,
  Loader2,
  Lock,
  Flame,
  Shield,
  ShieldCheck,
  UserRoundPlus,
  Info,
  Plus,
  ChevronRight,
  ExternalLink,
  UserCheck,
  UserX,
  Percent,
} from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import type { useCalendar } from '../../hooks/useCalendar';
import { useAttendance } from '../../hooks/useAttendance';
import { useEventDeclarations } from '../../hooks/useEventDeclarations';
import {
  EVENT_TYPES,
  EVENT_STATUS_LABELS,
  EVENT_STATUS_COLORS,
  EVENT_AUDIENCE_GROUP_LABELS,
  getEventStatus,
  formatEventDateRange,
  formatEventTimeRange,
  getEventAudience,
  isEventVisibleInPersonalCalendar,
  isEventVisibleInUnitCalendar,
} from '../../types/event';
import {
  formatAttendanceDate,
  getAttendanceListsForEvent,
  calculateAttendanceStatistics,
} from '../../types/attendance';
import { EVENT_DECLARATION_LABELS } from '../../types/eventDeclaration';
import { EVENT_ICONS } from '../Events/EventLegend';
import './CalendarDetails.css';

interface CalendarDetailsProps {
  h: ReturnType<typeof useCalendar>;
}

const AUDIENCE_ICONS = {
  mdp: Flame,
  osp: Shield,
  osp_management: ShieldCheck,
};

interface CalendarAttendanceProps {
  eventId: string;
}

function CalendarAttendance({ eventId }: CalendarAttendanceProps) {
  const navigate = useNavigate();
  const attendance = useAttendance();

  const canViewAttendance = attendance.canView;
  const canCreateAttendance = attendance.canCreateEvent === true;
  const canStatistics = attendance.canStatistics === true;
  const listsLoading = attendance.listsLoading;
  const listsError = attendance.listsError;

  const linkedLists = useMemo(
    () =>
      canViewAttendance
        ? getAttendanceListsForEvent(
            Array.isArray(attendance.lists) ? attendance.lists : [],
            eventId
          )
        : [],
    [attendance.lists, eventId, canViewAttendance]
  );

  if (!canViewAttendance) {
    return null;
  }

  function handleOpenList(listId: string) {
    if (!canViewAttendance) {
      return;
    }

    const params = new URLSearchParams({
      listId,
    });

    navigate(`${appRoutes.attendance}?${params.toString()}`);
  }

  function handleCreateAttendance() {
    if (!canCreateAttendance || !canViewAttendance) {
      return;
    }

    const params = new URLSearchParams({
      mode: 'createEvent',
      eventId,
    });

    navigate(`${appRoutes.attendance}?${params.toString()}`);
  }

  function handleOpenAllLists() {
    if (!canViewAttendance) {
      return;
    }

    const params = new URLSearchParams({
      mode: 'list',
      eventId,
    });

    navigate(`${appRoutes.attendance}?${params.toString()}`);
  }

  return (
    <section
      className="calendar-details-attendance"
      aria-labelledby="calendar-attendance-title"
      aria-busy={listsLoading}
    >
      <div className="calendar-details-attendance-header">
        <div className="calendar-details-attendance-icon">
          <ClipboardList size={25} />
        </div>

        <div className="calendar-details-attendance-heading">
          <h3 id="calendar-attendance-title">Listy obecności</h3>

          <p>Listy obecności powiązane z tym wydarzeniem.</p>
        </div>

        {!listsLoading && !listsError && (
          <span className="calendar-details-attendance-count">
            {linkedLists.length}
          </span>
        )}
      </div>

      {listsLoading ? (
        <div className="calendar-details-attendance-loading" role="status">
          <Loader2 size={24} className="calendar-details-spinner" />

          <strong>Wczytywanie list obecności...</strong>

          <span>Trwa pobieranie danych wydarzenia.</span>
        </div>
      ) : listsError ? (
        <div className="calendar-details-attendance-error" role="alert">
          <AlertCircle size={23} />

          <strong>Nie udało się wczytać list obecności</strong>

          <p>{listsError}</p>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void attendance.refresh()}
          >
            <RotateCcw size={15} />
            Spróbuj ponownie
          </button>
        </div>
      ) : (
        <>
          {linkedLists.length === 0 ? (
            <div className="calendar-details-attendance-empty">
              <div className="calendar-details-attendance-empty-icon">
                <ClipboardList size={30} />
              </div>

              <strong>Brak list obecności</strong>

              <p>
                Do tego wydarzenia nie przypisano jeszcze żadnej listy
                obecności.
              </p>

              {canCreateAttendance && (
                <span>
                  Możesz utworzyć listę na podstawie zapisanych uczestników
                  wydarzenia.
                </span>
              )}
            </div>
          ) : (
            <div className="calendar-details-attendance-lists">
              {linkedLists.map((list) => {
                const statistics = calculateAttendanceStatistics(list.entries);

                const percentage = Math.min(
                  100,
                  Math.max(0, statistics.percentage)
                );

                const percentageLabel = percentage.toLocaleString('pl-PL', {
                  maximumFractionDigits: 1,
                });

                return (
                  <button
                    key={list.id}
                    type="button"
                    className="calendar-details-attendance-card"
                    aria-label={`Otwórz listę obecności: ${list.name}`}
                    onClick={() => handleOpenList(list.id)}
                  >
                    <div className="calendar-details-attendance-card-header">
                      <div className="calendar-details-attendance-card-icon">
                        <ClipboardCheck size={22} />
                      </div>

                      <div className="calendar-details-attendance-card-title">
                        <strong>{list.name}</strong>

                        <span>
                          <CalendarDays size={13} />

                          {formatAttendanceDate(list.date)}
                        </span>
                      </div>

                      <ChevronRight
                        size={19}
                        className="calendar-details-attendance-card-arrow"
                      />
                    </div>

                    {canStatistics && (
                      <>
                        <div className="calendar-details-attendance-card-statistics">
                          <div className="total">
                            <Users size={17} />

                            <strong>{statistics.total}</strong>

                            <span>Uczestnicy</span>
                          </div>

                          <div className="present">
                            <UserCheck size={17} />

                            <strong>{statistics.present}</strong>

                            <span>Obecni</span>
                          </div>

                          <div className="absent">
                            <UserX size={17} />

                            <strong>{statistics.absent}</strong>

                            <span>Nieobecni</span>
                          </div>

                          <div className="excused">
                            <Clock size={17} />

                            <strong>{statistics.excused}</strong>

                            <span>Usprawiedliwieni</span>
                          </div>
                        </div>

                        <div className="calendar-details-attendance-card-percentage">
                          <div className="calendar-details-attendance-card-percentage-header">
                            <span>
                              <Percent size={14} />
                              Frekwencja
                            </span>

                            <strong>{percentageLabel}%</strong>
                          </div>

                          <div
                            className="calendar-details-attendance-card-progress"
                            role="progressbar"
                            aria-label="Frekwencja"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={percentage}
                          >
                            <div
                              style={{
                                width: `${percentage}%`,
                              }}
                            />
                          </div>
                        </div>
                      </>
                    )}

                    <div className="calendar-details-attendance-card-footer">
                      <span>
                        <User size={13} />

                        {list.createdByName}
                      </span>

                      <span className="calendar-details-attendance-card-open">
                        Otwórz listę
                        <ExternalLink size={13} />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {(canCreateAttendance || linkedLists.length > 0) && (
            <div className="calendar-details-attendance-actions">
              {canCreateAttendance && (
                <button
                  type="button"
                  className="btn btn-primary calendar-details-attendance-create"
                  onClick={handleCreateAttendance}
                >
                  <Plus size={18} />

                  {linkedLists.length > 0
                    ? 'Utwórz kolejną listę obecności'
                    : 'Utwórz listę obecności'}
                </button>
              )}

              {linkedLists.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary calendar-details-attendance-view-all"
                  onClick={handleOpenAllLists}
                >
                  <ClipboardList size={17} />
                  Wszystkie listy tego wydarzenia
                </button>
              )}
            </div>
          )}

          <div className="calendar-details-attendance-information">
            <Info size={19} />

            <div>
              <strong>Informacja o listach obecności</strong>

              <p>
                Do jednego wydarzenia można przypisać wiele list obecności, na
                przykład dla poszczególnych dni, zbiórek lub części wydarzenia.
              </p>

              <p>
                Każda lista posiada własnych uczestników, oznaczenia obecności i
                statystyki frekwencji.
              </p>

              <p>
                Deklaracje udziału nie wpływają na wybór uczestników ani
                oznaczenia ich obecności.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function CalendarDetails({ h }: CalendarDetailsProps) {
  const event = h.selectedEvent;

  const currentUser = {
    id: h.userId ?? '',
    accountType: h.accountType ?? '',
  };

  const canDisplay = Boolean(
    event &&
      h.ready &&
      h.canView &&
      h.userId &&
      !h.loading &&
      !h.error &&
      event.publicationStatus === 'published' &&
      (h.scope === 'personal'
        ? isEventVisibleInPersonalCalendar(event, currentUser)
        : h.canViewUnit && isEventVisibleInUnitCalendar(event))
  );

  const declarations = useEventDeclarations({
    event: canDisplay ? event : null,
    enabled: canDisplay && event?.declarationsEnabled === true,
  });

  if (!event || !canDisplay) {
    return null;
  }

  const definition = EVENT_TYPES[event.type];
  const EventIcon = EVENT_ICONS[event.type];
  const status = getEventStatus(event, declarations.now);
  const audience = getEventAudience(event);

  const showDeclarations =
    event.declarationsEnabled === true && declarations.canViewOwnDeclaration;

  const declarationStatus = declarations.ownStatus;

  const declarationError = declarations.operationError || declarations.error;

  const declarationStatusLabel = EVENT_DECLARATION_LABELS[declarationStatus];

  const DeclarationStatusIcon =
    declarationStatus === 'yes'
      ? CheckCircle2
      : declarationStatus === 'no'
      ? XCircle
      : ClipboardCheck;

  const declarationsClosed = declarations.isClosed;

  const canRespond =
    declarations.canRespond && !declarations.busy && !declarationsClosed;

  const canWithdraw =
    declarations.canWithdraw && !declarations.busy && !declarationsClosed;

  async function handleDeclareYes() {
    if (!canRespond || declarationStatus === 'yes') {
      return;
    }

    await declarations.declareYes();
  }

  async function handleDeclareNo() {
    if (!canRespond || declarationStatus === 'no') {
      return;
    }

    await declarations.declareNo();
  }

  async function handleWithdraw() {
    if (!canWithdraw) {
      return;
    }

    await declarations.withdraw();
  }

  return (
    <Dialog
      title="Szczegóły wydarzenia"
      tone="neutral"
      size="lg"
      showIcon={false}
      showFooter={false}
      className="calendar-details-dialog"
      onClose={h.closeEvent}
    >
      <div className="calendar-details">
        <div
          className="calendar-details-banner"
          style={{
            borderColor: `${definition.color}45`,
            backgroundColor: `${definition.color}10`,
          }}
        >
          <div
            className="calendar-details-icon"
            style={{
              color: definition.color,
              backgroundColor: `${definition.color}20`,
            }}
          >
            <EventIcon size={28} />
          </div>

          <div className="calendar-details-heading">
            <span
              className="calendar-details-type"
              style={{
                color: definition.color,
              }}
            >
              {definition.label}
            </span>

            <h2>{event.name}</h2>

            <div className="calendar-details-badges">
              <span
                className="calendar-details-status"
                style={{
                  color: EVENT_STATUS_COLORS[status],
                  backgroundColor: `${EVENT_STATUS_COLORS[status]}18`,
                }}
              >
                <span
                  className="calendar-details-status-dot"
                  style={{
                    backgroundColor: EVENT_STATUS_COLORS[status],
                  }}
                />

                {EVENT_STATUS_LABELS[status]}
              </span>

              {showDeclarations && (
                <span className="calendar-details-declaration-badge">
                  {declarationsClosed ? (
                    <Lock size={13} />
                  ) : (
                    <ClipboardCheck size={13} />
                  )}

                  {declarationsClosed
                    ? 'Deklaracje zamknięte'
                    : 'Deklaracje udziału'}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="calendar-details-fields">
          <div className="calendar-details-field">
            <div className="calendar-details-field-icon date">
              <CalendarDays size={20} />
            </div>

            <div className="calendar-details-field-content">
              <span>Termin wydarzenia</span>

              <strong>{formatEventDateRange(event)}</strong>
            </div>
          </div>

          <div className="calendar-details-field">
            <div className="calendar-details-field-icon time">
              <Clock size={20} />
            </div>

            <div className="calendar-details-field-content">
              <span>Godzina</span>

              <strong>{formatEventTimeRange(event)}</strong>
            </div>
          </div>

          <div className="calendar-details-field">
            <div className="calendar-details-field-icon location">
              <MapPin size={20} />
            </div>

            <div className="calendar-details-field-content">
              <span>Miejsce wydarzenia</span>

              <strong>{event.location}</strong>
            </div>
          </div>

          <div className="calendar-details-field">
            <div className="calendar-details-field-icon author">
              <User size={20} />
            </div>

            <div className="calendar-details-field-content">
              <span>Autor wydarzenia</span>

              <strong>{event.createdByName}</strong>
            </div>
          </div>
        </div>

        <div className="calendar-details-content-grid">
          <div className="calendar-details-description">
            <h3>
              <AlignLeft size={18} />
              Opis wydarzenia
            </h3>

            {event.description.trim() ? (
              <p>{event.description}</p>
            ) : (
              <p className="calendar-details-empty-description">
                Nie dodano opisu wydarzenia.
              </p>
            )}
          </div>

          <div className="calendar-details-audience">
            <h3>
              <Users size={18} />
              Odbiorcy wydarzenia
            </h3>

            <div className="calendar-details-audience-groups">
              {audience.wholeUnit ? (
                <span className="calendar-details-audience-tag whole-unit">
                  <Building2 size={16} />
                  Cała jednostka
                </span>
              ) : (
                audience.accountTypes.map((group) => {
                  const GroupIcon = AUDIENCE_ICONS[group];

                  return (
                    <span
                      key={group}
                      className={`calendar-details-audience-tag ${group}`}
                    >
                      <GroupIcon size={16} />

                      {EVENT_AUDIENCE_GROUP_LABELS[group]}
                    </span>
                  );
                })
              )}

              {!audience.wholeUnit && audience.userIds.length > 0 && (
                <span className="calendar-details-audience-tag custom">
                  <UserRoundPlus size={16} />
                  Spersonalizowani odbiorcy ({audience.userIds.length})
                </span>
              )}

              {!audience.wholeUnit &&
                audience.accountTypes.length === 0 &&
                audience.userIds.length === 0 && (
                  <span className="calendar-details-audience-empty">
                    Nie określono odbiorców.
                  </span>
                )}
            </div>
          </div>
        </div>

        {showDeclarations && (
          <section
            className="calendar-details-declarations"
            aria-busy={declarations.loading || declarations.busy}
            aria-labelledby="calendar-declarations-title"
          >
            <div className="calendar-details-declarations-header">
              <div className="calendar-details-declarations-icon">
                <ClipboardCheck size={24} />
              </div>

              <div className="calendar-details-declarations-heading">
                <h3 id="calendar-declarations-title">Deklaracja udziału</h3>

                <p>
                  Poinformuj organizatora, czy planujesz uczestniczyć w
                  wydarzeniu.
                </p>
              </div>

              <span className="calendar-details-declarations-optional">
                Dobrowolne
              </span>
            </div>

            {declarations.loading ? (
              <div
                className="calendar-details-declarations-loading"
                role="status"
              >
                <Loader2 size={21} className="calendar-details-spinner" />

                <span>Wczytywanie Twojej deklaracji...</span>
              </div>
            ) : declarations.error ? (
              <div className="calendar-details-declarations-unavailable">
                <div
                  className="calendar-details-declarations-error"
                  role="alert"
                >
                  <AlertCircle size={18} />

                  <span>{declarations.error}</span>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={declarations.busy}
                  onClick={declarations.refresh}
                >
                  <RotateCcw size={15} />
                  Spróbuj ponownie
                </button>
              </div>
            ) : (
              <>
                <div
                  className={[
                    'calendar-details-declaration-current',
                    declarationStatus === 'yes'
                      ? 'is-yes'
                      : declarationStatus === 'no'
                      ? 'is-no'
                      : 'is-none',
                  ].join(' ')}
                  aria-live="polite"
                >
                  <div className="calendar-details-declaration-current-icon">
                    <DeclarationStatusIcon size={24} />
                  </div>

                  <div className="calendar-details-declaration-current-content">
                    <span>Twoja deklaracja</span>

                    <strong>{declarationStatusLabel}</strong>

                    <small>
                      {declarationStatus === 'yes'
                        ? 'Zadeklarowano udział w wydarzeniu.'
                        : declarationStatus === 'no'
                        ? 'Zadeklarowano brak udziału w wydarzeniu.'
                        : 'Nie udzielono jeszcze odpowiedzi.'}
                    </small>
                  </div>
                </div>

                {declarationsClosed ? (
                  <div className="calendar-details-declarations-closed">
                    <Lock size={19} />

                    <div>
                      <strong>Deklaracje zostały zamknięte</strong>

                      <p>
                        Nie można już składać, zmieniać ani wycofywać deklaracji
                        udziału.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className="calendar-details-declarations-actions"
                      role="group"
                      aria-label="Wybierz deklarację udziału"
                    >
                      <button
                        type="button"
                        className={[
                          'calendar-details-declaration-button',
                          'yes',
                          declarationStatus === 'yes' ? 'is-selected' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        aria-pressed={declarationStatus === 'yes'}
                        disabled={!canRespond || declarationStatus === 'yes'}
                        onClick={() => void handleDeclareYes()}
                      >
                        <CheckCircle2 size={24} />

                        <strong>Będę</strong>

                        <span>Planuję uczestniczyć</span>
                      </button>

                      <button
                        type="button"
                        className={[
                          'calendar-details-declaration-button',
                          'no',
                          declarationStatus === 'no' ? 'is-selected' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        aria-pressed={declarationStatus === 'no'}
                        disabled={!canRespond || declarationStatus === 'no'}
                        onClick={() => void handleDeclareNo()}
                      >
                        <XCircle size={24} />

                        <strong>Nie będzie mnie</strong>

                        <span>Nie planuję uczestniczyć</span>
                      </button>
                    </div>

                    {declarationStatus !== 'none' && (
                      <div className="calendar-details-declarations-withdraw">
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={!canWithdraw}
                          onClick={() => void handleWithdraw()}
                        >
                          <RotateCcw size={15} />
                          Wycofaj deklarację
                        </button>
                      </div>
                    )}
                  </>
                )}

                {declarations.busy && (
                  <div
                    className="calendar-details-declarations-loading"
                    role="status"
                  >
                    <Loader2 size={18} className="calendar-details-spinner" />

                    <span>Zapisywanie deklaracji...</span>
                  </div>
                )}

                {declarations.operationError && (
                  <div
                    className="calendar-details-declarations-error"
                    role="alert"
                  >
                    <AlertCircle size={18} />

                    <span>{declarations.operationError}</span>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={declarations.clearMessages}
                    >
                      Zamknij
                    </button>
                  </div>
                )}

                {declarations.success && !declarationError && (
                  <div
                    className="calendar-details-declarations-success"
                    role="status"
                  >
                    <CheckCircle2 size={18} />

                    <span>{declarations.success}</span>
                  </div>
                )}
              </>
            )}

            <div className="calendar-details-declarations-information">
              <Info size={18} />

              <div>
                <strong>Informacja o deklaracjach</strong>

                <p>
                  Odpowiedzi są dobrowolne. Deklaracje są dostępne po
                  opublikowaniu wydarzenia.
                </p>

                <p>
                  Odpowiedź można zmienić lub wycofać do rozpoczęcia wydarzenia.
                </p>

                <p>Organizator i administrator mają dostęp do odpowiedzi.</p>

                <p>
                  Deklaracja udziału ma charakter wyłącznie informacyjny. Nie
                  stanowi potwierdzenia rzeczywistej obecności na wydarzeniu i
                  nie wpływa na listę obecności, frekwencję ani statystyki
                  członków.
                </p>
              </div>
            </div>
          </section>
        )}

        <CalendarAttendance
          key={`${h.userId}:${event.id}`}
          eventId={event.id}
        />

        <div className="calendar-details-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.closeEvent}
          >
            Zamknij
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default CalendarDetails;

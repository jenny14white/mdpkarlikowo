import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { appRoutes } from '../../config/navigation';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  X,
  CalendarDays,
  Clock,
  MapPin,
  AlignLeft,
  User,
  Users,
  Pencil,
  Send,
  Ban,
  ClipboardList,
  ClipboardCheck,
  History,
  Search,
  AlertCircle,
  Building2,
  UserCheck,
  Info,
  Flame,
  Shield,
  ShieldCheck,
  ChevronDown,
  CheckCircle2,
  XCircle,
  Plus,
  ChevronRight,
  Loader2,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../config/permissions';
import { db } from '../../lib/firebase';
import type { useEvents } from '../../hooks/useEvents';
import {
  EVENT_TYPES,
  EVENT_STATUS_COLORS,
  EVENT_STATUS_LABELS,
  EVENT_LIMITS,
  EVENT_AUDIENCE_GROUP_LABELS,
  formatEventDateRange,
  formatEventTimeRange,
  getEventStatus,
  getEventAudience,
  getEventAudienceLabel,
} from '../../types/event';
import { formatAttendanceDate } from '../../types/attendance';
import { EventDeclarations } from './EventDeclarations';
import { EVENT_ICONS } from './EventLegend';
import './EventDetails.css';

interface EventDetailsProps {
  h: ReturnType<typeof useEvents>;
}

interface LinkedAttendanceList {
  id: string;
  name: string;
  date: string;
  createdByName: string;
  total: number;
  present: number;
  absent: number;
  excused: number;
  percentage: number;
}

interface LinkedAttendanceState {
  key: string;
  lists: LinkedAttendanceList[];
  loading: boolean;
  error: string;
}

const accountLabels = {
  mdp: 'Druh MDP',
  osp: 'Druh OSP',
  osp_management: 'Druh OSP Zarządzający',
};

const audienceIcons = {
  mdp: Flame,
  osp: Shield,
  osp_management: ShieldCheck,
};

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l');
}

function formatTimestamp(timestamp: { toDate: () => Date }): string {
  return timestamp.toDate().toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
  });
}

function scrollToTop(): void {
  window.dispatchEvent(new Event('mdp:scroll-to-top'));
}

function safeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
}

function safeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function useLinkedAttendance(
  eventId: string | null,
  userId: string | null,
  enabled: boolean
) {
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [state, setState] = useState<LinkedAttendanceState>({
    key: '',
    lists: [],
    loading: false,
    error: '',
  });

  const key =
    enabled && eventId && userId
      ? `${userId}:${eventId}:${refreshVersion}`
      : '';

  useEffect(() => {
    if (!key || !eventId || !enabled) {
      return;
    }

    if (!db) {
      setState({
        key,
        lists: [],
        loading: false,
        error: 'Baza danych jest niedostępna.',
      });

      return;
    }

    let active = true;

    setState({
      key,
      lists: [],
      loading: true,
      error: '',
    });

    const attendanceQuery = query(
      collection(db, 'attendanceLists'),
      where('eventId', '==', eventId)
    );

    const unsubscribe = onSnapshot(
      attendanceQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (
          !active ||
          snapshot.metadata.fromCache ||
          snapshot.metadata.hasPendingWrites
        ) {
          return;
        }

        const lists: LinkedAttendanceList[] = snapshot.docs.map((document) => {
          const data = document.data();

          const statistics =
            data.statistics && typeof data.statistics === 'object'
              ? data.statistics
              : {};

          return {
            id: document.id,
            name: safeString(data.name) || 'Lista obecności',
            date: safeString(data.date),
            createdByName: safeString(data.createdByName),
            total: safeNumber(statistics.total),
            present: safeNumber(statistics.present),
            absent: safeNumber(statistics.absent),
            excused: safeNumber(statistics.excused),
            percentage: Math.min(100, safeNumber(statistics.percentage)),
          };
        });

        lists.sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            a.name.localeCompare(b.name, 'pl') ||
            a.id.localeCompare(b.id)
        );

        setState({
          key,
          lists,
          loading: false,
          error: '',
        });
      },
      (error) => {
        if (!active) {
          return;
        }

        setState({
          key,
          lists: [],
          loading: false,
          error:
            error.code === 'permission-denied'
              ? 'Nie masz uprawnień do odczytu list obecności.'
              : 'Nie udało się pobrać list obecności.',
        });
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [key, eventId, enabled]);

  const current = Boolean(key && state.key === key);

  return {
    lists: current ? state.lists : [],
    loading: Boolean(key && (!current || state.loading)),
    error: current ? state.error : '',
    refresh: () => setRefreshVersion((value) => value + 1),
  };
}

export function EventDetails({ h }: EventDetailsProps) {
  const navigate = useNavigate();
  const permissions = usePermissions();

  const [tab, setTab] = useState<
    'details' | 'participants' | 'attendance' | 'declarations'
  >('details');
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [localError, setLocalError] = useState('');

  const event = h.selectedEvent;

  const canViewAttendance =
    h.ready &&
    h.canView &&
    !permissions.loading &&
    !permissions.error &&
    permissions.hasPermission(PERMISSIONS.ATTENDANCE_VIEW);

  const canCreateAttendance =
    canViewAttendance &&
    permissions.hasPermission(PERMISSIONS.ATTENDANCE_CREATE) &&
    permissions.hasPermission(PERMISSIONS.USERS_VIEW);

  const canViewAttendanceStatistics =
    canViewAttendance &&
    permissions.hasPermission(PERMISSIONS.ATTENDANCE_STATISTICS);

  useEffect(() => {
    setTab('details');
    setSearch('');
    setConfirmPublish(false);
    setConfirmCancel(false);
  }, [event?.id]);

  const linkedAttendance = useLinkedAttendance(
    event?.id ?? null,
    h.userId ?? null,
    canViewAttendance
  );

  useEffect(() => {
    if (!canViewAttendance && tab === 'attendance') setTab('details');
  }, [canViewAttendance, tab]);

  if (!event) return null;

  const definition = EVENT_TYPES[event.type];
  const Icon = EVENT_ICONS[event.type];
  const status = getEventStatus(event, h.now);

  const audience = getEventAudience(event);
  const audienceLabel = getEventAudienceLabel(audience);

  const isWholeUnit = audience.wholeUnit;
  const isPublished = event.publicationStatus === 'published';
  const isDraft = event.publicationStatus === 'draft';
  const isCancelled = event.publicationStatus === 'cancelled';

  const declarationsEnabled = event.declarationsEnabled === true;

  const canEdit = h.canEditEvent(event);
  const canPublish = h.canPublishEvent(event);
  const canCancel = h.canCancelEvent(event);

  const canCreateLinkedAttendance = canCreateAttendance && isPublished;

  const hasOperations = canEdit || canPublish || canCancel;

  const AudienceIcon = isWholeUnit ? Building2 : Users;

  const participants = [...event.participants].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, 'pl') ||
      a.firstName.localeCompare(b.firstName, 'pl')
  );

  const searchTerms = normalizeSearch(search).split(/\s+/).filter(Boolean);

  const filteredParticipants = participants.filter((participant) => {
    const searchable = normalizeSearch(
      `${participant.firstName} ${participant.lastName} ${
        accountLabels[participant.accountType]
      }`
    );

    return searchTerms.every((term) => searchable.includes(term));
  });

  const customCount = audience.userIds.length;

  const hasAudience =
    audience.wholeUnit || audience.accountTypes.length > 0 || customCount > 0;

  async function handlePublish() {
    if (!event || h.saving || !h.canPublishEvent(event)) {
      return;
    }

    const success = await h.publish(event.id);

    if (success) {
      setConfirmPublish(false);
      scrollToTop();
    }
  }

  async function handleCancel() {
    if (!event || h.saving || !h.canCancelEvent(event)) {
      return;
    }

    const value = reason.trim();

    if (value.length < 2) {
      setLocalError('Powód odwołania musi zawierać co najmniej 2 znaki.');
      return;
    }

    if (value.length > EVENT_LIMITS.cancellationReason) {
      setLocalError(
        `Powód odwołania może zawierać maksymalnie ${EVENT_LIMITS.cancellationReason} znaków.`
      );
      return;
    }

    setLocalError('');

    const success = await h.cancel(event.id, value);

    if (success) {
      setConfirmCancel(false);
      setReason('');
      scrollToTop();
    }
  }

  function handleEdit() {
    if (!event || h.saving || !h.canEditEvent(event)) {
      return;
    }

    h.startEdit(event.id);
    scrollToTop();
  }

  function openPublishDialog() {
    if (h.saving || !canPublish) return;

    h.setFormError('');
    setConfirmPublish(true);
  }

  function openCancelDialog() {
    if (h.saving || !canCancel) return;

    setReason('');
    setLocalError('');
    h.setFormError('');
    setConfirmCancel(true);
  }

  function openAttendanceList(listId: string) {
    if (
      !event ||
      !canViewAttendance ||
      h.saving ||
      linkedAttendance.loading ||
      Boolean(linkedAttendance.error) ||
      !linkedAttendance.lists.some((list) => list.id === listId)
    ) {
      return;
    }

    const params = new URLSearchParams({
      listId,
    });

    navigate(`${appRoutes.attendance}?${params.toString()}`);
    scrollToTop();
  }

  function openAllAttendanceLists() {
    if (!event || !canViewAttendance || h.saving) {
      return;
    }

    const params = new URLSearchParams({
      mode: 'list',
      eventId: event.id,
    });

    navigate(`${appRoutes.attendance}?${params.toString()}`);
    scrollToTop();
  }

  function createAttendanceList() {
    if (!event || !canCreateLinkedAttendance || h.saving) {
      return;
    }

    const params = new URLSearchParams({
      mode: 'createEvent',
      eventId: event.id,
    });

    navigate(`${appRoutes.attendance}?${params.toString()}`);
    scrollToTop();
  }

  return (
    <aside className="event-details" aria-label="Szczegóły wydarzenia">
      <div className="event-details-header">
        <h2>Podgląd wydarzenia</h2>

        <button
          type="button"
          className="btn btn-icon btn-ghost"
          title="Zamknij podgląd"
          aria-label="Zamknij podgląd"
          disabled={h.saving}
          onClick={h.closeDetails}
        >
          <X size={19} />
        </button>
      </div>

      <div className="event-details-content">
        <div className="event-details-title">
          <div
            className="event-details-type-icon"
            style={{
              color: definition.color,
              background: `${definition.color}15`,
              borderColor: `${definition.color}30`,
            }}
          >
            <Icon size={28} />
          </div>

          <h2>{event.name}</h2>

          <span
            className="event-details-type"
            style={{ color: definition.color }}
          >
            {definition.label}
          </span>

          <span
            className="event-details-status"
            style={{
              color: EVENT_STATUS_COLORS[status],
              background: `${EVENT_STATUS_COLORS[status]}12`,
              borderColor: `${EVENT_STATUS_COLORS[status]}30`,
            }}
          >
            <span
              style={{
                background: EVENT_STATUS_COLORS[status],
              }}
            />

            {EVENT_STATUS_LABELS[status]}
          </span>
        </div>

        {isCancelled && (
          <div className="event-details-cancelled">
            <div>
              <Ban size={18} />
              <strong>Wydarzenie odwołane</strong>
            </div>

            <p>{event.cancellationReason || 'Nie podano powodu.'}</p>

            <small>Odwołane przez: {event.cancelledByName || '—'}</small>

            {event.cancelledAt && (
              <small>{formatTimestamp(event.cancelledAt)}</small>
            )}
          </div>
        )}
        <nav
          className="event-details-tabs"
          aria-label="Sekcje wydarzenia"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
        >
          {(['details', 'participants', 'attendance', 'declarations'] as const)
            .filter((value) => value !== 'attendance' || canViewAttendance)
            .map((value) => (
              <button
                key={value}
                type="button"
                className={`btn ${
                  tab === value ? 'btn-primary' : 'btn-secondary'
                }`}
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
              >
                {
                  {
                    details: 'Szczegóły',
                    participants: 'Uczestnicy',
                    attendance: 'Obecności',
                    declarations: 'Deklaracje',
                  }[value]
                }
              </button>
            ))}
        </nav>
        {tab === 'details' && (
          <>
            <div className="event-details-section">
              <h3>INFORMACJE O WYDARZENIU</h3>

              <div className="event-details-field">
                <CalendarDays size={18} />

                <div>
                  <span>Termin</span>
                  <strong>{formatEventDateRange(event)}</strong>
                </div>
              </div>

              <div className="event-details-field">
                <Clock size={18} />

                <div>
                  <span>Godzina</span>
                  <strong>{formatEventTimeRange(event)}</strong>
                </div>
              </div>

              <div className="event-details-field">
                <MapPin size={18} />

                <div>
                  <span>Lokalizacja</span>
                  <strong>{event.location}</strong>
                </div>
              </div>

              <div className="event-details-field">
                <User size={18} />

                <div>
                  <span>Autor wydarzenia</span>
                  <strong>{event.createdByName}</strong>
                </div>
              </div>

              <details className="event-details-collapse">
                <summary className="event-details-collapse-toggle">
                  <AlignLeft size={17} />

                  <span>Opis wydarzenia</span>

                  <ChevronDown
                    size={17}
                    className="event-details-collapse-icon"
                  />
                </summary>

                <div className="event-details-collapse-content">
                  <div className="event-details-field">
                    <div>
                      <p>
                        {event.description.trim() ||
                          'Nie dodano opisu wydarzenia.'}
                      </p>
                    </div>
                  </div>
                </div>
              </details>
            </div>

            <div className="event-details-section">
              <h3>ODBIORCY WYDARZENIA</h3>

              <div className="event-details-audience-tags">
                {isWholeUnit ? (
                  <span className="event-details-audience-tag whole-unit">
                    <Building2 size={16} />
                    Cała jednostka
                  </span>
                ) : (
                  <>
                    {audience.accountTypes.map((accountType) => {
                      const GroupIcon = audienceIcons[accountType];

                      return (
                        <span
                          key={accountType}
                          className={[
                            'event-details-audience-tag',
                            accountType,
                          ].join(' ')}
                        >
                          <GroupIcon size={16} />

                          {EVENT_AUDIENCE_GROUP_LABELS[accountType]}
                        </span>
                      );
                    })}

                    {customCount > 0 && (
                      <span className="event-details-audience-tag custom">
                        <UserCheck size={16} />
                        Spersonalizowani odbiorcy ({customCount})
                      </span>
                    )}
                  </>
                )}

                {!hasAudience && (
                  <span className="event-details-audience-tag empty">
                    <Users size={16} />
                    Brak odbiorców
                  </span>
                )}
              </div>
            </div>

            <div className="event-details-section">
              <details className="event-details-collapse">
                <summary className="event-details-collapse-toggle">
                  <History size={17} />

                  <span>INFORMACJE SYSTEMOWE</span>

                  <ChevronDown
                    size={17}
                    className="event-details-collapse-icon"
                  />
                </summary>

                <div className="event-details-collapse-content">
                  <div className="event-details-field">
                    <User size={18} />

                    <div>
                      <span>Utworzone przez</span>
                      <strong>{event.createdByName}</strong>
                    </div>
                  </div>

                  <div className="event-details-field">
                    <History size={18} />

                    <div>
                      <span>Data utworzenia</span>

                      <strong>{formatTimestamp(event.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="event-details-field">
                    <Send size={17} />

                    <div>
                      <span>Status publikacji</span>

                      <strong>
                        {isPublished
                          ? 'Opublikowane'
                          : isCancelled
                          ? 'Odwołane'
                          : 'Wersja robocza'}
                      </strong>
                    </div>
                  </div>

                  {event.updatedAt && (
                    <div className="event-details-field">
                      <Pencil size={17} />

                      <div>
                        <span>Ostatnia modyfikacja</span>

                        <strong>{formatTimestamp(event.updatedAt)}</strong>

                        <small>{event.updatedByName || '—'}</small>
                      </div>
                    </div>
                  )}
                </div>
              </details>
            </div>
          </>
        )}
        {tab === 'participants' && (
          <div className="event-details-section">
            <h3>UCZESTNICY ({participants.length})</h3>
            <div className="event-details-members-dialog">
              <div className="event-details-member-search">
                <Search size={17} />

                <input
                  type="search"
                  className="form-input"
                  value={search}
                  placeholder="Szukaj uczestnika..."
                  aria-label="Szukaj uczestnika"
                  onChange={(change) => setSearch(change.target.value)}
                />
              </div>

              <div className="event-details-members-list">
                {filteredParticipants.length === 0 ? (
                  <p className="event-details-no-members">
                    {participants.length === 0
                      ? 'Brak zapisanych uczestników wydarzenia.'
                      : 'Nie znaleziono uczestników.'}
                  </p>
                ) : (
                  filteredParticipants.map((participant) => (
                    <div
                      className="event-details-member"
                      key={participant.memberId}
                    >
                      <div className="event-details-avatar">
                        {participant.firstName.charAt(0)}
                        {participant.lastName.charAt(0)}
                      </div>

                      <div>
                        <strong>
                          {participant.firstName} {participant.lastName}
                        </strong>

                        <span>{accountLabels[participant.accountType]}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="event-details-members-footer">
                Wyświetlono {filteredParticipants.length} z{' '}
                {participants.length} uczestników
              </div>
            </div>
          </div>
        )}
        {tab === 'attendance' && canViewAttendance && (
          <div className="event-details-section event-details-attendance-section">
            <h3>LISTY OBECNOŚCI</h3>

            <div className="event-details-attendance">
              <div className="event-details-attendance-header">
                <div className="event-details-attendance-icon">
                  <ClipboardList size={23} />
                </div>

                <div className="event-details-attendance-heading">
                  <strong>Listy obecności</strong>

                  <span>Listy powiązane z tym wydarzeniem</span>
                </div>

                {!linkedAttendance.loading && !linkedAttendance.error && (
                  <span className="event-details-attendance-count">
                    {linkedAttendance.lists.length}
                  </span>
                )}
              </div>

              {linkedAttendance.loading ? (
                <div className="event-details-attendance-loading" role="status">
                  <Loader2
                    size={21}
                    className="event-details-attendance-spinner"
                  />

                  <span>Pobieranie list obecności...</span>
                </div>
              ) : linkedAttendance.error ? (
                <div className="event-details-attendance-error" role="alert">
                  <AlertCircle size={20} />

                  <strong>Nie udało się pobrać list</strong>

                  <p>{linkedAttendance.error}</p>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={h.saving}
                    onClick={linkedAttendance.refresh}
                  >
                    <RefreshCw size={15} />
                    Spróbuj ponownie
                  </button>
                </div>
              ) : linkedAttendance.lists.length === 0 ? (
                <div className="event-details-attendance-empty">
                  <div className="event-details-attendance-empty-icon">
                    <ClipboardList size={28} />
                  </div>

                  <strong>Brak list obecności</strong>

                  <p>
                    Do tego wydarzenia nie przypisano jeszcze żadnej listy
                    obecności.
                  </p>

                  {canCreateLinkedAttendance && (
                    <span>
                      Możesz utworzyć pierwszą listę na podstawie zapisanych
                      uczestników.
                    </span>
                  )}
                </div>
              ) : (
                <div className="event-details-attendance-lists">
                  {linkedAttendance.lists.map((list) => (
                    <button
                      type="button"
                      className="event-details-attendance-card"
                      key={list.id}
                      disabled={h.saving}
                      aria-label={`Otwórz listę obecności: ${list.name}`}
                      onClick={() => openAttendanceList(list.id)}
                    >
                      <div className="event-details-attendance-card-header">
                        <div className="event-details-attendance-card-icon">
                          <ClipboardCheck size={19} />
                        </div>

                        <div className="event-details-attendance-card-title">
                          <strong>{list.name}</strong>

                          <span>
                            <CalendarDays size={13} />

                            {list.date
                              ? formatAttendanceDate(list.date)
                              : 'Brak daty'}
                          </span>
                        </div>

                        <ChevronRight
                          size={18}
                          className="event-details-attendance-card-arrow"
                        />
                      </div>

                      {canViewAttendanceStatistics && (
                        <>
                          <div className="event-details-attendance-card-statistics">
                            <div className="total">
                              <Users size={14} />

                              <strong>{list.total}</strong>

                              <span>Razem</span>
                            </div>

                            <div className="present">
                              <UserCheck size={14} />

                              <strong>{list.present}</strong>

                              <span>Obecni</span>
                            </div>

                            <div className="absent">
                              <XCircle size={14} />

                              <strong>{list.absent}</strong>

                              <span>Nieobecni</span>
                            </div>

                            <div className="excused">
                              <Clock size={14} />

                              <strong>{list.excused}</strong>

                              <span>Uspraw.</span>
                            </div>
                          </div>

                          <div className="event-details-attendance-card-percentage">
                            <div>
                              <span>Frekwencja</span>

                              <strong>
                                {list.percentage.toLocaleString('pl-PL')}%
                              </strong>
                            </div>

                            <div
                              className="event-details-attendance-card-progress"
                              role="progressbar"
                              aria-label="Frekwencja"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={list.percentage}
                            >
                              <div
                                style={{
                                  width: `${list.percentage}%`,
                                }}
                              />
                            </div>
                          </div>
                        </>
                      )}

                      <div className="event-details-attendance-card-footer">
                        <span>
                          <User size={13} />

                          {list.createdByName || '—'}
                        </span>

                        <span className="event-details-attendance-card-open">
                          Otwórz
                          <ExternalLink size={12} />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="event-details-attendance-actions">
                {canCreateLinkedAttendance && (
                  <button
                    type="button"
                    className="btn btn-primary event-details-attendance-create"
                    disabled={h.saving}
                    onClick={createAttendanceList}
                  >
                    <Plus size={17} />

                    {linkedAttendance.lists.length > 0
                      ? 'Utwórz kolejną listę obecności'
                      : 'Utwórz listę obecności'}
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-secondary event-details-attendance-view-all"
                  disabled={h.saving}
                  onClick={openAllAttendanceLists}
                >
                  <ClipboardList size={16} />
                  Wszystkie listy tego wydarzenia
                </button>
              </div>

              {isDraft && canCreateAttendance && (
                <div className="event-details-attendance-notice">
                  <Info size={16} />

                  <p>
                    Tworzenie list obecności będzie dostępne po opublikowaniu
                    wydarzenia.
                  </p>
                </div>
              )}

              {isCancelled && (
                <div className="event-details-attendance-notice is-cancelled">
                  <Ban size={16} />

                  <p>
                    Wydarzenie zostało odwołane. Nie można tworzyć nowych list
                    obecności. Dotychczasowe listy pozostają zapisane w
                    systemie.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'declarations' &&
          (declarationsEnabled ? (
            <div className="event-details-section">
              {isDraft ? (
                <>
                  <h3>DEKLARACJE UDZIAŁU</h3>

                  <div className="event-details-declarations is-enabled">
                    <div className="event-details-declarations-header">
                      <div className="event-details-declarations-icon">
                        <ClipboardCheck size={22} />
                      </div>

                      <div className="event-details-declarations-content">
                        <strong>Deklaracje udziału</strong>

                        <span>
                          Dostępne dla zaproszonych odbiorców po opublikowaniu
                          wydarzenia.
                        </span>
                      </div>

                      <span className="event-details-declarations-status is-enabled">
                        <CheckCircle2 size={14} />
                        Włączone
                      </span>
                    </div>

                    <div className="event-details-declarations-options">
                      <div className="event-details-declarations-option is-yes">
                        <CheckCircle2 size={17} />
                        <strong>Będę</strong>
                      </div>

                      <div className="event-details-declarations-option is-no">
                        <XCircle size={17} />
                        <strong>Nie będzie mnie</strong>
                      </div>
                    </div>

                    <div className="event-details-declarations-info">
                      <Info size={16} />

                      <p>
                        Odpowiedzi są dobrowolne i nie wpływają na listę
                        obecności, frekwencję ani statystyki członków.
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <EventDeclarations
                  key={event.id}
                  event={event}
                  recipients={h.declarationRecipients}
                />
              )}
            </div>
          ) : (
            <div className="event-details-section">
              <h3>DEKLARACJE UDZIAŁU</h3>

              <div className="event-details-declarations is-disabled">
                <div className="event-details-declarations-header">
                  <div className="event-details-declarations-icon">
                    <ClipboardCheck size={22} />
                  </div>

                  <div className="event-details-declarations-content">
                    <strong>Deklaracje udziału</strong>

                    <span>Dla tego wydarzenia nie są zbierane deklaracje.</span>
                  </div>

                  <span className="event-details-declarations-status is-disabled">
                    <XCircle size={14} />
                    Wyłączone
                  </span>
                </div>
              </div>
            </div>
          ))}
      </div>

      {hasOperations && (
        <div className="event-details-footer-actions">
          {canEdit && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.saving}
              onClick={handleEdit}
            >
              <Pencil size={16} />
              Edytuj
            </button>
          )}

          {canPublish && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={h.saving}
              onClick={openPublishDialog}
            >
              <Send size={16} />
              Opublikuj
            </button>
          )}

          {canCancel && (
            <button
              type="button"
              className="btn btn-danger"
              disabled={h.saving}
              onClick={openCancelDialog}
            >
              <Ban size={16} />
              Odwołaj
            </button>
          )}
        </div>
      )}

      {confirmPublish && (
        <Dialog
          title="Opublikować wydarzenie?"
          tone="success"
          showFooter={false}
          onClose={() => {
            if (!h.saving) {
              setConfirmPublish(false);
            }
          }}
        >
          <div className="event-details-dialog-content">
            <strong>{event.name}</strong>

            <div
              className={[
                'event-details-audience',
                isWholeUnit ? 'is-whole-unit' : 'is-limited',
              ].join(' ')}
            >
              <div className="event-details-audience-icon">
                <AudienceIcon size={22} />
              </div>

              <div className="event-details-audience-content">
                <span>Odbiorcy wydarzenia</span>
                <strong>{audienceLabel}</strong>
              </div>
            </div>

            <p>
              Wydarzenie zostanie opublikowane i udostępnione wybranym
              odbiorcom.
            </p>

            {declarationsEnabled && (
              <div className="event-details-visibility-info">
                <ClipboardCheck size={18} />

                <p>
                  Zaproszeni aktywni odbiorcy będą mogli dobrowolnie
                  zadeklarować udział, zmienić odpowiedź lub ją wycofać do
                  rozpoczęcia wydarzenia.
                </p>
              </div>
            )}

            {canCreateAttendance && (
              <div className="event-details-visibility-info">
                <ClipboardList size={18} />

                <p>
                  Po opublikowaniu wydarzenia będzie można tworzyć powiązane z
                  nim listy obecności.
                </p>
              </div>
            )}

            <div className="event-details-visibility-info">
              <Info size={17} />

              <p>
                Po opublikowaniu nadal będzie można edytować wydarzenie lub je
                odwołać. Nie będzie można przywrócić go do wersji roboczej.
              </p>
            </div>

            {h.formError && (
              <div className="event-details-error" role="alert">
                <AlertCircle size={16} />
                {h.formError}
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary"
              disabled={h.saving || !canPublish}
              onClick={() => void handlePublish()}
            >
              <Send size={16} />

              {h.saving ? 'Publikowanie...' : 'Opublikuj wydarzenie'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.saving}
              onClick={() => setConfirmPublish(false)}
            >
              Anuluj
            </button>
          </div>
        </Dialog>
      )}

      {confirmCancel && (
        <Dialog
          title="Odwołać wydarzenie?"
          tone="danger"
          showFooter={false}
          onClose={() => {
            if (!h.saving) {
              setConfirmCancel(false);
            }
          }}
        >
          <div className="event-details-dialog-content">
            <strong>{event.name}</strong>

            <p>Wydarzenie zostanie oznaczone jako odwołane.</p>

            {declarationsEnabled && (
              <div className="event-details-visibility-info">
                <ClipboardCheck size={18} />

                <p>
                  Możliwość składania, zmieniania i wycofywania deklaracji
                  zostanie zablokowana. Dotychczasowe odpowiedzi pozostaną
                  zapisane w systemie.
                </p>
              </div>
            )}

            {canViewAttendance && (
              <div className="event-details-visibility-info">
                <ClipboardList size={18} />

                <p>
                  Dotychczasowe listy obecności pozostaną zapisane. Tworzenie
                  kolejnych list z tego wydarzenia zostanie zablokowane.
                </p>
              </div>
            )}

            <p>
              Wszystkie dane wydarzenia pozostaną w systemie. Tej operacji nie
              można cofnąć.
            </p>

            <div className="form-group">
              <label className="form-label" htmlFor="event-cancellation-reason">
                Powód odwołania
                <span className="form-required"> *</span>
              </label>

              <textarea
                id="event-cancellation-reason"
                className="form-input event-details-reason"
                value={reason}
                maxLength={EVENT_LIMITS.cancellationReason}
                disabled={h.saving}
                placeholder="Wprowadź powód odwołania..."
                onChange={(change) => {
                  setReason(change.target.value);
                  setLocalError('');
                }}
              />

              <small className="event-details-character-count">
                {reason.length} / {EVENT_LIMITS.cancellationReason}
              </small>
            </div>

            {(localError || h.formError) && (
              <div className="event-details-error" role="alert">
                <AlertCircle size={16} />
                {localError || h.formError}
              </div>
            )}

            <button
              type="button"
              className="btn btn-danger"
              disabled={
                h.saving ||
                !canCancel ||
                reason.trim().length < 2 ||
                reason.trim().length > EVENT_LIMITS.cancellationReason
              }
              onClick={() => void handleCancel()}
            >
              <Ban size={16} />

              {h.saving ? 'Odwoływanie...' : 'Odwołaj wydarzenie'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.saving}
              onClick={() => setConfirmCancel(false)}
            >
              Anuluj
            </button>
          </div>
        </Dialog>
      )}
    </aside>
  );
}

export default EventDetails;

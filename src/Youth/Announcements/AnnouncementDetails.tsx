import {
  X,
  Megaphone,
  CalendarDays,
  Clock,
  Users,
  Pin,
  Pencil,
  Send,
  Archive,
  Trash2,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  AlertCircle,
  ChevronDown,
  ArrowLeft,
} from 'lucide-react';
import type { UseYouthAnnouncementsReturn } from '../../../hooks/useYouthAnnouncements';
import {
  ANNOUNCEMENT_STATUS_LABELS,
  ANNOUNCEMENT_PRIORITY_LABELS,
  ANNOUNCEMENT_GROUP_LABELS,
  getAnnouncementStatus,
  formatAnnouncementDate,
} from '../../../types/announcement';

export function AnnouncementDetails({ h }: { h: UseYouthAnnouncementsReturn }) {
  const entry = h.selectedEntry;

  if (!entry || !h.canView) return null;

  const status = getAnnouncementStatus(entry, h.now);

  const showingConfirmations =
    h.panelMode === 'confirmations' && h.canViewConfirmations;

  const statistics = h.confirmations?.statistics;

  const audience = [
    ...(entry.audience.allMdp ? ['Wszyscy druhowie MDP'] : []),
    ...entry.audience.accountTypes
      .filter((group) => group !== 'mdp' || !entry.audience.allMdp)
      .map((group) => ANNOUNCEMENT_GROUP_LABELS[group]),
    ...(entry.audience.userIds.length
      ? [`Wybrane osoby (${entry.audience.userIds.length})`]
      : []),
    ...(entry.audience.roleIds.length
      ? [`Wybrane role (${entry.audience.roleIds.length})`]
      : []),
  ].join(' · ');

  return (
    <div className="youth-announcements-overlay">
      <section
        className="panel youth-announcements-dialog is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-details-title"
      >
        <header className="youth-announcements-dialog-heading">
          <h2 id="announcement-details-title">
            {showingConfirmations ? (
              <ClipboardCheck size={21} />
            ) : (
              <Megaphone size={21} />
            )}

            {showingConfirmations
              ? 'Potwierdzenia zapoznania się'
              : 'Szczegóły ogłoszenia'}
          </h2>

          <button
            type="button"
            className="youth-announcements-icon-button"
            aria-label="Zamknij szczegóły"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={21} />
          </button>
        </header>

        <div className="youth-announcement-card-content">
          <div
            className="youth-announcement-card-badges"
            style={{ justifyContent: 'flex-start' }}
          >
            {entry.pinned && (
              <span className="youth-announcement-badge is-pinned">
                <Pin size={12} />
                Przypięte
              </span>
            )}

            <span className={'youth-announcement-badge is-' + status}>
              {ANNOUNCEMENT_STATUS_LABELS[status]}
            </span>

            {entry.priority !== 'normal' && (
              <span className={'youth-announcement-badge is-' + entry.priority}>
                {ANNOUNCEMENT_PRIORITY_LABELS[entry.priority]}
              </span>
            )}
          </div>

          <h3 style={{ fontSize: 20 }}>{entry.title}</h3>

          <span className="youth-announcements-muted">
            Autor: {entry.createdByName}
          </span>
        </div>

        {showingConfirmations ? (
          <>
            {h.confirmationsLoading ? (
              <div className="youth-state">
                <Loader2 size={28} className="youth-spin" />
                <p>Wczytywanie potwierdzeń…</p>
              </div>
            ) : statistics ? (
              <>
                <div className="youth-announcements-details-grid">
                  <div className="youth-announcements-detail-item">
                    <small>Odbiorcy</small>
                    <strong>{statistics.recipientCount}</strong>
                  </div>

                  <div className="youth-announcements-detail-item">
                    <small>Potwierdzili</small>
                    <strong style={{ color: '#80c99b' }}>
                      {statistics.confirmedCount}
                    </strong>
                  </div>

                  <div className="youth-announcements-detail-item">
                    <small>Oczekujące potwierdzenia</small>
                    <strong>{statistics.pendingCount}</strong>
                  </div>

                  <div className="youth-announcements-detail-item">
                    <small>Poziom potwierdzeń</small>
                    <strong>
                      {statistics.confirmationPercent.toLocaleString('pl-PL')}%
                    </strong>
                  </div>
                </div>

                <div
                  className="youth-announcements-progress"
                  role="progressbar"
                  aria-label="Poziom potwierdzeń"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={statistics.confirmationPercent}
                >
                  <span
                    style={{
                      width: `${statistics.confirmationPercent}%`,
                    }}
                  />
                </div>

                <div className="youth-announcements-confirmation-list">
                  <h3>Potwierdzenia odbiorców</h3>

                  {h.confirmations?.items.length ? (
                    h.confirmations.items.map((item) => (
                      <div
                        className="youth-announcements-confirmation-row"
                        key={item.id}
                      >
                        <div className="youth-announcement-author">
                          <span className="youth-announcement-avatar">
                            {item.userName
                              .trim()
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part[0] ?? '')
                              .join('')
                              .toUpperCase() || '?'}
                          </span>

                          <div className="youth-announcement-author-info">
                            <strong>{item.userName}</strong>

                            <small>
                              {formatAnnouncementDate(item.confirmedAt)}
                            </small>
                          </div>
                        </div>

                        <CheckCircle2 size={19} color="#80c99b" />
                      </div>
                    ))
                  ) : (
                    <p className="youth-announcements-muted">
                      Nikt jeszcze nie potwierdził zapoznania się z ogłoszeniem.
                    </p>
                  )}
                </div>

                {h.confirmations?.hasMore && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={h.busy}
                    onClick={() => void h.loadMoreConfirmations()}
                  >
                    <ChevronDown size={17} />
                    Załaduj więcej
                  </button>
                )}
              </>
            ) : (
              <p className="youth-announcements-muted">
                Dane potwierdzeń są niedostępne.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="youth-announcements-details-content">
              {entry.description}
            </div>

            <div className="youth-announcements-details-grid">
              <div className="youth-announcements-detail-item">
                <small>Widoczne od</small>
                <strong>{formatAnnouncementDate(entry.visibleFrom)}</strong>
              </div>

              <div className="youth-announcements-detail-item">
                <small>Widoczne do</small>
                <strong>
                  {entry.visibleUntil
                    ? formatAnnouncementDate(entry.visibleUntil)
                    : 'Bezterminowo'}
                </strong>
              </div>

              {entry.deadline && (
                <div className="youth-announcements-detail-item">
                  <small>
                    <Clock size={13} /> Termin wykonania
                  </small>

                  <strong
                    style={{
                      color:
                        entry.deadline.toMillis() <= h.now
                          ? '#ff7770'
                          : '#e4b46c',
                    }}
                  >
                    {formatAnnouncementDate(entry.deadline)}
                  </strong>
                </div>
              )}

              <div className="youth-announcements-detail-item">
                <small>
                  <CalendarDays size={13} /> Utworzono
                </small>

                <strong>{formatAnnouncementDate(entry.createdAt)}</strong>
              </div>

              {entry.updatedAt && (
                <div className="youth-announcements-detail-item">
                  <small>Ostatnia aktualizacja</small>

                  <strong>{formatAnnouncementDate(entry.updatedAt)}</strong>
                </div>
              )}

              {h.manage && (
                <div className="youth-announcements-detail-item">
                  <small>
                    <Users size={13} /> Odbiorcy
                  </small>

                  <strong>{audience || 'Wybrani odbiorcy'}</strong>
                </div>
              )}
            </div>

            {entry.requiresConfirmation && (
              <section className="youth-announcements-form-section">
                <h3>
                  <ClipboardCheck size={18} />
                  Potwierdzenie zapoznania się
                </h3>

                {h.confirmationLoading ? (
                  <p className="youth-announcements-muted">
                    Wczytywanie statusu…
                  </p>
                ) : h.confirmation?.confirmed ? (
                  <div className="youth-announcements-notice">
                    <CheckCircle2 size={20} />

                    <span>
                      Potwierdzono zapoznanie się:{' '}
                      {formatAnnouncementDate(h.confirmation.confirmedAt)}
                    </span>
                  </div>
                ) : h.canConfirm && status === 'published' ? (
                  <>
                    <p className="youth-announcements-muted">
                      Potwierdź, że przeczytałeś treść ogłoszenia.
                    </p>

                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={h.busy || !h.confirmation}
                      onClick={() => void h.confirmSelected()}
                    >
                      <CheckCircle2 size={17} />
                      Potwierdź zapoznanie się
                    </button>
                  </>
                ) : (
                  <p className="youth-announcements-muted">
                    Ogłoszenie wymaga potwierdzenia przez odbiorców.
                  </p>
                )}

                {h.canViewConfirmations && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={h.busy}
                    onClick={() => h.openConfirmations(entry)}
                  >
                    <Users size={17} />
                    Zobacz potwierdzenia
                  </button>
                )}
              </section>
            )}
          </>
        )}

        {h.formError && (
          <div className="youth-announcements-error" role="alert">
            <AlertCircle size={18} />
            <span>{h.formError}</span>
          </div>
        )}

        <footer className="youth-announcements-dialog-actions">
          {showingConfirmations ? (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openDetails(entry)}
            >
              <ArrowLeft size={17} />
              Wróć do ogłoszenia
            </button>
          ) : (
            <>
              {h.canPublish && entry.status === 'draft' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={h.busy}
                  onClick={() => h.openPublish(entry)}
                >
                  <Send size={17} />
                  Opublikuj
                </button>
              )}

              {h.canPublish && h.canEdit && status === 'scheduled' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={h.busy}
                  onClick={() => {
                    if (window.confirm('Opublikować ogłoszenie teraz?'))
                      void h.publishNow();
                  }}
                >
                  <Send size={17} />
                  Opublikuj teraz
                </button>
              )}

              {h.canEdit &&
                ['draft', 'scheduled', 'published'].includes(status) && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={h.busy}
                    onClick={() => h.openEdit(entry)}
                  >
                    <Pencil size={17} />
                    Edytuj
                  </button>
                )}

              {h.canArchive && entry.status !== 'archived' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={h.busy}
                  onClick={() => h.openArchive(entry)}
                >
                  <Archive size={17} />
                  Archiwizuj
                </button>
              )}

              {h.canDelete && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={h.busy}
                  onClick={() => h.openDelete(entry)}
                >
                  <Trash2 size={17} />
                  Usuń
                </button>
              )}
            </>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            Zamknij
          </button>
        </footer>
      </section>
    </div>
  );
}

export default AnnouncementDetails;

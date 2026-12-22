import {
  Megaphone,
  Pin,
  PinOff,
  Clock,
  CalendarDays,
  Users,
  Eye,
  Pencil,
  Trash2,
  Archive,
  Send,
  CheckCircle2,
  ClipboardCheck,
  ArrowRight,
} from 'lucide-react';
import type { UseYouthAnnouncementsReturn } from '../../../hooks/useYouthAnnouncements';
import {
  ANNOUNCEMENT_STATUS_LABELS,
  ANNOUNCEMENT_PRIORITY_LABELS,
  ANNOUNCEMENT_GROUP_LABELS,
  getAnnouncementStatus,
  formatAnnouncementDate,
  type AnnouncementRecord,
} from '../../../types/announcement';

interface AnnouncementCardProps {
  entry: AnnouncementRecord;
  h: UseYouthAnnouncementsReturn;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] ?? '')
      .join('')
      .toLocaleUpperCase('pl-PL') || '?'
  );
}

function getAudienceLabel(entry: AnnouncementRecord): string {
  const { audience } = entry;

  const parts: string[] = [];

  if (audience.allMdp) {
    parts.push('Wszyscy druhowie MDP');
  }

  audience.accountTypes.forEach((group) => {
    if (group === 'mdp' && audience.allMdp) {
      return;
    }

    parts.push(ANNOUNCEMENT_GROUP_LABELS[group] ?? group);
  });

  if (audience.userIds.length) {
    parts.push(`Wybrani użytkownicy (${audience.userIds.length})`);
  }

  if (audience.roleIds.length) {
    parts.push(`Wybrane role (${audience.roleIds.length})`);
  }

  return parts.join(' · ') || 'Wybrani odbiorcy';
}

export function AnnouncementCard({ entry, h }: AnnouncementCardProps) {
  const status = getAnnouncementStatus(entry, h.now);

  const archived = entry.status === 'archived';

  const draft = entry.status === 'draft';

  const deadlinePassed =
    entry.deadline !== null && entry.deadline.toMillis() <= h.now;

  const className = [
    'panel',
    'youth-announcement-card',
    entry.pinned ? 'is-pinned' : '',
    entry.priority === 'urgent' ? 'is-urgent' : '',
    entry.priority === 'important' ? 'is-important' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const disabled = h.busy || !h.dataReady;

  return (
    <article className={className}>
      <div className="youth-announcement-card-header">
        <span className="youth-announcement-card-icon" aria-hidden="true">
          <Megaphone size={24} />
        </span>

        <div className="youth-announcement-card-badges">
          {entry.pinned && (
            <span className="youth-announcement-badge is-pinned">
              <Pin size={12} />
              Przypięte
            </span>
          )}

          {entry.priority !== 'normal' && (
            <span className={'youth-announcement-badge is-' + entry.priority}>
              {ANNOUNCEMENT_PRIORITY_LABELS[entry.priority]}
            </span>
          )}

          <span className={'youth-announcement-badge is-' + status}>
            {ANNOUNCEMENT_STATUS_LABELS[status]}
          </span>
        </div>
      </div>

      <div className="youth-announcement-card-content">
        <h3>{entry.title}</h3>

        <p className="youth-announcement-card-description">
          {entry.description}
        </p>
      </div>

      <div className="youth-announcement-card-meta">
        <div className="youth-announcement-meta-row">
          <CalendarDays size={15} />

          <span>Widoczne od</span>

          <strong>{formatAnnouncementDate(entry.visibleFrom)}</strong>
        </div>

        {entry.visibleUntil && (
          <div className="youth-announcement-meta-row">
            <CalendarDays size={15} />

            <span>Widoczne do</span>

            <strong>{formatAnnouncementDate(entry.visibleUntil)}</strong>
          </div>
        )}

        {entry.deadline && (
          <div
            className={
              'youth-announcement-meta-row ' +
              (deadlinePassed ? 'is-overdue' : 'is-deadline')
            }
          >
            <Clock size={15} />

            <span>{deadlinePassed ? 'Termin minął' : 'Termin wykonania'}</span>

            <strong>{formatAnnouncementDate(entry.deadline)}</strong>
          </div>
        )}

        {h.manage && (
          <div className="youth-announcement-meta-row">
            <Users size={15} />

            <span>Odbiorcy</span>

            <strong>{getAudienceLabel(entry)}</strong>
          </div>
        )}

        {entry.requiresConfirmation && (
          <div className="youth-announcement-meta-row">
            <ClipboardCheck size={15} />

            <span>Wymagane potwierdzenie zapoznania się</span>
          </div>
        )}
      </div>

      <div className="youth-announcement-card-footer">
        <div className="youth-announcement-author">
          <span className="youth-announcement-avatar" aria-hidden="true">
            {getInitials(entry.createdByName)}
          </span>

          <div className="youth-announcement-author-info">
            <strong>{entry.createdByName || 'Użytkownik'}</strong>

            <small>
              {formatAnnouncementDate(entry.publishedAt ?? entry.createdAt)}
            </small>
          </div>
        </div>

        <div className="youth-announcement-card-actions">
          {h.manage && (
            <>
              {h.canPublish && draft && (
                <button
                  type="button"
                  className="youth-announcements-icon-button"
                  title="Opublikuj"
                  aria-label={`Opublikuj: ${entry.title}`}
                  disabled={disabled}
                  onClick={() => h.openPublish(entry)}
                >
                  <Send size={17} />
                </button>
              )}

              {h.canEdit && !archived && (
                <>
                  <button
                    type="button"
                    className="youth-announcements-icon-button"
                    title={entry.pinned ? 'Odepnij' : 'Przypnij'}
                    aria-label={
                      entry.pinned
                        ? `Odepnij: ${entry.title}`
                        : `Przypnij: ${entry.title}`
                    }
                    disabled={disabled}
                    onClick={() => void h.togglePinned(entry)}
                  >
                    {entry.pinned ? <PinOff size={17} /> : <Pin size={17} />}
                  </button>

                  <button
                    type="button"
                    className="youth-announcements-icon-button"
                    title="Edytuj"
                    aria-label={`Edytuj: ${entry.title}`}
                    disabled={disabled}
                    onClick={() => h.openEdit(entry)}
                  >
                    <Pencil size={17} />
                  </button>
                </>
              )}

              {h.canViewConfirmations && entry.requiresConfirmation && (
                <button
                  type="button"
                  className="youth-announcements-icon-button"
                  title="Potwierdzenia"
                  aria-label={`Potwierdzenia: ${entry.title}`}
                  disabled={disabled}
                  onClick={() => h.openConfirmations(entry)}
                >
                  <CheckCircle2 size={17} />
                </button>
              )}

              {h.canArchive && !archived && (
                <button
                  type="button"
                  className="youth-announcements-icon-button"
                  title="Archiwizuj"
                  aria-label={`Archiwizuj: ${entry.title}`}
                  disabled={disabled}
                  onClick={() => h.openArchive(entry)}
                >
                  <Archive size={17} />
                </button>
              )}

              {h.canDelete && (
                <button
                  type="button"
                  className="youth-announcements-icon-button is-danger"
                  title="Usuń"
                  aria-label={`Usuń: ${entry.title}`}
                  disabled={disabled}
                  onClick={() => h.openDelete(entry)}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            disabled={disabled}
            onClick={() => h.openDetails(entry)}
          >
            {h.manage ? <Eye size={16} /> : <ArrowRight size={16} />}

            {h.manage ? 'Szczegóły' : 'Przeczytaj'}
          </button>
        </div>
      </div>
    </article>
  );
}

export default AnnouncementCard;

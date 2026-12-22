import { ForumAvatar } from '../../../components/ForumAvatar';
import {
  MessagesSquare,
  MessageCircle,
  Clock,
  Pin,
  PinOff,
  Lock,
  LockOpen,
  Pencil,
  Trash2,
  Archive,
  Flag,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import type { UseYouthForumReturn } from '../../../hooks/useYouthForum';
import { FORUM_CATEGORY_LABELS, type ForumThread } from '../../../types/forum';

interface ForumThreadCardProps {
  thread: ForumThread;
  h: UseYouthForumReturn;
}

type ForumDate = number | Date | { toMillis(): number } | null | undefined;

export function formatForumDate(value: ForumDate): string {
  if (value === null || value === undefined) {
    return '—';
  }

  const milliseconds =
    typeof value === 'number'
      ? value
      : value instanceof Date
        ? value.getTime()
        : value.toMillis();

  if (!Number.isFinite(milliseconds)) {
    return '—';
  }

  return new Date(milliseconds).toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
}

export function getForumInitials(name: string): string {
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

export { ForumAvatar } from '../../../components/ForumAvatar';

export function ForumThreadCard({ thread, h }: ForumThreadCardProps) {
  const authorName = thread.author.displayName || 'Użytkownik';

  const management = thread.author.accountType === 'osp_management';

  const closed = thread.status === 'closed';
  const archived = thread.status === 'archived';

  const disabled = h.busy || !h.dataReady;

  const statusLabel = archived
    ? 'Archiwalny'
    : closed
      ? 'Zamknięty'
      : 'Otwarty';

  const className = [
    'panel',
    'youth-forum-thread-card',
    thread.pinned ? 'is-pinned' : '',
    archived ? 'is-archived' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={className}>
      <ForumAvatar
        name={authorName}
        accountType={thread.author.accountType}
        management={management}
      />

      <div className="youth-forum-thread-main">
        <div className="youth-forum-badges">
          {thread.pinned && (
            <span className="youth-forum-badge is-pinned">
              <Pin size={12} />
              Przypięty
            </span>
          )}

          <span className="youth-forum-badge">
            <MessagesSquare size={12} />

            {FORUM_CATEGORY_LABELS[thread.category]}
          </span>

          <span className={'youth-forum-badge is-' + thread.status}>
            {closed ? (
              <Lock size={12} />
            ) : archived ? (
              <Archive size={12} />
            ) : (
              <MessageCircle size={12} />
            )}

            {statusLabel}
          </span>
        </div>

        <button
          type="button"
          className="youth-forum-thread-title"
          disabled={disabled}
          onClick={() => h.openThread(thread)}
        >
          {thread.title}
        </button>

        <p className="youth-forum-thread-preview">{thread.content}</p>

        <div className="youth-forum-thread-meta">
          <span>
            <strong>{authorName}</strong>

            {management && (
              <span className="youth-forum-badge is-management">
                <ShieldCheck size={12} />
                Zarządzający
              </span>
            )}
          </span>

          <span>
            <Clock size={13} />
            {formatForumDate(thread.createdAt)}
          </span>

          {thread.author.id === h.userId && (
            <span className="youth-forum-badge">Twój wątek</span>
          )}
        </div>
      </div>

      <div className="youth-forum-thread-side">
        <div className="youth-forum-thread-count" title="Liczba odpowiedzi">
          <MessageCircle size={17} />

          <strong>{thread.replyCount}</strong>

          <span>odpowiedzi</span>
        </div>

        <div className="youth-forum-thread-actions">
          {h.capabilities.canPin && !archived && (
            <button
              type="button"
              className="youth-forum-icon-button"
              title={thread.pinned ? 'Odepnij wątek' : 'Przypnij wątek'}
              aria-label={
                thread.pinned
                  ? `Odepnij: ${thread.title}`
                  : `Przypnij: ${thread.title}`
              }
              disabled={disabled}
              onClick={() => void h.togglePinned(thread)}
            >
              {thread.pinned ? <PinOff size={17} /> : <Pin size={17} />}
            </button>
          )}

          {h.canEditThread(thread) && (
            <button
              type="button"
              className="youth-forum-icon-button"
              title="Edytuj wątek"
              aria-label={`Edytuj: ${thread.title}`}
              disabled={disabled}
              onClick={() => h.openEditThread(thread)}
            >
              <Pencil size={17} />
            </button>
          )}

          {h.capabilities.canClose && !archived && (
            <button
              type="button"
              className="youth-forum-icon-button"
              title={closed ? 'Otwórz dyskusję' : 'Zamknij dyskusję'}
              aria-label={
                closed ? `Otwórz: ${thread.title}` : `Zamknij: ${thread.title}`
              }
              disabled={disabled}
              onClick={() =>
                closed ? h.openReopenThread(thread) : h.openCloseThread(thread)
              }
            >
              {closed ? <LockOpen size={17} /> : <Lock size={17} />}
            </button>
          )}

          {h.capabilities.canArchive && !archived && (
            <button
              type="button"
              className="youth-forum-icon-button"
              title="Archiwizuj wątek"
              aria-label={`Archiwizuj: ${thread.title}`}
              disabled={disabled}
              onClick={() => h.openArchiveThread(thread)}
            >
              <Archive size={17} />
            </button>
          )}

          {h.capabilities.canReport &&
            thread.author.id !== h.userId &&
            !archived && (
              <button
                type="button"
                className="youth-forum-icon-button"
                title="Zgłoś wątek"
                aria-label={`Zgłoś: ${thread.title}`}
                disabled={disabled}
                onClick={() => h.openReport(thread)}
              >
                <Flag size={17} />
              </button>
            )}

          {h.canDeleteThread(thread) && (
            <button
              type="button"
              className="youth-forum-icon-button is-danger"
              title="Usuń wątek"
              aria-label={`Usuń: ${thread.title}`}
              disabled={disabled}
              onClick={() => h.openDeleteThread(thread)}
            >
              <Trash2 size={17} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled}
          onClick={() => h.openThread(thread)}
        >
          Otwórz dyskusję
          <ArrowRight size={16} />
        </button>
      </div>
    </article>
  );
}

export default ForumThreadCard;

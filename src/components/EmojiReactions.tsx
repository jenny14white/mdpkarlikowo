import { useEffect, useRef, useState } from 'react';
import { SmilePlus, X } from 'lucide-react';
import {
  FORUM_REACTION_EMOJIS,
  FORUM_REACTION_LABELS,
  type ForumReactionEmoji,
  type ForumReactionSummary,
  type ForumReactionUser,
} from '../types/forum';
import { listForumReactionUsers } from '../services/forumService';
import './EmojiReactions.css';

export type EmojiReactionsProps = {
  threadId: string;
  replyId?: string | null;
  reactions?: readonly ForumReactionSummary[];
  canReact?: boolean;
  disabled?: boolean;
  onReact: (emoji: ForumReactionEmoji, active: boolean) => Promise<void> | void;
};

export function EmojiReactions({
  threadId,
  replyId = null,
  reactions = [],
  canReact = false,
  disabled = false,
  onReact,
}: EmojiReactionsProps) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pinned, setPinned] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<ForumReactionEmoji | null>(null);
  const [users, setUsers] = useState<ForumReactionUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState<string | null>(null);

  function cancelTimers() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }

  function showUsers(emoji: ForumReactionEmoji) {
    setOpen(false);
    if (view === emoji) return;
    setUsers([]);
    setPage(null);
    setCursor(null);
    setMore(false);
    setLoading(true);
    setView(emoji);
  }

  function scheduleClose() {
    cancelTimers();
    if (!pinned) closeTimer.current = setTimeout(() => setView(null), 250);
  }

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        cancelTimers();
        setPinned(false);
        setOpen(false);
        setView(null);
      }
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      cancelTimers();
      document.removeEventListener('pointerdown', outside);
    };
  }, []);

  useEffect(() => {
    cancelTimers();
    setPinned(false);
    setOpen(false);
    setView(null);
    setError('');
  }, [threadId, replyId]);

  useEffect(() => {
    if (!view) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    listForumReactionUsers({ threadId, replyId }, view, page, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setUsers((previous) =>
          page
            ? [
                ...previous,
                ...result.items.filter(
                  (user) => !previous.some((old) => old.id === user.id)
                ),
              ]
            : result.items
        );
        setCursor(result.nextCursor);
        setMore(result.hasMore);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Nie udało się pobrać reakcji.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [threadId, replyId, view, page]);

  async function react(emoji: ForumReactionEmoji) {
    if (!canReact || disabled || busy) return;
    cancelTimers();
    setPinned(false);
    setBusy(true);
    setError('');
    setOpen(false);
    setView(null);
    try {
      await onReact(
        emoji,
        !reactions.some((item) => item.emoji === emoji && item.reactedByMe)
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Nie udało się zapisać reakcji.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      ref={root}
      className="emoji-reactions"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && (open || view)) {
          event.preventDefault();
          cancelTimers();
          setPinned(false);
          event.stopPropagation();
          setOpen(false);
          setView(null);
          trigger.current?.focus();
        }
      }}
    >
      <div className="emoji-reactions-row">
        {reactions
          .filter((item) => item.count > 0)
          .map((item) => (
            <div
              key={item.emoji}
              onPointerEnter={(event) => {
                if (event.pointerType !== 'mouse' || pinned) return;
                cancelTimers();
                hoverTimer.current = setTimeout(
                  () => showUsers(item.emoji),
                  200
                );
              }}
              onPointerLeave={scheduleClose}
              className={`emoji-reaction-chip${
                item.reactedByMe ? ' is-selected' : ''
              }`}
            >
              <button
                type="button"
                aria-label={FORUM_REACTION_LABELS[item.emoji]}
                aria-pressed={item.reactedByMe}
                disabled={!canReact || disabled || busy}
                onClick={() => void react(item.emoji)}
              >
                {item.emoji}
              </button>
              <button
                type="button"
                aria-label={`Pokaż osoby: ${FORUM_REACTION_LABELS[item.emoji]}`}
                onClick={() => {
                  cancelTimers();
                  if (pinned && view === item.emoji) {
                    setPinned(false);
                    setView(null);
                  } else {
                    showUsers(item.emoji);
                    setPinned(true);
                  }
                }}
              >
                {item.count}
              </button>
            </div>
          ))}
        {canReact && (
          <button
            ref={trigger}
            type="button"
            className="emoji-reaction-add"
            aria-label="Dodaj reakcję"
            aria-expanded={open}
            disabled={disabled || busy}
            onClick={() => {
              cancelTimers();
              setPinned(false);
              setView(null);
              setOpen((previous) => !previous);
            }}
          >
            <SmilePlus size={18} />
          </button>
        )}
      </div>
      {open && canReact && (
        <div
          className="emoji-reaction-popover"
          role="group"
          aria-label="Wybierz reakcję"
        >
          {FORUM_REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              title={FORUM_REACTION_LABELS[emoji]}
              aria-label={FORUM_REACTION_LABELS[emoji]}
              aria-pressed={reactions.some(
                (item) => item.emoji === emoji && item.reactedByMe
              )}
              onClick={() => void react(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      {view && (
        <div
          className="emoji-reaction-users"
          onPointerEnter={cancelTimers}
          onPointerLeave={scheduleClose}
          role="group"
          aria-label="Osoby reagujące"
        >
          <div className="emoji-reaction-users-heading">
            <strong>
              {view} {FORUM_REACTION_LABELS[view]}
            </strong>
            <button
              type="button"
              aria-label="Zamknij"
              onClick={() => {
                cancelTimers();
                setPinned(false);
                setView(null);
              }}
            >
              <X size={16} />
            </button>
          </div>
          {users.map((user) => (
            <div key={user.id}>{user.displayName}</div>
          ))}
          {loading && <span role="status">Wczytywanie…</span>}
          {!loading && !users.length && !error && <span>Brak reakcji.</span>}
          {more && !loading && (
            <button type="button" onClick={() => setPage(cursor)}>
              Załaduj więcej
            </button>
          )}
        </div>
      )}
      {error && (
        <span className="emoji-reaction-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export default EmojiReactions;

import { EmojiReactions } from '../../../components/EmojiReactions';
import { ForumReply } from './ForumReply';
import { useEffect, useRef } from 'react';
import {
  MessagesSquare,
  MessageCircle,
  Send,
  Save,
  X,
  Pencil,
  Trash2,
  Flag,
  Pin,
  PinOff,
  Lock,
  LockOpen,
  Archive,
  ShieldCheck,
  RefreshCw,
  Loader2,
  AlertCircle,
  ChevronDown,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import type { UseYouthForumReturn } from '../../../hooks/useYouthForum';
import { FORUM_CATEGORY_LABELS } from '../../../types/forum';
import { ForumAvatar, formatForumDate } from './ForumThreadCard';

export function ForumThread({ h }: { h: UseYouthForumReturn }) {
  const thread = h.selectedThread;

  const editingReply = h.panelMode === 'editReply';

  const dialogRef = useRef<HTMLElement | null>(null);

  const busyRef = useRef(h.busy);
  const closeRef = useRef(h.closePanel);

  busyRef.current = h.busy;
  closeRef.current = h.closePanel;

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    dialogRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const elements = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]',
        ),
      ).filter((element) => element.getClientRects().length > 0);

      const first = elements[0];
      const last = elements[elements.length - 1];

      if (!first || !last) {
        event.preventDefault();
        return;
      }

      const outside = !dialogRef.current.contains(document.activeElement);

      if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === dialogRef.current ||
          outside)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || outside)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;

      document.removeEventListener('keydown', handleKeyDown);

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  if (!thread || !h.canView) return null;

  const archived = thread.status === 'archived';
  const closed = thread.status === 'closed';

  const management = thread.author.accountType === 'osp_management';

  const disabled = h.busy || !h.repliesReady;

  return (
    <div className="youth-forum-overlay">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="panel youth-forum-dialog is-thread"
        role="dialog"
        aria-modal="true"
        aria-labelledby="forum-thread-title"
      >
        <header className="youth-forum-dialog-heading">
          <h2 id="forum-thread-title">
            <MessagesSquare size={22} />
            Dyskusja MDP
          </h2>

          <button
            type="button"
            className="youth-forum-icon-button"
            aria-label="Zamknij dyskusję"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={21} />
          </button>
        </header>

        <div className="youth-forum-badges">
          {thread.pinned && (
            <span className="youth-forum-badge is-pinned">
              <Pin size={13} />
              Przypięty wątek
            </span>
          )}

          <span className="youth-forum-badge">
            {FORUM_CATEGORY_LABELS[thread.category]}
          </span>

          <span className={'youth-forum-badge is-' + thread.status}>
            {archived ? 'Archiwalny' : closed ? 'Zamknięty' : 'Otwarty'}
          </span>
        </div>

        <h2 className="youth-forum-discussion-title">{thread.title}</h2>

        {h.notice && (
          <div className="youth-forum-notice" role="status">
            <CheckCircle2 size={19} />
            <span>{h.notice}</span>

            <button
              type="button"
              className="youth-forum-icon-button"
              aria-label="Zamknij komunikat"
              onClick={h.clearNotice}
            >
              <X size={16} />
            </button>
          </div>
        )}

        <article className="youth-forum-post is-original">
          <header className="youth-forum-post-header">
            <div className="youth-forum-author">
              <ForumAvatar
                name={thread.author.displayName}
                accountType={thread.author.accountType}
                management={management}
              />

              <div className="youth-forum-author-info">
                <strong>{thread.author.displayName}</strong>

                {management && (
                  <span className="youth-forum-badge is-management">
                    <ShieldCheck size={12} />
                    Zarządzający
                  </span>
                )}

                <small>{formatForumDate(thread.createdAt)}</small>
              </div>
            </div>

            <div className="youth-forum-thread-actions">
              {h.capabilities.canPin && !archived && (
                <button
                  type="button"
                  className="youth-forum-icon-button"
                  title={thread.pinned ? 'Odepnij' : 'Przypnij'}
                  aria-label={
                    thread.pinned ? 'Odepnij wątek' : 'Przypnij wątek'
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
                  aria-label="Edytuj wątek"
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
                  aria-label={closed ? 'Otwórz dyskusję' : 'Zamknij dyskusję'}
                  disabled={disabled}
                  onClick={() =>
                    closed
                      ? h.openReopenThread(thread)
                      : h.openCloseThread(thread)
                  }
                >
                  {closed ? <LockOpen size={17} /> : <Lock size={17} />}
                </button>
              )}

              {h.capabilities.canArchive && !archived && (
                <button
                  type="button"
                  className="youth-forum-icon-button"
                  title="Archiwizuj"
                  aria-label="Archiwizuj wątek"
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
                    aria-label="Zgłoś wątek"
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
                  aria-label="Usuń wątek"
                  disabled={disabled}
                  onClick={() => h.openDeleteThread(thread)}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          </header>

          <p className="youth-forum-post-content">{thread.content}</p>

          <EmojiReactions
            threadId={thread.id}
            reactions={thread.reactions}
            canReact={h.capabilities.canReply && thread.status === 'open'}
            disabled={disabled}
            onReact={(emoji, active) =>
              h.reactToContent(thread.id, null, emoji, active)
            }
          />

          <footer className="youth-forum-post-footer">
            <small>Autor wątku</small>

            {thread.updatedAt && (
              <small>
                Ostatnia zmiana: {formatForumDate(thread.updatedAt)}
              </small>
            )}
          </footer>
        </article>

        <div className="youth-section-heading">
          <h2>
            <MessageCircle size={19} />
            Odpowiedzi ({thread.replyCount})
          </h2>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.repliesLoading || h.busy}
            onClick={h.refresh}
          >
            <RefreshCw
              size={16}
              className={h.repliesLoading ? 'youth-spin' : undefined}
            />
            Odśwież
          </button>
        </div>

        {h.repliesLoading ? (
          <div className="youth-state" role="status">
            <Loader2 size={28} className="youth-spin" />

            <p>Wczytywanie odpowiedzi…</p>
          </div>
        ) : h.repliesError ? (
          <div className="youth-forum-error" role="alert">
            <AlertCircle size={19} />
            <span>{h.repliesError}</span>
          </div>
        ) : h.replies.length ? (
          <div className="youth-forum-replies">
            {h.replies.map((reply) => {
              const replyManagement =
                reply.author.accountType === 'osp_management';

              const own = reply.author.id === h.userId;

              const isEditing =
                editingReply && h.selectedReply?.id === reply.id;

              return (
                <article className="youth-forum-post" key={reply.id}>
                  <header className="youth-forum-post-header">
                    <div className="youth-forum-author">
                      <ForumAvatar
                        name={reply.author.displayName}
                        accountType={reply.author.accountType}
                        management={replyManagement}
                      />

                      <div className="youth-forum-author-info">
                        <strong>{reply.author.displayName}</strong>

                        <div className="youth-forum-badges">
                          {replyManagement && (
                            <span className="youth-forum-badge is-management">
                              <ShieldCheck size={12} />
                              Zarządzający
                            </span>
                          )}

                          {own && <span className="youth-forum-badge">Ty</span>}
                        </div>

                        <small>{formatForumDate(reply.createdAt)}</small>
                      </div>
                    </div>

                    <div className="youth-forum-thread-actions">
                      {h.canEditReply(reply) && (
                        <button
                          type="button"
                          className="youth-forum-icon-button"
                          title="Edytuj odpowiedź"
                          aria-label="Edytuj odpowiedź"
                          disabled={disabled}
                          onClick={() => h.openEditReply(reply)}
                        >
                          <Pencil size={17} />
                        </button>
                      )}

                      {h.capabilities.canReport && !own && !archived && (
                        <button
                          type="button"
                          className="youth-forum-icon-button"
                          title="Zgłoś odpowiedź"
                          aria-label="Zgłoś odpowiedź"
                          disabled={disabled}
                          onClick={() => h.openReport(thread, reply)}
                        >
                          <Flag size={17} />
                        </button>
                      )}

                      {h.canDeleteReply(reply) && (
                        <button
                          type="button"
                          className="youth-forum-icon-button is-danger"
                          title="Usuń odpowiedź"
                          aria-label="Usuń odpowiedź"
                          disabled={disabled}
                          onClick={() => h.openDeleteReply(reply)}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                  </header>

                  {isEditing ? (
                    <form
                      className="youth-forum-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void h.saveEditedReply();
                      }}
                    >
                      <div className="youth-forum-field">
                        <label htmlFor="forum-edit-reply">
                          Edytuj odpowiedź
                        </label>

                        <textarea
                          id="forum-edit-reply"
                          value={h.editReplyContent}
                          rows={5}
                          maxLength={5000}
                          required
                          disabled={h.busy}
                          onChange={(event) =>
                            h.setEditReplyContent(event.target.value)
                          }
                        />

                        <small className="youth-forum-counter">
                          {h.editReplyContent.length}
                          {' / 5000'}
                        </small>
                      </div>

                      <div className="youth-forum-dialog-actions">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={h.busy}
                          onClick={h.backToThread}
                        >
                          Anuluj
                        </button>

                        <button
                          type="submit"
                          className="btn btn-primary"
                          disabled={h.busy || !h.editReplyContent.trim()}
                        >
                          {h.busy ? (
                            <Loader2 size={17} className="youth-spin" />
                          ) : (
                            <Save size={17} />
                          )}
                          Zapisz odpowiedź
                        </button>
                      </div>
                    </form>
                  ) : (
                    <ForumReply h={h} thread={thread} reply={reply} />
                  )}

                  {reply.updatedAt && (
                    <footer className="youth-forum-post-footer">
                      <small>
                        Edytowano: {formatForumDate(reply.updatedAt)}
                      </small>
                    </footer>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="youth-state">
            <MessageCircle size={30} />

            <h2>Brak odpowiedzi</h2>

            <p>
              {h.canReplySelected
                ? 'Dodaj pierwszą odpowiedź w dyskusji.'
                : 'W tym wątku nie ma jeszcze odpowiedzi.'}
            </p>
          </div>
        )}

        {h.hasMoreReplies && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.loadingMoreReplies || h.busy}
            onClick={() => void h.loadMoreReplies()}
          >
            {h.loadingMoreReplies ? (
              <Loader2 size={17} className="youth-spin" />
            ) : (
              <ChevronDown size={17} />
            )}
            Załaduj więcej odpowiedzi
          </button>
        )}

        {h.canReplySelected && !editingReply && (
          <form
            className="youth-forum-reply-editor"
            onSubmit={(event) => {
              event.preventDefault();
              void h.sendReply();
            }}
          >
            <h3>
              <MessageCircle size={19} />
              Dodaj odpowiedź
            </h3>

            <div className="youth-forum-author">
              <ForumAvatar
                name={h.youth.displayName}
                roleLabel={h.youth.roleLabel}
                management={h.youth.canManage}
                small
              />

              <div className="youth-forum-author-info">
                <strong>{h.youth.displayName}</strong>
                <small>{h.youth.roleLabel}</small>
              </div>
            </div>

            <div className="youth-forum-field">
              <textarea
                value={h.replyContent}
                placeholder="Napisz swoją odpowiedź..."
                aria-label="Treść odpowiedzi"
                rows={5}
                maxLength={5000}
                required
                disabled={h.busy || h.replySubmissionLocked}
                onChange={(event) => h.setReplyContent(event.target.value)}
              />
            </div>

            {h.replySubmissionLocked && !h.busy && (
              <div className="youth-forum-warning">
                <AlertCircle size={18} />

                <span>
                  Poprzednie przesłanie nie zostało potwierdzone. Ponów wysłanie
                  tej samej odpowiedzi.
                </span>
              </div>
            )}

            <div className="youth-forum-reply-editor-footer">
              <small className="youth-forum-muted">
                {h.replyContent.length}
                {' / 5000 znaków'}
              </small>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={h.busy || !h.replyContent.trim()}
              >
                {h.busy ? (
                  <Loader2 size={17} className="youth-spin" />
                ) : (
                  <Send size={17} />
                )}

                {h.busy
                  ? 'Wysyłanie…'
                  : h.replySubmissionLocked
                    ? 'Ponów wysłanie'
                    : 'Wyślij odpowiedź'}
              </button>
            </div>
          </form>
        )}

        {(closed || archived) && (
          <div className="youth-forum-warning">
            <Lock size={19} />

            <span>
              {archived
                ? 'Wątek znajduje się w archiwum.'
                : 'Dyskusja została zamknięta.'}{' '}
              Dodawanie nowych odpowiedzi jest niedostępne.
            </span>
          </div>
        )}

        {h.formError && (
          <div className="youth-forum-error" role="alert">
            <AlertCircle size={19} />
            <span>{h.formError}</span>
          </div>
        )}

        <footer className="youth-forum-dialog-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <ArrowLeft size={17} />
            Wróć do forum
          </button>
        </footer>
      </section>
    </div>
  );
}

export default ForumThread;

import { Dropdown } from '../../../components/Dropdown';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  MessagesSquare,
  X,
  Save,
  Send,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Info,
} from 'lucide-react';
import type { UseYouthForumReturn } from '../../../hooks/useYouthForum';
import {
  FORUM_CATEGORY_LABELS,
  FORUM_LIMITS,
  type ForumCategory,
} from '../../../types/forum';
import { ForumAvatar } from './ForumThreadCard';

export function ForumThreadForm({ h }: { h: UseYouthForumReturn }) {
  const editing = h.panelMode === 'editThread';

  const form = h.threadForm;

  const canSave = editing
    ? h.selectedThread !== null && h.canEditThread(h.selectedThread)
    : h.capabilities.canCreate;

  const [localError, setLocalError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLElement | null>(null);

  const titleRef = useRef<HTMLInputElement | null>(null);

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

    titleRef.current?.focus();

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
          'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]'
        )
      ).filter((element) => element.getClientRects().length > 0);

      const first = elements[0];
      const last = elements[elements.length - 1];

      if (!first || !last) {
        event.preventDefault();
        return;
      }

      const outside = !dialogRef.current.contains(document.activeElement);

      if (event.shiftKey && (document.activeElement === first || outside)) {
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (h.busy || !canSave) return;

    setLocalError(null);

    try {
      const title = form.title.trim();
      const content = form.content.trim();

      if (title.length < 3 || title.length > FORUM_LIMITS.title) {
        throw new Error(
          `Tytuł musi zawierać od 3 do ${FORUM_LIMITS.title} znaków.`
        );
      }

      if (!content || content.length > FORUM_LIMITS.content) {
        throw new Error(
          `Treść musi zawierać od 1 do ${FORUM_LIMITS.content} znaków.`
        );
      }

      if (
        !Object.prototype.hasOwnProperty.call(
          FORUM_CATEGORY_LABELS,
          form.category
        )
      ) {
        throw new Error('Wybierz prawidłową kategorię.');
      }

      await h.saveThread();
    } catch (error) {
      setLocalError(
        error instanceof Error ? error.message : 'Nie udało się zapisać wątku.'
      );
    }
  }

  if (!h.canView || !canSave) return null;

  const authorName =
    editing && h.selectedThread
      ? h.selectedThread.author.displayName
      : h.youth.displayName;

  const authorManagement =
    editing && h.selectedThread
      ? h.selectedThread.author.accountType === 'osp_management'
      : h.youth.canManage;

  const error = localError || h.formError;

  return (
    <div className="youth-forum-overlay">
      <section
        ref={dialogRef}
        className="panel youth-forum-dialog is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="forum-form-title"
      >
        <header className="youth-forum-dialog-heading">
          <h2 id="forum-form-title">
            <MessagesSquare size={22} />

            {editing ? 'Edytuj wątek' : 'Rozpocznij nową dyskusję'}
          </h2>

          <button
            type="button"
            className="youth-forum-icon-button"
            aria-label="Zamknij formularz"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={21} />
          </button>
        </header>

        <div className="youth-forum-post">
          <div className="youth-forum-author">
            <ForumAvatar name={authorName} management={authorManagement} />

            <div className="youth-forum-author-info">
              <strong>{authorName}</strong>

              {authorManagement && (
                <span className="youth-forum-badge is-management">
                  <ShieldCheck size={12} />
                  Zarządzający
                </span>
              )}

              <small>{editing ? 'Autor wątku' : 'Publikujesz jako'}</small>
            </div>
          </div>
        </div>

        <form
          className="youth-forum-form"
          onSubmit={(event) => void submit(event)}
        >
          <div className="youth-forum-field">
            <label htmlFor="forum-thread-name">Tytuł wątku *</label>

            <input
              ref={titleRef}
              id="forum-thread-name"
              type="text"
              value={form.title}
              minLength={3}
              maxLength={FORUM_LIMITS.title}
              placeholder="Wprowadź temat dyskusji..."
              required
              disabled={h.busy}
              onChange={(event) => {
                setLocalError(null);

                h.updateThreadForm({
                  title: event.target.value,
                });
              }}
            />

            <small className="youth-forum-counter">
              {form.title.length}
              {' / '}
              {FORUM_LIMITS.title}
            </small>
          </div>

          <div className="youth-forum-field">
            <Dropdown
              label="Kategoria *"
              value={form.category}
              options={Object.entries(FORUM_CATEGORY_LABELS).map(
                ([value, label]) => ({ value, label })
              )}
              disabled={h.busy}
              onChange={(value) =>
                h.updateThreadForm({ category: value as ForumCategory })
              }
            />

            <small>
              Wybierz kategorię najlepiej pasującą do tematu dyskusji.
            </small>
          </div>

          <div className="youth-forum-field">
            <label htmlFor="forum-thread-content">Treść wątku *</label>

            <textarea
              id="forum-thread-content"
              value={form.content}
              placeholder="Napisz, o czym chcesz porozmawiać z druhami..."
              rows={9}
              maxLength={FORUM_LIMITS.content}
              required
              disabled={h.busy}
              onChange={(event) => {
                setLocalError(null);

                h.updateThreadForm({
                  content: event.target.value,
                });
              }}
            />

            <small className="youth-forum-counter">
              {form.content.length}
              {' / '}
              {FORUM_LIMITS.content}
            </small>
          </div>

          <div className="youth-forum-warning">
            <Info size={20} />

            <div>
              <strong>Zasady forum MDP</strong>

              <p style={{ margin: '6px 0 0' }}>
                Szanuj innych druhów, zachowuj kulturę wypowiedzi i nie publikuj
                prywatnych danych innych osób. Nieodpowiednie treści mogą zostać
                zgłoszone moderatorom.
              </p>
            </div>
          </div>

          {!editing && (
            <p className="youth-forum-muted">
              Wątek zostanie opublikowany z Twoim imieniem i nazwiskiem oraz
              datą i godziną utworzenia. Będzie widoczny dla uprawnionych
              użytkowników forum MDP.
            </p>
          )}

          {error && (
            <div className="youth-forum-error" role="alert">
              <AlertCircle size={19} />
              <span>{error}</span>
            </div>
          )}

          <footer className="youth-forum-dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={editing ? h.backToThread : h.closePanel}
            >
              Anuluj
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                h.busy || !canSave || !form.title.trim() || !form.content.trim()
              }
            >
              {h.busy ? (
                <Loader2 size={17} className="youth-spin" />
              ) : editing ? (
                <Save size={17} />
              ) : (
                <Send size={17} />
              )}

              {h.busy
                ? 'Zapisywanie…'
                : editing
                ? 'Zapisz zmiany'
                : 'Opublikuj wątek'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default ForumThreadForm;

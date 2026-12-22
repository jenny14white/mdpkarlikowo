import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  MessagesSquare,
  Check,
  Flag,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Dialog } from '../../../components/Dialog';
import { Dropdown } from '../../../components/Dropdown';
import { useYouth, YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import {
  forumService,
  getForumErrorMessage,
} from '../../../services/forumService';
import {
  FORUM_PERMISSIONS,
  FORUM_REPORT_REASON_LABELS,
  formatForumDate,
  type ForumReport,
  type ForumReportStatus,
} from '../../../types/forum';
import '../Youth.css';
import './ForumModeration.css';

type ReportFilter = ForumReportStatus | 'all';
type Decision = 'keep' | 'delete';

type Preview = {
  title: string;
  author: string;
  content: string;
  date: string;
  deleted: boolean;
};

const FILTERS: { value: ReportFilter; label: string }[] = [
  { value: 'pending', label: 'Oczekujące' },
  { value: 'resolved', label: 'Rozpatrzone' },
  { value: 'dismissed', label: 'Pozostawione' },
  { value: 'all', label: 'Wszystkie' },
];

const STATUS_LABELS: Record<ForumReportStatus, string> = {
  pending: 'Oczekuje',
  resolved: 'Rozpatrzone',
  dismissed: 'Pozostawione',
};

async function loadPreview(
  report: ForumReport,
  signal: AbortSignal
): Promise<Preview> {
  const thread = await forumService.getForumThread(report.threadId, signal);

  if (thread.id !== report.threadId) {
    throw new Error('Nieprawidłowy wątek zgłoszenia.');
  }

  if (!report.replyId) {
    return {
      title: thread.title,
      author: thread.author.displayName,
      content: thread.content,
      date: formatForumDate(thread.createdAt),
      deleted: false,
    };
  }

  let cursor: string | null = null;
  const visited = new Set<string>();

  do {
    const page = await forumService.listForumReplies(thread.id, cursor, signal);
    const reply = page.items.find((item) => item.id === report.replyId);

    if (reply) {
      return {
        title: thread.title,
        author: reply.author.displayName,
        content: reply.content,
        date: formatForumDate(reply.createdAt),
        deleted: reply.deleted,
      };
    }

    cursor = page.hasMore ? page.nextCursor : null;

    if (cursor && visited.has(cursor)) {
      throw new Error('Nieprawidłowa paginacja odpowiedzi.');
    }

    if (cursor) visited.add(cursor);
  } while (cursor);

  throw new Error('Nie znaleziono zgłoszonej wiadomości.');
}

function ModerationContent({
  canResolve,
  canDelete,
}: {
  canResolve: boolean;
  canDelete: boolean;
}) {
  const [filter, setFilter] = useState<ReportFilter>('pending');
  const [version, setVersion] = useState(0);
  const scope = filter + ':' + version;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;

  const [data, setData] = useState<{
    scope: string;
    items: ForumReport[];
    cursor: string | null;
    hasMore: boolean;
  }>({ scope: '', items: [], cursor: null, hasMore: false });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [review, setReview] = useState<ForumReport | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewVersion, setPreviewVersion] = useState(0);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [removed, setRemoved] = useState<string[]>([]);

  const active = useRef(false);
  const mutationLock = useRef(false);
  const moreController = useRef<AbortController | null>(null);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      moreController.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    moreController.current?.abort();
    moreController.current = null;
    setLoading(true);
    setError('');

    forumService
      .listForumReports(filter, null, controller.signal)
      .then((page) => {
        if (controller.signal.aborted || scopeRef.current !== scope) return;
        setData({
          scope,
          items: page.items,
          cursor: page.nextCursor,
          hasMore: page.hasMore,
        });
        setLoading(false);
      })
      .catch((cause) => {
        if (controller.signal.aborted || scopeRef.current !== scope) return;
        setError(getForumErrorMessage(cause));
        setLoading(false);
      });

    return () => {
      controller.abort();
      moreController.current?.abort();
    };
  }, [scope, filter]);

  useEffect(() => {
    if (!review) return;

    const controller = new AbortController();
    setPreview(null);
    setPreviewError('');
    setPreviewLoading(true);

    loadPreview(review, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setPreview(value);
        setPreviewLoading(false);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setPreviewError(getForumErrorMessage(cause));
        setPreviewLoading(false);
      });

    return () => controller.abort();
  }, [review, previewVersion]);

  const items = data.scope === scope ? data.items : [];
  const deleted = Boolean(review && removed.includes(review.id));
  const alreadyDeleted = deleted || preview?.deleted === true;

  function refresh() {
    setVersion((previous) => previous + 1);
  }

  async function loadMore() {
    if (
      loading ||
      busy ||
      moreController.current ||
      data.scope !== scope ||
      !data.hasMore ||
      !data.cursor
    )
      return;

    const controller = new AbortController();
    moreController.current = controller;
    setLoading(true);
    setError('');

    try {
      const page = await forumService.listForumReports(
        filter,
        data.cursor,
        controller.signal
      );
      if (controller.signal.aborted || scopeRef.current !== scope) return;

      setData((previous) => {
        const unique = new Map(previous.items.map((item) => [item.id, item]));
        page.items.forEach((item) => unique.set(item.id, item));
        return {
          scope,
          items: Array.from(unique.values()),
          cursor: page.nextCursor,
          hasMore: page.hasMore,
        };
      });
    } catch (cause) {
      if (!controller.signal.aborted) setError(getForumErrorMessage(cause));
    } finally {
      if (moreController.current === controller) {
        moreController.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  }

  function openReview(report: ForumReport) {
    if (busy) return;
    setPreview(null);
    setPreviewError('');
    setPreviewLoading(true);
    setReview(report);
    setDecision(removed.includes(report.id) ? 'delete' : null);
    setDecisionError('');
    setNote('');
  }

  function closeReview() {
    if (mutationLock.current) return;
    setReview(null);
    setDecision(null);
    setDecisionError('');
  }

  async function confirm() {
    if (
      !review ||
      review.status !== 'pending' ||
      !decision ||
      !canResolve ||
      mutationLock.current
    )
      return;
    if (decision === 'delete' && (!canDelete || (!preview && !deleted))) return;
    if (decision === 'keep' && (alreadyDeleted || (!preview && !note.trim())))
      return;

    const report = review;
    const action = decision;
    let contentRemoved = alreadyDeleted;
    mutationLock.current = true;
    setBusy(true);
    setDecisionError('');

    try {
      if (action === 'delete' && !contentRemoved) {
        if (report.replyId) {
          await forumService.deleteForumReply(report.threadId, report.replyId);
        } else {
          await forumService.deleteForumThread(report.threadId);
        }
        contentRemoved = true;
        if (active.current) {
          setRemoved((previous) => [...previous, report.id]);
        }
      }

      if (!active.current) return;

      const description =
        action === 'delete'
          ? 'Usunięto zgłoszoną treść.'
          : 'Zakończono zgłoszenie bez usuwania treści.';

      const status = action === 'delete' ? 'resolved' : 'dismissed';
      const result = await forumService.resolveForumReport(
        report.id,
        status,
        note.trim() ? description + '\n' + note.trim() : description
      );

      if (result.id !== report.id || result.status !== status) {
        throw new Error('Serwer nie potwierdził zapisania decyzji.');
      }

      if (!active.current) return;

      setNotice(
        action === 'delete'
          ? 'Treść została usunięta, a decyzja zapisana.'
          : 'Zgłoszenie zamknięte bez usuwania treści.'
      );
      setReview(null);
      setDecision(null);
      setRemoved((previous) => previous.filter((id) => id !== report.id));
      refresh();
    } catch (cause) {
      if (active.current) {
        setDecisionError(
          (contentRemoved && action === 'delete'
            ? 'Treść jest już usunięta, ale nie udało się zapisać decyzji. Ponów zapis. '
            : '') + getForumErrorMessage(cause)
        );
      }
    } finally {
      mutationLock.current = false;
      if (active.current) setBusy(false);
    }
  }

  return (
    <section className="forum-moderation" aria-label="Zgłoszenia forum">
      <div className="panel forum-moderation-toolbar">
        <Dropdown
          label="Status zgłoszeń"
          value={filter}
          options={FILTERS}
          disabled={busy}
          onChange={(value) => {
            if (!FILTERS.some((item) => item.value === value)) return;
            setFilter(value as ReportFilter);
            setNotice('');
          }}
        />

        <button
          type="button"
          className="btn btn-secondary"
          disabled={loading || busy}
          onClick={refresh}
        >
          <RefreshCw size={16} className={loading ? 'youth-spin' : undefined} />{' '}
          Odśwież
        </button>
      </div>

      {notice && (
        <p className="forum-moderation-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <div className="forum-moderation-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={refresh}
            disabled={loading || busy}
          >
            Ponów
          </button>
        </div>
      )}

      <div className="youth-section-heading">
        <h2>
          <Flag size={17} /> Zgłoszenia
        </h2>
        <span>Wczytane: {items.length}</span>
      </div>

      {loading && !items.length ? (
        <div className="panel forum-moderation-empty" role="status">
          <Loader2 size={26} className="youth-spin" />
          Wczytywanie zgłoszeń…
        </div>
      ) : !items.length && !error ? (
        <div className="panel forum-moderation-empty">
          <ShieldCheck size={30} />
          <strong>Brak zgłoszeń</strong>
          <span>
            {filter === 'pending'
              ? 'Nie ma zgłoszeń oczekujących na decyzję.'
              : 'Nie ma zgłoszeń w wybranym widoku.'}
          </span>
        </div>
      ) : (
        <div className="forum-moderation-list" aria-busy={loading}>
          {items.map((report) => (
            <article key={report.id} className="panel forum-moderation-report">
              <div className="forum-moderation-report-head">
                <span className="forum-moderation-icon">
                  <Flag size={19} />
                </span>
                <div className="forum-moderation-report-title">
                  <h3>
                    {report.replyId
                      ? 'Zgłoszona wiadomość'
                      : 'Zgłoszona dyskusja'}
                  </h3>
                  <small>
                    Zgłosił: {report.reportedByName} ·{' '}
                    {formatForumDate(report.createdAt)}
                  </small>
                </div>
                <span className={'forum-moderation-status is-' + report.status}>
                  {STATUS_LABELS[report.status]}
                </span>
              </div>

              <div className="forum-moderation-reason">
                <strong>Powód zgłoszenia</strong>
                {report.reasonCategory && (
                  <small>
                    {FORUM_REPORT_REASON_LABELS[report.reasonCategory]}
                  </small>
                )}
                <p>{report.reason}</p>
              </div>

              {report.status !== 'pending' && (
                <div className="forum-moderation-result">
                  <strong>Decyzja moderatora</strong>
                  <p>{report.resolution || 'Brak opisu decyzji.'}</p>
                  <small>{formatForumDate(report.resolvedAt)}</small>
                </div>
              )}

              {report.status === 'pending' && removed.includes(report.id) && (
                <p className="forum-moderation-notice">
                  Treść usunięta. Zapis decyzji oczekuje na ponowienie.
                </p>
              )}

              <div className="forum-moderation-actions">
                <button
                  type="button"
                  className={
                    report.status === 'pending' && canResolve
                      ? 'btn btn-primary'
                      : 'btn btn-secondary'
                  }
                  disabled={busy}
                  onClick={() => openReview(report)}
                >
                  {report.status === 'pending' && canResolve
                    ? 'Rozpatrz zgłoszenie'
                    : 'Zobacz szczegóły'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {data.scope === scope && data.hasMore && (
        <button
          type="button"
          className="btn btn-secondary forum-moderation-more"
          disabled={loading || busy}
          onClick={() => void loadMore()}
        >
          {loading ? 'Wczytywanie…' : 'Pokaż więcej'}
        </button>
      )}

      {review && (
        <Dialog
          title={
            review.status === 'pending'
              ? 'Zgłoszona treść'
              : 'Szczegóły zgłoszenia'
          }
          tone="warning"
          size="lg"
          showIcon={false}
          showFooter={false}
          closeDisabled={busy}
          onClose={closeReview}
        >
          <div className="forum-moderation-review">
            <div className="forum-moderation-reason">
              <strong>Powód zgłoszenia</strong>
              <small>
                {review.reportedByName} · {formatForumDate(review.createdAt)}
              </small>
              <p>{review.reason}</p>
            </div>

            {deleted || preview?.deleted ? (
              <div className="forum-moderation-result">
                Zgłoszona treść została już usunięta.
              </div>
            ) : previewLoading ? (
              <div className="forum-moderation-empty" role="status">
                <Loader2 size={22} className="youth-spin" /> Wczytywanie treści…
              </div>
            ) : previewError ? (
              <div className="forum-moderation-error" role="alert">
                <AlertCircle size={18} />
                <span>Nie udało się wyświetlić treści. {previewError}</span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => setPreviewVersion((previous) => previous + 1)}
                >
                  Ponów
                </button>
              </div>
            ) : (
              preview && (
                <div className="forum-moderation-content">
                  <strong>{preview.title}</strong>
                  <small>
                    Autor: {preview.author} · {preview.date}
                  </small>
                  <p>{preview.content}</p>
                </div>
              )
            )}

            {review.status !== 'pending' ? (
              <div className="forum-moderation-result">
                <strong>Decyzja moderatora</strong>
                <p>{review.resolution || 'Brak opisu decyzji.'}</p>
                <small>{formatForumDate(review.resolvedAt)}</small>
              </div>
            ) : (
              canResolve && (
                <div className="forum-moderation-decision">
                  <h3>Co chcesz z tym zrobić?</h3>

                  <div className="forum-moderation-choices">
                    <button
                      type="button"
                      className={
                        'forum-moderation-choice is-keep' +
                        (decision === 'keep' ? ' is-selected' : '')
                      }
                      aria-pressed={decision === 'keep'}
                      disabled={busy || alreadyDeleted || previewLoading}
                      onClick={() => {
                        setDecision('keep');
                        setDecisionError('');
                      }}
                    >
                      <Check size={21} />
                      <span>
                        <strong>Pozostaw</strong>
                        <small>Zamknij zgłoszenie bez usuwania treści.</small>
                      </span>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        className={
                          'forum-moderation-choice is-delete' +
                          (decision === 'delete' ? ' is-selected' : '')
                        }
                        aria-pressed={decision === 'delete'}
                        disabled={busy || (!preview && !deleted)}
                        onClick={() => {
                          setDecision('delete');
                          setDecisionError('');
                        }}
                      >
                        <Trash2 size={21} />
                        <span>
                          <strong>Usuń</strong>
                          <small>
                            {review.replyId
                              ? 'Usuń zgłoszoną wiadomość.'
                              : 'Usuń całą dyskusję i jej odpowiedzi.'}
                          </small>
                        </span>
                      </button>
                    )}
                  </div>

                  {decision && (
                    <>
                      {decision === 'delete' && !alreadyDeleted && (
                        <p className="forum-moderation-warning" role="status">
                          {review.replyId
                            ? 'Wiadomość przestanie być widoczna dla druhów.'
                            : 'Usunięcie dotyczy całej dyskusji, w tym odpowiedzi.'}
                        </p>
                      )}
                      <label className="forum-moderation-resolution">
                        Uzasadnienie{' '}
                        {decision === 'keep' && !preview
                          ? '(wymagane)'
                          : '(opcjonalne)'}
                        <textarea
                          rows={3}
                          maxLength={1800}
                          value={note}
                          disabled={busy}
                          onChange={(event) => setNote(event.target.value)}
                          placeholder="Dodaj informacje do historii decyzji…"
                        />
                      </label>
                    </>
                  )}

                  {decisionError && (
                    <p className="forum-moderation-error" role="alert">
                      {decisionError}
                    </p>
                  )}

                  <div className="forum-moderation-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={closeReview}
                      disabled={busy}
                    >
                      Anuluj
                    </button>
                    <button
                      type="button"
                      className={
                        decision === 'delete'
                          ? 'btn forum-moderation-danger'
                          : 'btn btn-primary'
                      }
                      disabled={
                        busy ||
                        !decision ||
                        (decision === 'delete' &&
                          (!canDelete || (!preview && !deleted))) ||
                        (decision === 'keep' &&
                          (alreadyDeleted || (!preview && !note.trim())))
                      }
                      onClick={() => void confirm()}
                    >
                      {busy && <Loader2 size={16} className="youth-spin" />}
                      {busy
                        ? 'Zapisywanie…'
                        : decision === 'delete' && !alreadyDeleted
                        ? 'Potwierdź usunięcie'
                        : 'Zapisz decyzję'}
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </Dialog>
      )}
    </section>
  );
}

export function ForumModeration() {
  const h = useYouth();
  const canResolve =
    h.access.moderation && h.has(FORUM_PERMISSIONS.resolveReports);
  const canDelete = canResolve && h.has(FORUM_PERMISSIONS.delete);

  return (
    <div className="youth-page">
      <header className="youth-heading forum-moderation-heading">
        <nav className="forum-moderation-nav" aria-label="Nawigacja strefy MDP">
          <Link
            to={YOUTH_BASE_PATH}
            className="forum-moderation-nav-link is-back"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            <span>Wróć do strefy MDP</span>
          </Link>
          <Link
            to={`${YOUTH_BASE_PATH}/forum`}
            className="forum-moderation-nav-link is-forum"
          >
            <MessagesSquare size={18} aria-hidden="true" />
            <span>Forum MDP</span>
            <ArrowRight
              size={16}
              className="forum-moderation-nav-arrow"
              aria-hidden="true"
            />
          </Link>
        </nav>
        <div className="forum-moderation-heading-content">
          <h1>Panel moderacyjny</h1>
          <p>
            Przeglądaj zgłoszenia i podejmuj decyzje dotyczące treści na forum.
          </p>
        </div>
      </header>
      {!h.ready ? (
        <section className="panel youth-state" role="status">
          <Loader2 size={30} className="youth-spin" /> Sprawdzanie dostępu…
        </section>
      ) : !h.access.moderation || h.error ? (
        <section className="panel youth-state" role="alert">
          <ShieldAlert size={32} />
          <h2>Brak dostępu do panelu moderacyjnego</h2>
          <p>Nie masz wymaganych uprawnień.</p>
        </section>
      ) : (
        <ModerationContent
          key={h.userId + ':' + canResolve + ':' + canDelete}
          canResolve={canResolve}
          canDelete={canDelete}
        />
      )}
    </div>
  );
}

export default ForumModeration;

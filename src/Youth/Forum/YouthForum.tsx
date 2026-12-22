import { EmojiReactions } from '../../../components/EmojiReactions';
import { Dropdown } from '../../../components/Dropdown';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  MessagesSquare,
  Plus,
  Search,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  X,
} from 'lucide-react';
import { YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import { useYouthForum } from '../../../hooks/useYouthForum';
import {
  FORUM_CATEGORY_LABELS,
  type ForumCategory,
  type ForumFilter,
  type ForumSort,
} from '../../../types/forum';
import ForumThreadCard from './ForumThreadCard';
import ForumThread from './ForumThread';
import ForumThreadForm from './ForumThreadForm';
import ForumModeration from './ForumModeration';
import ForumReportModal from './ForumReportModal';
import '../Youth.css';
import './YouthForum.css';

const FILTERS = [
  { value: 'all', label: 'Wszystkie' },
  { value: 'open', label: 'Otwarte' },
  { value: 'closed', label: 'Zamknięte' },
  { value: 'archived', label: 'Archiwum' },
];

export function YouthForum() {
  const [params] = useSearchParams();

  return params.get('panel') === 'moderacja' ? (
    <ForumModeration />
  ) : (
    <ForumDiscussions />
  );
}

function ForumDiscussions() {
  const h = useYouthForum();

  const confirmationMode = [
    'deleteThread',
    'deleteReply',
    'closeThread',
    'reopenThread',
    'archiveThread',
  ].includes(h.panelMode);

  const confirmation = {
    deleteThread: {
      title: 'Usuń wątek',
      description: 'Czy na pewno chcesz usunąć ten wątek?',
      action: h.deleteSelectedThread,
    },
    deleteReply: {
      title: 'Usuń odpowiedź',
      description: 'Czy na pewno chcesz usunąć tę odpowiedź?',
      action: h.deleteSelectedReply,
    },
    closeThread: {
      title: 'Zamknij dyskusję',
      description: 'Dodawanie nowych odpowiedzi zostanie zablokowane.',
      action: h.closeSelectedThread,
    },
    reopenThread: {
      title: 'Otwórz dyskusję',
      description: 'Użytkownicy ponownie będą mogli dodawać odpowiedzi.',
      action: h.reopenSelectedThread,
    },
    archiveThread: {
      title: 'Archiwizuj wątek',
      description: 'Wątek zostanie przeniesiony do archiwum.',
      action: h.archiveSelectedThread,
    },
  };

  const currentConfirmation = confirmationMode
    ? confirmation[h.panelMode as keyof typeof confirmation]
    : null;

  return (
    <div className="youth-page youth-forum-page">
      <header className="youth-heading">
        <div>
          <Link to={YOUTH_BASE_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} />
            Dla druhów MDP
          </Link>

          <h1>Forum MDP</h1>

          <p>
            Rozmawiaj z druhami, zadawaj pytania i dziel się swoimi pomysłami.
          </p>
        </div>

        {h.capabilities.canViewReports && (
          <Link
            to={`${YOUTH_BASE_PATH}/forum?panel=moderacja`}
            className="btn btn-secondary"
          >
            <ShieldCheck size={18} />
            Panel moderacyjny
          </Link>
        )}
      </header>

      {!h.ready ? (
        <section className="panel youth-state" role="status">
          <Loader2 size={32} className="youth-spin" />
          <h2>Wczytywanie forum</h2>
        </section>
      ) : !h.canView ? (
        <section className="panel youth-state">
          <ShieldAlert size={34} />
          <h2>Brak dostępu do forum</h2>
          <p>Nie masz wymaganych uprawnień.</p>
        </section>
      ) : (
        <>
          <section className="panel youth-forum-toolbar">
            <div className="youth-forum-toolbar-top">
              <div className="youth-forum-search">
                <Search size={18} />

                <input
                  type="search"
                  value={h.search}
                  placeholder="Szukaj wątków..."
                  aria-label="Szukaj wątków"
                  onChange={(event) => h.setSearch(event.target.value)}
                />

                {h.search && (
                  <button
                    type="button"
                    className="youth-forum-icon-button"
                    aria-label="Wyczyść wyszukiwanie"
                    onClick={() => h.setSearch('')}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="youth-forum-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  aria-label="Odśwież forum"
                  disabled={h.loading || h.busy}
                  onClick={h.refresh}
                >
                  <RefreshCw
                    size={17}
                    className={h.loading ? 'youth-spin' : undefined}
                  />
                </button>

                {h.capabilities.canCreate && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={h.busy}
                    onClick={h.openCreate}
                  >
                    <Plus size={18} />
                    Nowy wątek
                  </button>
                )}
              </div>
            </div>

            <div className="youth-forum-filters">
              <div
                className="youth-forum-filter-buttons"
                role="group"
                aria-label="Status wątku"
              >
                {FILTERS.filter(
                  (item) =>
                    item.value !== 'archived' || h.capabilities.canModerate
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={
                      'youth-forum-filter' +
                      (h.filter === item.value ? ' active' : '')
                    }
                    aria-pressed={h.filter === item.value}
                    disabled={h.busy}
                    onClick={() => h.setFilter(item.value as ForumFilter)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="youth-forum-selects">
                <Dropdown
                  label="Kategoria wątku"
                  value={h.category}
                  options={[
                    { value: 'all', label: 'Wszystkie kategorie' },
                    ...Object.entries(FORUM_CATEGORY_LABELS).map(
                      ([value, label]) => ({ value, label })
                    ),
                  ]}
                  onChange={(value) =>
                    h.setCategory(value as ForumCategory | 'all')
                  }
                />

                <Dropdown
                  label="Sortowanie wątków"
                  value={h.sort}
                  options={[
                    { value: 'activity', label: 'Ostatnia aktywność' },
                    { value: 'newest', label: 'Najnowsze' },
                    { value: 'oldest', label: 'Najstarsze' },
                  ]}
                  onChange={(value) => h.setSort(value as ForumSort)}
                />
              </div>
            </div>
          </section>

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

          {h.formError && h.panelMode === 'none' && (
            <div className="youth-forum-error" role="alert">
              <AlertCircle size={19} />
              <span>{h.formError}</span>

              <button
                type="button"
                className="youth-forum-icon-button"
                aria-label="Zamknij komunikat"
                onClick={h.clearFormError}
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div className="youth-section-heading">
            <h2>
              <MessagesSquare size={18} />
              Dyskusje druhów
            </h2>

            <span>Wczytane wątki: {h.totalLoaded}</span>
          </div>

          {h.loading ? (
            <section className="panel youth-state" role="status">
              <Loader2 size={32} className="youth-spin" />
              <h2>Wczytywanie dyskusji</h2>
            </section>
          ) : h.error ? (
            <section className="panel youth-state">
              <AlertCircle size={32} />
              <h2>Nie udało się pobrać wątków</h2>
              <p role="alert">{h.error}</p>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={h.refresh}
              >
                <RefreshCw size={17} />
                Spróbuj ponownie
              </button>
            </section>
          ) : h.visibleThreads.length ? (
            <div className="youth-forum-thread-list">
              {h.visibleThreads.map((thread) => (
                <div key={thread.id}>
                  <ForumThreadCard thread={thread} h={h} />
                  <EmojiReactions
                    threadId={thread.id}
                    reactions={thread.reactions}
                    canReact={
                      h.capabilities.canReply && thread.status === 'open'
                    }
                    disabled={h.busy}
                    onReact={(emoji, active) =>
                      h.reactToContent(thread.id, null, emoji, active)
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <section className="panel youth-state">
              <MessagesSquare size={36} />

              <h2>{h.search ? 'Nie znaleziono wątków' : 'Brak dyskusji'}</h2>

              <p>
                {h.search
                  ? 'Spróbuj zmienić wyszukiwaną frazę.'
                  : 'Rozpocznij pierwszą dyskusję w drużynie.'}
              </p>

              {h.capabilities.canCreate && !h.search && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={h.openCreate}
                >
                  <Plus size={18} />
                  Rozpocznij dyskusję
                </button>
              )}
            </section>
          )}

          {h.hasMore && (
            <div className="youth-forum-load-more">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.loadingMore || h.busy}
                onClick={() => void h.loadMore()}
              >
                {h.loadingMore ? (
                  <Loader2 size={17} className="youth-spin" />
                ) : (
                  <ChevronDown size={17} />
                )}

                {h.loadingMore ? 'Wczytywanie…' : 'Załaduj więcej wątków'}
              </button>
            </div>
          )}

          {(h.panelMode === 'create' || h.panelMode === 'editThread') && (
            <ForumThreadForm h={h} />
          )}

          {(h.panelMode === 'thread' || h.panelMode === 'editReply') &&
            h.selectedThread && <ForumThread h={h} />}

          {currentConfirmation && h.selectedThread && (
            <div className="youth-forum-overlay">
              <section
                className="panel youth-forum-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="forum-confirm-title"
              >
                <header className="youth-forum-dialog-heading">
                  <h2 id="forum-confirm-title">{currentConfirmation.title}</h2>

                  <button
                    type="button"
                    className="youth-forum-icon-button"
                    aria-label="Zamknij"
                    disabled={h.busy}
                    onClick={h.backToThread}
                  >
                    <X size={20} />
                  </button>
                </header>

                <strong>{h.selectedThread.title}</strong>

                <p className="youth-forum-muted">
                  {currentConfirmation.description}
                </p>

                {h.formError && (
                  <div className="youth-forum-error" role="alert">
                    <AlertCircle size={18} />
                    <span>{h.formError}</span>
                  </div>
                )}

                <footer className="youth-forum-dialog-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={h.busy}
                    onClick={h.backToThread}
                  >
                    Anuluj
                  </button>

                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={h.busy}
                    onClick={() => void currentConfirmation.action()}
                  >
                    {h.busy && <Loader2 size={17} className="youth-spin" />}

                    {h.busy ? 'Zapisywanie…' : currentConfirmation.title}
                  </button>
                </footer>
              </section>
            </div>
          )}

          {h.panelMode === 'report' &&
            h.selectedThread &&
            h.capabilities.canReport && <ForumReportModal h={h} />}
        </>
      )}
    </div>
  );
}

export default YouthForum;

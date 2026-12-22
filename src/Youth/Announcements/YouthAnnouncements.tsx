import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Megaphone,
  ClipboardList,
  Plus,
  Search,
  RefreshCw,
  ShieldAlert,
  Loader2,
  Settings2,
  Eye,
  X,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChartNoAxesCombined,
} from 'lucide-react';
import { useYouth, YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import { useYouthAnnouncements } from '../../../hooks/useYouthAnnouncements';
import type { AnnouncementFilter } from '../../../types/announcement';
import AnnouncementCard from './AnnouncementCard';
import AnnouncementForm from './AnnouncementForm';
import AnnouncementDetails from './AnnouncementDetails';
import Surveys from '../Surveys/Surveys';
import '../Youth.css';
import './YouthAnnouncements.css';

type AnnouncementsTab = 'announcements' | 'surveys';

const FILTERS: {
  value: AnnouncementFilter;
  label: string;
  management: boolean;
}[] = [
  {
    value: 'all',
    label: 'Wszystkie',
    management: false,
  },
  {
    value: 'active',
    label: 'Aktywne',
    management: false,
  },
  {
    value: 'upcoming',
    label: 'Zaplanowane',
    management: true,
  },
  {
    value: 'draft',
    label: 'Szkice',
    management: true,
  },
  {
    value: 'archived',
    label: 'Archiwum',
    management: true,
  },
];

function AnnouncementsContent() {
  const h = useYouthAnnouncements();

  const confirmationMode =
    h.panelMode === 'publish' ||
    h.panelMode === 'archive' ||
    h.panelMode === 'delete';

  const confirmationTitle =
    h.panelMode === 'publish'
      ? 'Opublikuj ogłoszenie'
      : h.panelMode === 'archive'
        ? 'Zarchiwizuj ogłoszenie'
        : 'Usuń ogłoszenie';

  const confirmationDescription =
    h.panelMode === 'publish'
      ? 'Ogłoszenie będzie dostępne dla wybranych odbiorców zgodnie z ustawionym terminem publikacji.'
      : h.panelMode === 'archive'
        ? 'Ogłoszenie przestanie być widoczne na aktywnej liście odbiorców.'
        : 'Ogłoszenie zostanie usunięte. Tej operacji nie można cofnąć.';

  function confirmAction() {
    switch (h.panelMode) {
      case 'publish':
        return h.publishSelected();

      case 'archive':
        return h.archiveSelected();

      case 'delete':
        return h.deleteSelected();

      default:
        return Promise.resolve(false);
    }
  }

  return (
    <div className="youth-announcements-content">
      <section className="panel youth-announcements-toolbar">
        <div className="youth-announcements-toolbar-top">
          <div className="youth-announcements-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Szukaj ogłoszeń…"
              aria-label="Szukaj ogłoszeń"
              value={h.search}
              onChange={(event) => h.setSearch(event.target.value)}
            />

            {h.search && (
              <button
                type="button"
                className="youth-announcements-icon-button"
                aria-label="Wyczyść wyszukiwanie"
                onClick={() => h.setSearch('')}
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="youth-announcements-actions">
            {h.canManage && (
              <button
                type="button"
                className={h.manage ? 'btn btn-primary' : 'btn btn-secondary'}
                aria-pressed={h.manage}
                disabled={h.busy}
                onClick={() => h.setManage(!h.manage)}
              >
                {h.manage ? <Eye size={17} /> : <Settings2 size={17} />}

                {h.manage ? 'Widok odbiorcy' : 'Zarządzaj'}
              </button>
            )}

            <button
              type="button"
              className="btn btn-secondary"
              aria-label="Odśwież ogłoszenia"
              onClick={h.refresh}
              disabled={h.loading || h.busy}
            >
              <RefreshCw
                size={17}
                className={h.loading ? 'youth-spin' : undefined}
              />
            </button>

            {h.canCreate && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={h.openCreate}
                disabled={h.busy}
              >
                <Plus size={18} />
                Nowe ogłoszenie
              </button>
            )}
          </div>
        </div>

        <div
          className="youth-announcements-filters"
          role="group"
          aria-label="Filtry ogłoszeń"
        >
          {FILTERS.filter((filter) => !filter.management || h.manage).map(
            (filter) => (
              <button
                type="button"
                key={filter.value}
                className={
                  'youth-announcements-filter' +
                  (h.filter === filter.value ? ' active' : '')
                }
                aria-pressed={h.filter === filter.value}
                onClick={() => h.setFilter(filter.value)}
                disabled={h.busy}
              >
                {filter.label}
              </button>
            ),
          )}
        </div>
      </section>

      {h.notice && (
        <div className="youth-announcements-notice" role="status">
          <CheckCircle2 size={19} />

          <span>{h.notice}</span>

          <button
            type="button"
            className="youth-announcements-icon-button"
            aria-label="Zamknij komunikat"
            onClick={h.clearNotice}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {h.formError && h.panelMode === 'none' && (
        <div className="youth-announcements-error" role="alert">
          <AlertCircle size={19} />

          <span>{h.formError}</span>

          <button
            type="button"
            className="youth-announcements-icon-button"
            aria-label="Zamknij komunikat błędu"
            onClick={h.clearFormError}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {h.loading ? (
        <section className="panel youth-state" role="status">
          <Loader2 size={32} className="youth-spin" />

          <h2>Wczytywanie ogłoszeń</h2>
        </section>
      ) : h.error ? (
        <section className="panel youth-state">
          <AlertCircle size={32} />

          <h2>Nie udało się pobrać ogłoszeń</h2>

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
      ) : h.visibleEntries.length ? (
        <div className="youth-announcements-list">
          {h.visibleEntries.map((entry) => (
            <AnnouncementCard key={entry.id} entry={entry} h={h} />
          ))}
        </div>
      ) : (
        <section className="panel youth-state">
          <Megaphone size={34} />

          <h2>{h.search ? 'Nie znaleziono ogłoszeń' : 'Brak ogłoszeń'}</h2>

          <p>
            {h.search
              ? 'Zmień wyszukiwaną frazę lub wyczyść filtry.'
              : 'W wybranym widoku nie ma obecnie ogłoszeń.'}
          </p>

          {h.canCreate && !h.search && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={h.openCreate}
            >
              <Plus size={17} />
              Utwórz ogłoszenie
            </button>
          )}
        </section>
      )}

      {h.hasMore && (
        <div className="youth-announcements-load-more">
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

            {h.loadingMore ? 'Wczytywanie…' : 'Załaduj więcej ogłoszeń'}
          </button>
        </div>
      )}

      {(h.panelMode === 'create' || h.panelMode === 'edit') && (
        <AnnouncementForm h={h} />
      )}

      {(h.panelMode === 'details' || h.panelMode === 'confirmations') &&
        h.selectedEntry && <AnnouncementDetails h={h} />}

      {confirmationMode && h.selectedEntry && (
        <div className="youth-announcements-overlay">
          <section
            className="panel youth-announcements-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="announcement-confirm-title"
          >
            <div className="youth-announcements-dialog-heading">
              <h2 id="announcement-confirm-title">{confirmationTitle}</h2>

              <button
                type="button"
                className="youth-announcements-icon-button"
                aria-label="Zamknij"
                disabled={h.busy}
                onClick={h.closePanel}
              >
                <X size={20} />
              </button>
            </div>

            <strong>{h.selectedEntry.title}</strong>

            <p className="youth-announcements-muted">
              {confirmationDescription}
            </p>

            {h.formError && (
              <div className="youth-announcements-error" role="alert">
                <AlertCircle size={18} />
                <span>{h.formError}</span>
              </div>
            )}

            <div className="youth-announcements-dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.busy}
                onClick={h.closePanel}
              >
                Anuluj
              </button>

              <button
                type="button"
                className="btn btn-primary"
                disabled={h.busy}
                onClick={() => void confirmAction()}
              >
                {h.busy && <Loader2 size={17} className="youth-spin" />}

                {h.busy ? 'Zapisywanie…' : confirmationTitle}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export function YouthAnnouncements() {
  const youth = useYouth();

  const [requestedTab, setRequestedTab] =
    useState<AnnouncementsTab>('announcements');

  const tab: AnnouncementsTab =
    requestedTab === 'surveys' && youth.access.surveys
      ? 'surveys'
      : youth.access.announcements
        ? 'announcements'
        : 'surveys';

  const canView =
    youth.canView && (youth.access.announcements || youth.access.surveys);

  return (
    <div className="youth-page youth-announcements-page">
      <header className="youth-heading">
        <div>
          <Link to={YOUTH_BASE_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} />
            Dla druhów MDP
          </Link>

          <h1>
            {youth.modules.find((m) => m.id === 'announcements')?.title ||
              'Ogłoszenia i ankiety'}
          </h1>
        </div>

        {youth.access.surveyResults && (
          <Link
            to={`${YOUTH_BASE_PATH}/wyniki-ankiet`}
            className="btn btn-secondary"
          >
            <ChartNoAxesCombined size={18} />
            Wyniki ankiet
          </Link>
        )}
      </header>

      {!youth.ready ? (
        <section className="panel youth-state" role="status">
          <Loader2 size={32} className="youth-spin" />

          <h2>Sprawdzanie uprawnień</h2>
        </section>
      ) : !canView ? (
        <section className="panel youth-state">
          <ShieldAlert size={32} />

          <h2>Brak dostępu</h2>

          <p>Nie masz wymaganych uprawnień do ogłoszeń i ankiet.</p>
        </section>
      ) : (
        <>
          {youth.access.announcements && youth.access.surveys && (
            <div
              className="panel youth-announcements-tabs"
              role="group"
              aria-label="Ogłoszenia i ankiety"
            >
              {youth.access.announcements && (
                <button
                  type="button"
                  className={
                    'youth-announcements-tab' +
                    (tab === 'announcements' ? ' active' : '')
                  }
                  aria-pressed={tab === 'announcements'}
                  onClick={() => setRequestedTab('announcements')}
                >
                  <Megaphone size={20} />
                  Ogłoszenia
                </button>
              )}

              {youth.access.surveys && (
                <button
                  type="button"
                  className={
                    'youth-announcements-tab' +
                    (tab === 'surveys' ? ' active' : '')
                  }
                  aria-pressed={tab === 'surveys'}
                  onClick={() => setRequestedTab('surveys')}
                >
                  <ClipboardList size={20} />
                  Ankiety i formularze
                </button>
              )}
            </div>
          )}

          {tab === 'announcements' && youth.access.announcements && (
            <AnnouncementsContent key={youth.userId} />
          )}

          {tab === 'surveys' && youth.access.surveys && (
            <Surveys key={youth.userId} />
          )}
        </>
      )}
    </div>
  );
}

export default YouthAnnouncements;

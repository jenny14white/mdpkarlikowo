import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Plus,
  Search,
  RefreshCw,
  Settings2,
  Eye,
  X,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  ShieldAlert,
  ChartNoAxesCombined,
  Send,
  Lock,
  Archive,
  Trash2,
} from 'lucide-react';
import { useYouthSurveys } from '../../../hooks/useYouthSurveys';
import { YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import type { SurveyFilter } from '../../../services/surveysService';
import SurveyCard from './SurveyCard';
import SurveyBuilder from './SurveyBuilder';
import SurveyResponse from './SurveyResponse';
import SurveyDetails from './SurveyDetails';
import '../Youth.css';
import './Surveys.css';

const FILTERS: {
  value: SurveyFilter;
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
    value: 'closed',
    label: 'Zakończone',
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

export function Surveys() {
  const h = useYouthSurveys();

  const confirmationMode =
    h.panelMode === 'publish' ||
    h.panelMode === 'close' ||
    h.panelMode === 'archive' ||
    h.panelMode === 'delete';

  const confirmation =
    h.panelMode === 'publish'
      ? {
          title: 'Opublikuj ankietę',
          description:
            'Ankieta zostanie udostępniona wybranym odbiorcom zgodnie z terminem rozpoczęcia. Po publikacji struktura pytań i ustawienia prywatności zostaną zablokowane.',
          Icon: Send,
          action: h.publishSelected,
        }
      : h.panelMode === 'close'
      ? {
          title: 'Zamknij ankietę',
          description:
            'Uczestnicy nie będą mogli przesyłać nowych odpowiedzi. Dotychczasowe wyniki pozostaną dostępne.',
          Icon: Lock,
          action: h.closeSelected,
        }
      : h.panelMode === 'archive'
      ? {
          title: 'Zarchiwizuj ankietę',
          description:
            'Ankieta zostanie przeniesiona do archiwum. Zapisane odpowiedzi pozostaną dostępne dla uprawnionych osób.',
          Icon: Archive,
          action: h.archiveSelected,
        }
      : {
          title: 'Usuń ankietę',
          description:
            'Ankieta wraz z jej odpowiedziami zostanie trwale usunięta. Tej operacji nie można cofnąć.',
          Icon: Trash2,
          action: h.deleteSelected,
        };

  if (!h.ready) {
    return (
      <section className="panel youth-state" role="status">
        <Loader2 size={30} className="youth-spin" />

        <h2>Wczytywanie ankiet</h2>
      </section>
    );
  }

  if (!h.canView) {
    return (
      <section className="panel youth-state">
        <ShieldAlert size={32} />

        <h2>Brak dostępu do ankiet</h2>

        <p>Nie masz wymaganych uprawnień.</p>
      </section>
    );
  }

  return (
    <div className="youth-surveys">
      <section className="panel youth-surveys-toolbar">
        <div className="youth-surveys-toolbar-top">
          <div className="youth-surveys-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Szukaj ankiet i formularzy…"
              aria-label="Szukaj ankiet"
              value={h.search}
              onChange={(event) => h.setSearch(event.target.value)}
            />

            {h.search && (
              <button
                type="button"
                className="youth-surveys-icon-button"
                aria-label="Wyczyść wyszukiwanie"
                onClick={() => h.setSearch('')}
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="youth-surveys-actions">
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

            {h.canViewResults && (
              <Link
                className="btn btn-secondary"
                to={`${YOUTH_BASE_PATH}/wyniki-ankiet`}
              >
                <ChartNoAxesCombined size={17} />
                Wyniki
              </Link>
            )}

            <button
              type="button"
              className="btn btn-secondary"
              aria-label="Odśwież ankiety"
              disabled={h.loading || h.busy}
              onClick={h.refresh}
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
                disabled={h.busy}
                onClick={h.openCreate}
              >
                <Plus size={18} />
                Nowa ankieta
              </button>
            )}
          </div>
        </div>

        <div
          className="youth-surveys-filters"
          role="group"
          aria-label="Filtry ankiet"
        >
          {FILTERS.filter((filter) => !filter.management || h.manage).map(
            (filter) => (
              <button
                type="button"
                key={filter.value}
                className={
                  'youth-surveys-filter' +
                  (h.filter === filter.value ? ' active' : '')
                }
                aria-pressed={h.filter === filter.value}
                disabled={h.busy}
                onClick={() => h.setFilter(filter.value)}
              >
                {filter.label}
              </button>
            )
          )}
        </div>
      </section>

      {h.notice && (
        <div className="youth-surveys-notice" role="status">
          <CheckCircle2 size={19} />

          <span>{h.notice}</span>

          <button
            type="button"
            className="youth-surveys-icon-button"
            aria-label="Zamknij komunikat"
            onClick={h.clearNotice}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {h.formError && h.panelMode === 'none' && (
        <div className="youth-surveys-error" role="alert">
          <AlertCircle size={19} />

          <span>{h.formError}</span>

          <button
            type="button"
            className="youth-surveys-icon-button"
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

          <h2>Wczytywanie ankiet</h2>
        </section>
      ) : h.error ? (
        <section className="panel youth-state">
          <AlertCircle size={32} />

          <h2>Nie udało się pobrać ankiet</h2>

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
        <div className="youth-surveys-list">
          {h.visibleEntries.map((survey) => (
            <SurveyCard key={survey.id} survey={survey} h={h} />
          ))}
        </div>
      ) : (
        <section className="panel youth-state">
          <ClipboardList size={34} />

          <h2>
            {h.search ? 'Nie znaleziono ankiet' : 'Brak dostępnych ankiet'}
          </h2>

          <p>
            {h.search
              ? 'Zmień wyszukiwaną frazę lub filtry.'
              : 'W wybranym widoku nie ma obecnie formularzy.'}
          </p>

          {h.canCreate && !h.search && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={h.openCreate}
            >
              <Plus size={17} />
              Utwórz ankietę
            </button>
          )}
        </section>
      )}

      {h.hasMore && (
        <div className="youth-surveys-load-more">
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

            {h.loadingMore ? 'Wczytywanie…' : 'Załaduj więcej ankiet'}
          </button>
        </div>
      )}

      {(h.panelMode === 'create' || h.panelMode === 'edit') && (
        <SurveyBuilder h={h} />
      )}

      {h.panelMode === 'details' && h.selectedSurvey && <SurveyDetails h={h} />}

      {(h.panelMode === 'respond' || h.panelMode === 'editResponse') &&
        h.selectedSurvey && <SurveyResponse h={h} />}

      {h.panelMode === 'success' && h.selectedSurvey && h.receipt && (
        <div className="youth-surveys-overlay">
          <section
            className="panel youth-surveys-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="survey-success-title"
          >
            <div className="youth-surveys-success">
              <span className="youth-surveys-success-icon">
                <CheckCircle2 size={38} />
              </span>

              <h2 id="survey-success-title">Formularz został przesłany</h2>

              <p>
                {h.selectedSurvey.settings.confirmationMessage ||
                  'Dziękujemy za wypełnienie formularza.'}
              </p>

              <div className="youth-surveys-detail-grid">
                <div className="youth-surveys-detail-item">
                  <small>Twoje wypełnienia</small>
                  <strong>{h.receipt.submissionCount}</strong>
                </div>

                <div className="youth-surveys-detail-item">
                  <small>Pozostałe wypełnienia</small>
                  <strong>
                    {h.receipt.remainingSubmissions === null
                      ? 'Bez limitu'
                      : h.receipt.remainingSubmissions}
                  </strong>
                </div>
              </div>
            </div>

            <footer className="youth-surveys-dialog-actions">
              {h.selectedSurvey.settings.submissionMode === 'multiple' &&
                (h.receipt.remainingSubmissions === null ||
                  h.receipt.remainingSubmissions > 0) && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={h.respondAgain}
                  >
                    <Plus size={17} />
                    Wypełnij ponownie
                  </button>
                )}

              <button
                type="button"
                className="btn btn-secondary"
                onClick={h.closePanel}
              >
                Wróć do ankiet
              </button>
            </footer>
          </section>
        </div>
      )}

      {confirmationMode && h.selectedSurvey && (
        <div className="youth-surveys-overlay">
          <section
            className="panel youth-surveys-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="survey-confirm-title"
          >
            <header className="youth-surveys-dialog-heading">
              <h2 id="survey-confirm-title">
                <confirmation.Icon size={21} />
                {confirmation.title}
              </h2>

              <button
                type="button"
                className="youth-surveys-icon-button"
                aria-label="Zamknij"
                disabled={h.busy}
                onClick={h.closePanel}
              >
                <X size={20} />
              </button>
            </header>

            <strong>{h.selectedSurvey.title}</strong>

            <p className="youth-surveys-muted">{confirmation.description}</p>

            {h.formError && (
              <div className="youth-surveys-error" role="alert">
                <AlertCircle size={18} />
                <span>{h.formError}</span>
              </div>
            )}

            <footer className="youth-surveys-dialog-actions">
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
                onClick={() => void confirmation.action()}
              >
                {h.busy ? (
                  <Loader2 size={17} className="youth-spin" />
                ) : (
                  <confirmation.Icon size={17} />
                )}

                {h.busy ? 'Zapisywanie…' : confirmation.title}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

export default Surveys;

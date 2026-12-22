import { Dropdown } from '../../../components/Dropdown';
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  ChartNoAxesCombined,
  ClipboardList,
  Users,
  Download,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  ListChecks,
} from 'lucide-react';
import { YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import {
  useSurveyResults,
  type SurveyResultsTab,
} from '../../../hooks/useSurveyResults';
import {
  getSurveyStatus,
  formatSurveyDate,
  SURVEY_STATUS_LABELS,
  SURVEY_PRIVACY_LABELS,
} from '../../../types/survey';
import SurveyStatistics from './SurveyStatistics';
import SurveyCharts from './SurveyCharts';
import SurveyRespondents from './SurveyRespondents';
import SurveyExport from './SurveyExport';
import '../Youth.css';
import './SurveyResults.css';

export function SurveyResults() {
  const h = useSurveyResults();

  const [searchParams] = useSearchParams();

  const requestedId = searchParams.get('surveyId') ?? '';

  const handledId = useRef('');

  useEffect(() => {
    handledId.current = '';
  }, [h.youth.userId, requestedId]);

  useEffect(() => {
    if (!requestedId || h.listLoading || handledId.current === requestedId) {
      return;
    }

    if (h.surveys.some((survey) => survey.id === requestedId)) {
      handledId.current = requestedId;
      h.selectSurvey(requestedId);
    }
  }, [requestedId, h.listLoading, h.surveys, h.selectSurvey]);

  const survey = h.selectedSurvey;

  const tabs = [
    {
      id: 'statistics' as SurveyResultsTab,
      title: 'Podsumowanie',
      Icon: BarChart3,
      allowed: true,
    },
    {
      id: 'questions' as SurveyResultsTab,
      title: 'Wyniki pytań',
      Icon: ListChecks,
      allowed: true,
    },
    {
      id: 'respondents' as SurveyResultsTab,
      title: 'Respondenci',
      Icon: Users,
      allowed: h.canViewIndividualResponses,
    },
    {
      id: 'export' as SurveyResultsTab,
      title: 'Eksport wyników',
      Icon: Download,
      allowed: h.canExportPdf || h.canExportExcel,
    },
  ].filter((tab) => tab.allowed);

  const activeTab = tabs.some((tab) => tab.id === h.tab) ? h.tab : 'statistics';

  return (
    <div className="youth-page youth-results-page">
      <header className="youth-heading">
        <div>
          <Link to={YOUTH_BASE_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} />
            Dla druhów MDP
          </Link>

          <h1>Wyniki ankiet</h1>

          <p>
            Analiza odpowiedzi, frekwencja, statystyki i raporty MDP Karlikowo.
          </p>
        </div>

        {h.canView && (
          <div className="panel youth-results-access">
            <ShieldCheck size={23} />

            <div>
              <strong>Strefa zarządzających</strong>
              <small>Dostęp ograniczony</small>
            </div>
          </div>
        )}
      </header>

      {!h.ready ? (
        <section className="panel youth-state" role="status">
          <Loader2 size={32} className="youth-spin" />

          <h2>Sprawdzanie uprawnień</h2>
        </section>
      ) : !h.canView ? (
        <section className="panel youth-state">
          <ShieldAlert size={34} />

          <h2>Brak dostępu do wyników ankiet</h2>

          <p>
            Ten moduł jest dostępny wyłącznie dla uprawnionych osób
            zarządzających.
          </p>
        </section>
      ) : (
        <>
          <section className="panel youth-results-selector">
            <div className="youth-results-selector-icon">
              <ClipboardList size={25} />
            </div>

            <div className="youth-results-field">
              <Dropdown
                label="Wybierz ankietę"
                value={h.selectedId}
                placeholder={
                  h.listLoading ? 'Wczytywanie ankiet…' : 'Wybierz formularz'
                }
                options={h.surveys.map((item) => ({
                  value: item.id,
                  label:
                    item.title +
                    ' — ' +
                    SURVEY_STATUS_LABELS[getSurveyStatus(item)],
                }))}
                disabled={h.listLoading || h.exporting || !h.surveys.length}
                onChange={h.selectSurvey}
              />

              <small>Dostępne ankiety: {h.surveys.length}</small>
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.loading || h.listLoading || h.exporting}
              onClick={h.refresh}
            >
              <RefreshCw
                size={17}
                className={
                  h.loading || h.listLoading ? 'youth-spin' : undefined
                }
              />
              Odśwież
            </button>
          </section>

          {h.notice && (
            <div className="youth-results-notice" role="status">
              <CheckCircle2 size={19} />

              <span>{h.notice}</span>

              <button
                type="button"
                className="youth-results-icon-button"
                aria-label="Zamknij komunikat"
                onClick={h.clearNotice}
              >
                <X size={17} />
              </button>
            </div>
          )}

          {h.listError ? (
            <section className="panel youth-state">
              <AlertCircle size={32} />

              <h2>Nie udało się pobrać ankiet</h2>

              <p role="alert">{h.listError}</p>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={h.refresh}
              >
                <RefreshCw size={17} />
                Spróbuj ponownie
              </button>
            </section>
          ) : h.listLoading || h.loading ? (
            <section className="panel youth-state" role="status">
              <Loader2 size={32} className="youth-spin" />

              <h2>Wczytywanie wyników ankiety</h2>

              <p>Trwa pobieranie odpowiedzi i przygotowywanie statystyk.</p>
            </section>
          ) : h.error ? (
            <section className="panel youth-state">
              <AlertCircle size={32} />

              <h2>Nie udało się pobrać wyników</h2>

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
          ) : !h.surveys.length ? (
            <section className="panel youth-state">
              <ClipboardList size={35} />

              <h2>Brak dostępnych ankiet</h2>

              <p>
                Wyniki pojawią się po utworzeniu i opublikowaniu pierwszej
                ankiety.
              </p>

              <Link
                to={`${YOUTH_BASE_PATH}/ogloszenia`}
                className="btn btn-primary"
              >
                Przejdź do ogłoszeń i ankiet
              </Link>
            </section>
          ) : h.dataReady && survey && h.results ? (
            <>
              <section className="panel youth-results-summary">
                <div className="youth-results-summary-heading">
                  <div className="youth-results-summary-icon">
                    <ChartNoAxesCombined size={30} />
                  </div>

                  <div className="youth-results-summary-title">
                    <span className="youth-eyebrow">RAPORT WYNIKÓW</span>

                    <h2>{survey.title}</h2>

                    <div className="youth-results-badges">
                      <span
                        className={
                          'youth-results-badge is-' + getSurveyStatus(survey)
                        }
                      >
                        {SURVEY_STATUS_LABELS[getSurveyStatus(survey)]}
                      </span>

                      <span className="youth-results-badge">
                        {h.anonymous ? (
                          <ShieldCheck size={13} />
                        ) : (
                          <Users size={13} />
                        )}

                        {SURVEY_PRIVACY_LABELS[survey.settings.privacy]}
                      </span>

                      <span className="youth-results-badge">
                        {survey.questions.length} pytań
                      </span>
                    </div>
                  </div>
                </div>

                {survey.description && (
                  <p className="youth-results-description">
                    {survey.description}
                  </p>
                )}

                <div className="youth-results-summary-meta">
                  <div>
                    <small>Autor ankiety</small>
                    <strong>{survey.createdByName}</strong>
                  </div>

                  <div>
                    <small>Rozpoczęcie</small>
                    <strong>{formatSurveyDate(survey.startsAt)}</strong>
                  </div>

                  <div>
                    <small>Zakończenie</small>
                    <strong>
                      {survey.endsAt
                        ? formatSurveyDate(survey.endsAt)
                        : 'Bezterminowo'}
                    </strong>
                  </div>

                  <div>
                    <small>Aktualność wyników</small>
                    <strong>{formatSurveyDate(h.results.generatedAt)}</strong>
                  </div>
                </div>
              </section>

              {h.anonymous && (
                <div className="youth-results-privacy">
                  <ShieldCheck size={22} />

                  <div>
                    <strong>Tryb anonimowy</strong>

                    <p>
                      Panel nie udostępnia listy respondentów ani powiązań
                      odpowiedzi z kontami użytkowników. Odpowiedzi tekstowe
                      mogą jednak zawierać dane wpisane samodzielnie przez
                      uczestników.
                    </p>
                  </div>
                </div>
              )}

              <nav
                className="panel youth-results-tabs"
                aria-label="Sekcje wyników ankiety"
              >
                {tabs.map(({ id, title, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={
                      'youth-results-tab' + (activeTab === id ? ' active' : '')
                    }
                    aria-pressed={activeTab === id}
                    disabled={h.exporting}
                    onClick={() => h.setTab(id)}
                  >
                    <Icon size={18} />
                    {title}
                  </button>
                ))}
              </nav>

              {activeTab === 'statistics' && <SurveyStatistics h={h} />}

              {activeTab === 'questions' && <SurveyCharts h={h} />}

              {activeTab === 'respondents' && h.canViewIndividualResponses && (
                <SurveyRespondents h={h} />
              )}

              {activeTab === 'export' &&
                (h.canExportPdf || h.canExportExcel) && <SurveyExport h={h} />}
            </>
          ) : (
            <section className="panel youth-state">
              <ClipboardList size={32} />

              <h2>Wybierz ankietę</h2>

              <p>Wybierz formularz, którego wyniki chcesz przeanalizować.</p>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default SurveyResults;

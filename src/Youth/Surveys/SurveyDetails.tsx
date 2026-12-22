import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  ShieldCheck,
  Users,
  CalendarDays,
  Repeat,
  ListChecks,
  X,
  Pencil,
  Send,
  Lock,
  Archive,
  Trash2,
  Pin,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ChartNoAxesCombined,
  History,
} from 'lucide-react';
import type { UseYouthSurveysReturn } from '../../../hooks/useYouthSurveys';
import { YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import {
  SURVEY_STATUS_LABELS,
  SURVEY_PRIVACY_LABELS,
  SURVEY_QUESTION_LABELS,
  formatSurveyDate,
  formatSurveyPercent,
  getSurveyStatus,
  type SurveyRecord,
  type SurveyResponse,
  type SurveyResultsData,
} from '../../../types/survey';
import { surveysService } from '../../../services/surveysService';

function formatAnswer(
  survey: SurveyRecord,
  response: SurveyResponse,
  questionId: string
): string {
  const question = survey.questions.find((item) => item.id === questionId);

  const value = response.answers.find(
    (answer) => answer.questionId === questionId
  )?.value;

  if (!question || value === null || value === undefined) {
    return 'Brak odpowiedzi';
  }

  if (Array.isArray(value)) {
    return value
      .map(
        (id) => question.options.find((option) => option.id === id)?.label ?? id
      )
      .join(', ');
  }

  if (question.type === 'single') {
    return (
      question.options.find((option) => option.id === value)?.label ??
      String(value)
    );
  }

  return String(value);
}

function ParticipantResults({ survey }: { survey: SurveyRecord }) {
  const [results, setResults] = useState<SurveyResultsData | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setResults(null);
    setError(null);

    surveysService
      .getSurveyResults(survey, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setResults(data);
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(surveysService.getSurveysErrorMessage(cause));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [survey]);

  return (
    <section className="youth-surveys-section">
      <h3>
        <ChartNoAxesCombined size={19} />
        Wyniki zbiorcze
      </h3>

      {loading ? (
        <p className="youth-surveys-muted">
          <Loader2 size={17} className="youth-spin" /> Wczytywanie wyników…
        </p>
      ) : error ? (
        <div className="youth-surveys-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      ) : results ? (
        <>
          <div className="youth-surveys-detail-grid">
            <div className="youth-surveys-detail-item">
              <small>Przesłane formularze</small>

              <strong>{results.statistics.responseCount}</strong>
            </div>

            <div className="youth-surveys-detail-item">
              <small>Frekwencja</small>

              <strong>
                {formatSurveyPercent(results.statistics.participationPercent)}
              </strong>
            </div>
          </div>

          {results.questions.map((question) => (
            <section
              key={question.questionId}
              className="youth-surveys-response-question"
            >
              <h4 className="youth-surveys-question-title">{question.title}</h4>

              <small className="youth-surveys-muted">
                {SURVEY_QUESTION_LABELS[question.type]}
              </small>

              {question.options.map((option) => (
                <div className="youth-surveys-progress" key={option.optionId}>
                  <div className="youth-surveys-progress-info">
                    <span>{option.label}</span>

                    <strong>
                      {option.count}
                      {' · '}
                      {formatSurveyPercent(option.percent)}
                    </strong>
                  </div>

                  <div className="youth-surveys-progress-track">
                    <span
                      style={{
                        width: `${Math.min(100, Math.max(0, option.percent))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}

              {question.average !== null && (
                <p className="youth-surveys-muted">
                  Średnia ocena: {question.average.toLocaleString('pl-PL')}
                </p>
              )}

              {!question.options.length && (
                <p className="youth-surveys-muted">
                  Liczba odpowiedzi: {question.answeredCount}. Treść
                  indywidualnych odpowiedzi nie jest udostępniana uczestnikom.
                </p>
              )}

              {question.type === 'multiple' && (
                <small className="youth-surveys-muted">
                  Suma procentów może przekraczać 100% ze względu na wielokrotny
                  wybór.
                </small>
              )}
            </section>
          ))}
        </>
      ) : (
        <p className="youth-surveys-muted">Wyniki są obecnie niedostępne.</p>
      )}
    </section>
  );
}

export function SurveyDetails({ h }: { h: UseYouthSurveysReturn }) {
  const survey = h.selectedSurvey;

  const [expandedResponse, setExpandedResponse] = useState<string | null>(null);

  const [showResults, setShowResults] = useState(false);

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

  useEffect(() => {
    setExpandedResponse(null);
    setShowResults(false);
  }, [survey?.id, survey?.version]);

  if (!survey || !h.canView) return null;

  const status = getSurveyStatus(survey, h.now);

  const anonymous = survey.settings.privacy === 'anonymous';

  const multiple = survey.settings.submissionMode === 'multiple';

  const active = status === 'active';

  const submitted = h.participation?.submissionCount ?? 0;

  const remaining = h.participation?.remainingSubmissions;

  const canShowParticipantResults =
    survey.settings.showResultsToParticipants &&
    status === 'closed' &&
    h.canRespond;

  const ownResponses = anonymous
    ? []
    : (h.ownResponses?.items ?? []).filter(
        (response) =>
          response.privacy === 'named' &&
          response.respondentId === h.youth.userId
      );

  return (
    <div className="youth-surveys-overlay">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="panel youth-surveys-dialog is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="survey-details-title"
      >
        <header className="youth-surveys-dialog-heading">
          <h2 id="survey-details-title">
            <ClipboardList size={22} />
            Szczegóły ankiety
          </h2>

          <button
            type="button"
            className="youth-surveys-icon-button"
            aria-label="Zamknij szczegóły"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={21} />
          </button>
        </header>

        <div className="youth-survey-card-content">
          <div
            className="youth-survey-card-badges"
            style={{
              justifyContent: 'flex-start',
            }}
          >
            <span className={'youth-survey-badge is-' + status}>
              {SURVEY_STATUS_LABELS[status]}
            </span>

            <span
              className={
                'youth-survey-badge' + (anonymous ? ' is-anonymous' : '')
              }
            >
              {anonymous ? <ShieldCheck size={13} /> : <Users size={13} />}

              {SURVEY_PRIVACY_LABELS[survey.settings.privacy]}
            </span>

            {survey.settings.pinned && (
              <span className="youth-survey-badge is-pinned">
                <Pin size={13} />
                Przypięta
              </span>
            )}
          </div>

          <h3 style={{ fontSize: 21 }}>{survey.title}</h3>

          <p className="youth-surveys-muted">Autor: {survey.createdByName}</p>
        </div>

        {survey.description && (
          <p className="youth-surveys-description">{survey.description}</p>
        )}

        <div className="youth-surveys-detail-grid">
          <div className="youth-surveys-detail-item">
            <small>
              <ListChecks size={14} /> Liczba pytań
            </small>

            <strong>{survey.questions.length}</strong>
          </div>

          <div className="youth-surveys-detail-item">
            <small>
              <Repeat size={14} /> Liczba wypełnień
            </small>

            <strong>
              {!multiple
                ? 'Jednokrotne'
                : survey.settings.maxSubmissions === null
                ? 'Bez limitu'
                : `Maks. ${survey.settings.maxSubmissions}`}
            </strong>
          </div>

          <div className="youth-surveys-detail-item">
            <small>
              <CalendarDays size={14} /> Rozpoczęcie
            </small>

            <strong>{formatSurveyDate(survey.startsAt)}</strong>
          </div>

          <div className="youth-surveys-detail-item">
            <small>
              <CalendarDays size={14} /> Zakończenie
            </small>

            <strong>
              {survey.endsAt ? formatSurveyDate(survey.endsAt) : 'Bezterminowo'}
            </strong>
          </div>
        </div>

        {anonymous && (
          <div className="youth-surveys-privacy-info">
            <ShieldCheck size={21} />

            <span>
              Formularz anonimowy. Dane identyfikujące uczestników nie będą
              dostępne w panelu wyników. Historia anonimowych odpowiedzi jest
              niedostępna.
            </span>
          </div>
        )}

        {h.canRespond && (status === 'active' || status === 'closed') && (
          <section className="youth-surveys-section">
            <h3>
              <ClipboardList size={19} />
              Twój status uczestnictwa
            </h3>

            {h.participationLoading ? (
              <p className="youth-surveys-muted">
                <Loader2 size={17} className="youth-spin" /> Sprawdzanie
                statusu…
              </p>
            ) : h.participation ? (
              <>
                <div className="youth-surveys-detail-grid">
                  <div className="youth-surveys-detail-item">
                    <small>Przesłane formularze</small>
                    <strong>{submitted}</strong>
                  </div>

                  <div className="youth-surveys-detail-item">
                    <small>Pozostałe wypełnienia</small>

                    <strong>
                      {remaining === null ? 'Bez limitu' : remaining ?? '—'}
                    </strong>
                  </div>
                </div>

                {submitted > 0 && (
                  <div className="youth-surveys-notice">
                    <CheckCircle2 size={20} />

                    <span>
                      {submitted === 1
                        ? 'Formularz został już przez Ciebie wypełniony.'
                        : `Przesłano ${submitted} formularzy.`}
                    </span>
                  </div>
                )}

                {active && h.canSubmitSelected && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={h.busy}
                    onClick={() => h.openRespond(survey)}
                  >
                    <ArrowRight size={18} />

                    {submitted > 0 ? 'Wypełnij ponownie' : 'Wypełnij formularz'}
                  </button>
                )}

                {active && !h.participation.canSubmit && (
                  <p className="youth-surveys-muted">
                    Nie możesz obecnie przesłać kolejnego formularza.
                  </p>
                )}
              </>
            ) : (
              <p className="youth-surveys-muted">
                Nie udało się ustalić statusu uczestnictwa.
              </p>
            )}

            {!active && (
              <div className="youth-surveys-warning">
                <Lock size={18} />

                <span>
                  Ankieta została zakończona. Przesyłanie nowych odpowiedzi jest
                  niedostępne.
                </span>
              </div>
            )}
          </section>
        )}

        {!anonymous && h.canRespond && (
          <section className="youth-surveys-section">
            <h3>
              <History size={19} />
              Twoje odpowiedzi
            </h3>

            {h.ownResponsesLoading ? (
              <p className="youth-surveys-muted">
                <Loader2 size={17} className="youth-spin" /> Wczytywanie
                historii…
              </p>
            ) : ownResponses.length ? (
              <div className="youth-surveys-own-responses">
                {ownResponses.map((response, index) => {
                  if (response.privacy !== 'named') {
                    return null;
                  }

                  const expanded = expandedResponse === response.id;

                  return (
                    <div key={response.id}>
                      <div className="youth-surveys-own-response">
                        <div>
                          <strong>Formularz {index + 1}</strong>

                          <small>
                            Przesłano: {formatSurveyDate(response.submittedAt)}
                          </small>

                          {response.updatedAt && (
                            <small>
                              Edytowano: {formatSurveyDate(response.updatedAt)}
                            </small>
                          )}
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            gap: 7,
                          }}
                        >
                          <button
                            type="button"
                            className="btn btn-secondary"
                            aria-expanded={expanded}
                            disabled={h.busy}
                            onClick={() =>
                              setExpandedResponse(expanded ? null : response.id)
                            }
                          >
                            {expanded ? (
                              <ChevronUp size={16} />
                            ) : (
                              <ChevronDown size={16} />
                            )}

                            {expanded ? 'Zwiń' : 'Zobacz'}
                          </button>

                          {active && survey.settings.allowEditResponse && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              disabled={h.busy}
                              onClick={() =>
                                h.openEditResponse(survey, response)
                              }
                            >
                              <Pencil size={16} />
                              Edytuj
                            </button>
                          )}
                        </div>
                      </div>

                      {expanded && (
                        <div
                          className="youth-surveys-section"
                          style={{ marginTop: 8 }}
                        >
                          {survey.questions.map((question, questionIndex) => (
                            <div
                              key={question.id}
                              className="youth-surveys-detail-item"
                            >
                              <small>
                                {questionIndex + 1}. {question.title}
                              </small>

                              <strong
                                style={{
                                  whiteSpace: 'pre-wrap',
                                }}
                              >
                                {formatAnswer(survey, response, question.id)}
                              </strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {h.ownResponses?.hasMore && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={h.busy}
                    onClick={() => void h.loadMoreOwnResponses()}
                  >
                    <ChevronDown size={17} />
                    Załaduj więcej odpowiedzi
                  </button>
                )}
              </div>
            ) : (
              <p className="youth-surveys-muted">Brak dostępnych odpowiedzi.</p>
            )}
          </section>
        )}

        {canShowParticipantResults && (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              aria-expanded={showResults}
              disabled={h.busy}
              onClick={() => setShowResults(!showResults)}
            >
              <ChartNoAxesCombined size={18} />

              {showResults ? 'Ukryj wyniki' : 'Zobacz wyniki zbiorcze'}
            </button>

            {showResults && (
              <ParticipantResults
                key={`${survey.id}:${survey.version}:${h.youth.userId}`}
                survey={survey}
              />
            )}
          </>
        )}

        {h.formError && (
          <div className="youth-surveys-error" role="alert">
            <AlertCircle size={19} />
            <span>{h.formError}</span>
          </div>
        )}

        <footer className="youth-surveys-dialog-actions">
          {h.canPublish && survey.status === 'draft' && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={h.busy}
              onClick={() => h.openPublish(survey)}
            >
              <Send size={17} />
              Opublikuj
            </button>
          )}

          {h.canEdit && survey.status === 'draft' && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openEdit(survey)}
            >
              <Pencil size={17} />
              Edytuj
            </button>
          )}

          {h.canClose && survey.status === 'published' && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openClose(survey)}
            >
              <Lock size={17} />
              Zakończ ankietę
            </button>
          )}

          {h.canViewResults && survey.status !== 'draft' && (
            <Link
              className="btn btn-secondary"
              to={
                `${YOUTH_BASE_PATH}/wyniki-ankiet` +
                `?surveyId=${encodeURIComponent(survey.id)}`
              }
            >
              <ChartNoAxesCombined size={17} />
              Wyniki ankiety
            </Link>
          )}

          {h.canArchive && survey.status !== 'archived' && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openArchive(survey)}
            >
              <Archive size={17} />
              Archiwizuj
            </button>
          )}

          {h.canDelete && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openDelete(survey)}
            >
              <Trash2 size={17} />
              Usuń
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            Zamknij
          </button>
        </footer>
      </section>
    </div>
  );
}

export default SurveyDetails;

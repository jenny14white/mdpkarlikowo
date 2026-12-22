import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ClipboardList,
  X,
  Plus,
  Save,
  Settings2,
  Eye,
  ListChecks,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Circle,
  Square,
  CalendarDays,
} from 'lucide-react';
import type { UseYouthSurveysReturn } from '../../../hooks/useYouthSurveys';
import {
  SURVEY_LIMITS,
  normalizeSurveyInput,
  type SurveyQuestion as SurveyQuestionType,
} from '../../../types/survey';
import SurveyQuestion from './SurveyQuestion';
import SurveySettings from './SurveySettings';

type BuilderTab = 'questions' | 'settings' | 'preview';

interface SurveyBuilderProps {
  h: UseYouthSurveysReturn;
}

function PreviewQuestion({
  question,
  index,
}: {
  question: SurveyQuestionType;
  index: number;
}) {
  const choice = question.type === 'single' || question.type === 'multiple';

  return (
    <section className="youth-surveys-response-question">
      <h3 className="youth-surveys-question-title">
        {index + 1}. {question.title || 'Pytanie bez tytułu'}
        {question.required && (
          <span className="youth-surveys-required"> *</span>
        )}
      </h3>

      {question.description && (
        <p className="youth-surveys-muted">{question.description}</p>
      )}

      {choice && (
        <div className="youth-surveys-options">
          {question.options.map((option) => (
            <div
              key={option.id}
              className="youth-surveys-response-option"
              style={{ cursor: 'default' }}
            >
              {question.type === 'single' ? (
                <Circle size={17} />
              ) : (
                <Square size={17} />
              )}

              <span>{option.label || 'Opcja odpowiedzi'}</span>
            </div>
          ))}
        </div>
      )}

      {question.type === 'short' && (
        <div className="youth-surveys-field">
          <input
            type="text"
            placeholder="Twoja odpowiedź"
            aria-label="Podgląd krótkiej odpowiedzi"
            disabled
          />
        </div>
      )}

      {question.type === 'long' && (
        <div className="youth-surveys-field">
          <textarea
            rows={4}
            placeholder="Twoja odpowiedź"
            aria-label="Podgląd długiej odpowiedzi"
            disabled
          />
        </div>
      )}

      {question.type === 'date' && (
        <div className="youth-surveys-field">
          <input type="date" aria-label="Podgląd wyboru daty" disabled />
        </div>
      )}

      {question.type === 'scale' && (
        <>
          <div className="youth-surveys-scale">
            {Array.from(
              {
                length: Math.max(
                  0,
                  Math.min(11, question.scaleMax - question.scaleMin + 1)
                ),
              },
              (_, position) => {
                const value = question.scaleMin + position;

                return (
                  <button
                    key={value}
                    type="button"
                    className="youth-surveys-scale-option"
                    disabled
                  >
                    {value}
                  </button>
                );
              }
            )}
          </div>

          <div className="youth-surveys-scale-labels">
            <span>{question.scaleMinLabel}</span>
            <span>{question.scaleMaxLabel}</span>
          </div>
        </>
      )}
    </section>
  );
}

export function SurveyBuilder({ h }: SurveyBuilderProps) {
  const editing = h.panelMode === 'edit';

  const form = h.form;

  const canSave = editing ? h.canEdit : h.canCreate;

  const [tab, setTab] = useState<BuilderTab>('questions');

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

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
        )
      ).filter((element) => element.getClientRects().length > 0);

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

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

  function changeTab(value: BuilderTab) {
    if (h.busy) return;

    setLocalError(null);
    setTab(value);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (h.busy || !canSave) return;

    setLocalError(null);

    try {
      normalizeSurveyInput(form);
      await h.saveSurvey();
    } catch (error) {
      setLocalError(
        error instanceof Error
          ? error.message
          : 'Nie udało się zapisać ankiety.'
      );
    }
  }

  const requiredCount = form.questions.filter(
    (question) => question.required
  ).length;

  const error = localError || h.formError;

  return (
    <div className="youth-surveys-overlay">
      <section
        ref={dialogRef}
        className="panel youth-surveys-dialog is-builder"
        role="dialog"
        aria-modal="true"
        aria-labelledby="survey-builder-title"
      >
        <header className="youth-surveys-dialog-heading">
          <h2 id="survey-builder-title">
            <ClipboardList size={22} />

            {editing ? 'Edytuj ankietę' : 'Kreator nowej ankiety'}
          </h2>

          <button
            type="button"
            className="youth-surveys-icon-button"
            aria-label="Zamknij kreator"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={21} />
          </button>
        </header>

        <div
          className="youth-surveys-builder-tabs"
          role="group"
          aria-label="Sekcje kreatora ankiety"
        >
          <button
            type="button"
            className={
              'youth-surveys-builder-tab' +
              (tab === 'questions' ? ' active' : '')
            }
            aria-pressed={tab === 'questions'}
            disabled={h.busy}
            onClick={() => changeTab('questions')}
          >
            <ListChecks size={18} />
            Pytania ({form.questions.length})
          </button>

          <button
            type="button"
            className={
              'youth-surveys-builder-tab' +
              (tab === 'settings' ? ' active' : '')
            }
            aria-pressed={tab === 'settings'}
            disabled={h.busy}
            onClick={() => changeTab('settings')}
          >
            <Settings2 size={18} />
            Ustawienia
          </button>

          <button
            type="button"
            className={
              'youth-surveys-builder-tab' + (tab === 'preview' ? ' active' : '')
            }
            aria-pressed={tab === 'preview'}
            disabled={h.busy}
            onClick={() => changeTab('preview')}
          >
            <Eye size={18} />
            Podgląd
          </button>
        </div>

        <form
          className="youth-surveys-form"
          onSubmit={(event) => void submit(event)}
          noValidate
        >
          {tab === 'questions' && (
            <>
              <section className="youth-surveys-section">
                <h3>
                  <ClipboardList size={18} />
                  Informacje o formularzu
                </h3>

                <div className="youth-surveys-field">
                  <label htmlFor="survey-builder-name">Tytuł ankiety *</label>

                  <input
                    ref={titleRef}
                    id="survey-builder-name"
                    type="text"
                    value={form.title}
                    maxLength={SURVEY_LIMITS.title}
                    placeholder="Wprowadź tytuł ankiety"
                    required
                    disabled={h.busy}
                    onChange={(event) =>
                      h.updateForm({
                        title: event.target.value,
                      })
                    }
                  />

                  <small className="youth-surveys-counter">
                    {form.title.length}
                    {' / '}
                    {SURVEY_LIMITS.title}
                  </small>
                </div>

                <div className="youth-surveys-field">
                  <label htmlFor="survey-builder-description">
                    Opis formularza
                  </label>

                  <textarea
                    id="survey-builder-description"
                    value={form.description}
                    rows={4}
                    maxLength={SURVEY_LIMITS.description}
                    placeholder="Opisz cel ankiety i instrukcje dla uczestników..."
                    disabled={h.busy}
                    onChange={(event) =>
                      h.updateForm({
                        description: event.target.value,
                      })
                    }
                  />

                  <small className="youth-surveys-counter">
                    {form.description.length}
                    {' / '}
                    {SURVEY_LIMITS.description}
                  </small>
                </div>
              </section>

              <div className="youth-section-heading">
                <h2>Pytania formularza</h2>

                <span>
                  {requiredCount} obowiązkowych
                  {' · '}
                  {form.questions.length}
                  {' / '}
                  {SURVEY_LIMITS.questions}
                </span>
              </div>

              <div className="youth-surveys-questions">
                {form.questions.map((question, index) => (
                  <SurveyQuestion
                    key={question.id}
                    question={question}
                    index={index}
                    h={h}
                  />
                ))}
              </div>

              <button
                type="button"
                className="youth-surveys-add-question"
                disabled={
                  h.busy || form.questions.length >= SURVEY_LIMITS.questions
                }
                onClick={() => h.addQuestion()}
              >
                <Plus size={19} />
                Dodaj kolejne pytanie
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.busy}
                onClick={() => changeTab('settings')}
              >
                <Settings2 size={17} />
                Przejdź do ustawień ankiety
              </button>
            </>
          )}

          {tab === 'settings' && <SurveySettings h={h} />}

          {tab === 'preview' && (
            <>
              <div className="youth-surveys-warning">
                <Eye size={19} />

                <span>
                  To podgląd formularza. Odpowiedzi nie będą zapisywane.
                </span>
              </div>

              <section className="youth-surveys-section">
                <h2
                  style={{
                    margin: 0,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {form.title || 'Ankieta bez tytułu'}
                </h2>

                {form.description && (
                  <p className="youth-surveys-description">
                    {form.description}
                  </p>
                )}

                {form.settings.privacy === 'anonymous' && (
                  <div className="youth-surveys-privacy-info">
                    <ShieldCheck size={19} />

                    <span>
                      Ankieta anonimowa. Dane identyfikujące uczestników nie
                      będą udostępniane w panelu wyników.
                    </span>
                  </div>
                )}

                <p className="youth-surveys-muted">
                  <CalendarDays size={14} />{' '}
                  {form.settings.submissionMode === 'single'
                    ? 'Formularz można wypełnić jeden raz.'
                    : form.settings.maxSubmissions === null
                    ? 'Formularz można wypełniać wielokrotnie.'
                    : `Formularz można wypełnić maksymalnie ${form.settings.maxSubmissions} razy.`}
                </p>

                <small className="youth-surveys-muted">
                  * Pytanie obowiązkowe
                </small>
              </section>

              {form.questions.map((question, index) => (
                <PreviewQuestion
                  key={question.id}
                  question={question}
                  index={index}
                />
              ))}

              <button type="button" className="btn btn-primary" disabled>
                <Save size={17} />
                Prześlij formularz
              </button>
            </>
          )}

          <div className="youth-surveys-warning">
            <AlertCircle size={18} />

            <span>
              Ankieta zostanie zapisana jako szkic. Po publikacji struktura
              pytań, prywatność oraz zasady wypełniania zostaną zablokowane.
            </span>
          </div>

          {error && (
            <div className="youth-surveys-error" role="alert">
              <AlertCircle size={19} />
              <span>{error}</span>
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
              type="submit"
              className="btn btn-primary"
              disabled={h.busy || !canSave || h.audienceLoading}
            >
              {h.busy ? (
                <Loader2 size={17} className="youth-spin" />
              ) : (
                <Save size={17} />
              )}

              {h.busy
                ? 'Zapisywanie…'
                : editing
                ? 'Zapisz zmiany'
                : 'Zapisz szkic'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default SurveyBuilder;

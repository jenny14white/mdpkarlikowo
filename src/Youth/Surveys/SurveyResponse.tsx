import { useEffect, useRef, type FormEvent } from 'react';
import {
  ClipboardList,
  ShieldCheck,
  Users,
  Send,
  Save,
  X,
  AlertCircle,
  Loader2,
  Repeat,
  Clock,
} from 'lucide-react';
import type { UseYouthSurveysReturn } from '../../../hooks/useYouthSurveys';
import {
  SURVEY_LIMITS,
  formatSurveyDate,
  getSurveyStatus,
  isEmptySurveyAnswer,
  type SurveyQuestion,
  type SurveyAnswerValue,
} from '../../../types/survey';

interface ResponseQuestionProps {
  question: SurveyQuestion;
  index: number;
  value: SurveyAnswerValue;
  disabled: boolean;
  onChange: (value: SurveyAnswerValue) => void;
  onToggle: (optionId: string) => void;
}

function ResponseQuestion({
  question,
  index,
  value,
  disabled,
  onChange,
  onToggle,
}: ResponseQuestionProps) {
  const prefix = `survey-response-${question.id}`;

  return (
    <section
      className="youth-surveys-response-question"
      aria-labelledby={`${prefix}-title`}
    >
      <h3 id={`${prefix}-title`} className="youth-surveys-question-title">
        {index + 1}. {question.title}
        {question.required && (
          <span className="youth-surveys-required"> *</span>
        )}
      </h3>

      {question.description && (
        <p className="youth-surveys-muted">{question.description}</p>
      )}

      {question.type === 'single' && (
        <div
          className="youth-surveys-options"
          role="radiogroup"
          aria-labelledby={`${prefix}-title`}
          aria-required={question.required}
        >
          {question.options.map((option) => (
            <label
              key={option.id}
              className={
                'youth-surveys-response-option' +
                (value === option.id ? ' is-selected' : '')
              }
            >
              <input
                type="radio"
                name={prefix}
                checked={value === option.id}
                disabled={disabled}
                required={question.required}
                onChange={() => onChange(option.id)}
              />

              <span>{option.label}</span>
            </label>
          ))}

          {!question.required && value !== null && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={disabled}
              onClick={() => onChange(null)}
            >
              Wyczyść odpowiedź
            </button>
          )}
        </div>
      )}

      {question.type === 'multiple' && (
        <div className="youth-surveys-options">
          <p className="youth-surveys-muted">
            Możesz zaznaczyć kilka odpowiedzi.
          </p>

          {question.options.map((option) => {
            const checked = Array.isArray(value) && value.includes(option.id);

            return (
              <label
                key={option.id}
                className={
                  'youth-surveys-response-option' +
                  (checked ? ' is-selected' : '')
                }
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onToggle(option.id)}
                />

                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      )}

      {question.type === 'short' && (
        <div className="youth-surveys-field">
          <input
            type="text"
            value={typeof value === 'string' ? value : ''}
            aria-labelledby={`${prefix}-title`}
            placeholder="Twoja odpowiedź..."
            maxLength={SURVEY_LIMITS.shortAnswer}
            required={question.required}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
          />

          <small className="youth-surveys-counter">
            {typeof value === 'string' ? value.length : 0}
            {' / '}
            {SURVEY_LIMITS.shortAnswer}
          </small>
        </div>
      )}

      {question.type === 'long' && (
        <div className="youth-surveys-field">
          <textarea
            value={typeof value === 'string' ? value : ''}
            aria-labelledby={`${prefix}-title`}
            placeholder="Wpisz swoją odpowiedź..."
            rows={5}
            maxLength={SURVEY_LIMITS.longAnswer}
            required={question.required}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
          />

          <small className="youth-surveys-counter">
            {typeof value === 'string' ? value.length : 0}
            {' / '}
            {SURVEY_LIMITS.longAnswer}
          </small>
        </div>
      )}

      {question.type === 'date' && (
        <div className="youth-surveys-field">
          <input
            type="date"
            value={typeof value === 'string' ? value : ''}
            aria-labelledby={`${prefix}-title`}
            required={question.required}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value || null)}
          />
        </div>
      )}

      {question.type === 'scale' && (
        <>
          <div
            className="youth-surveys-scale"
            role="group"
            aria-labelledby={`${prefix}-title`}
          >
            {Array.from(
              {
                length: question.scaleMax - question.scaleMin + 1,
              },
              (_, position) => question.scaleMin + position
            ).map((number) => (
              <button
                key={number}
                type="button"
                className={
                  'youth-surveys-scale-option' +
                  (value === number ? ' active' : '')
                }
                aria-pressed={value === number}
                aria-label={`Ocena ${number}`}
                disabled={disabled}
                onClick={() => onChange(number)}
              >
                {number}
              </button>
            ))}
          </div>

          <div className="youth-surveys-scale-labels">
            <span>{question.scaleMinLabel || question.scaleMin}</span>

            <span>{question.scaleMaxLabel || question.scaleMax}</span>
          </div>

          {!question.required && value !== null && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={disabled}
              onClick={() => onChange(null)}
            >
              Wyczyść ocenę
            </button>
          )}
        </>
      )}
    </section>
  );
}

export function SurveyResponse({ h }: { h: UseYouthSurveysReturn }) {
  const survey = h.selectedSurvey;

  const editing = h.panelMode === 'editResponse';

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

  if (!survey || !h.canRespond) return null;

  const anonymous = survey.settings.privacy === 'anonymous';

  const active = getSurveyStatus(survey, h.now) === 'active';

  const disabled = h.busy || !active || h.submissionLocked;

  const answeredCount = survey.questions.filter((question) => {
    const answer = h.answers.find((item) => item.questionId === question.id);

    return !isEmptySurveyAnswer(answer?.value ?? null);
  }).length;

  const requiredQuestions = survey.questions.filter(
    (question) => question.required
  );

  const answeredRequired = requiredQuestions.filter(
    (question) =>
      !isEmptySurveyAnswer(
        h.answers.find((answer) => answer.questionId === question.id)?.value ??
          null
      )
  ).length;

  const progress = survey.questions.length
    ? Math.round((answeredCount / survey.questions.length) * 100)
    : 0;

  const canEdit =
    editing &&
    survey.settings.privacy === 'named' &&
    survey.settings.allowEditResponse &&
    h.editingResponse?.privacy === 'named' &&
    h.editingResponse.respondentId === h.youth.userId;

  const canSubmit =
    active &&
    !h.busy &&
    (editing ? canEdit : h.canSubmitSelected) &&
    answeredRequired === requiredQuestions.length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit) return;

    if (editing) {
      await h.saveEditedResponse();
    } else {
      await h.submitResponse();
    }
  }

  return (
    <div className="youth-surveys-overlay">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="panel youth-surveys-dialog is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="survey-response-title"
      >
        <header className="youth-surveys-dialog-heading">
          <h2 id="survey-response-title">
            <ClipboardList size={22} />

            {editing ? 'Edytuj odpowiedzi' : 'Wypełnij formularz'}
          </h2>

          <button
            type="button"
            className="youth-surveys-icon-button"
            aria-label="Zamknij formularz"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={21} />
          </button>
        </header>

        <section className="youth-surveys-section">
          <h2
            style={{
              margin: 0,
              overflowWrap: 'anywhere',
            }}
          >
            {survey.title}
          </h2>

          {survey.description && (
            <p className="youth-surveys-description">{survey.description}</p>
          )}

          <div className="youth-surveys-privacy-info">
            {anonymous ? <ShieldCheck size={20} /> : <Users size={20} />}

            <span>
              {anonymous
                ? 'Ankieta anonimowa. Twoje dane nie będą udostępniane zarządzającym w wynikach. Nie wpisuj danych pozwalających Cię zidentyfikować.'
                : `Ankieta imienna. Odpowiedzi zostaną przypisane do konta: ${
                    h.youth.displayName || 'Użytkownik'
                  }.`}
            </span>
          </div>

          <div className="youth-surveys-detail-grid">
            <div className="youth-surveys-detail-item">
              <small>
                <Repeat size={14} /> Tryb wypełniania
              </small>

              <strong>
                {survey.settings.submissionMode === 'single'
                  ? 'Jednokrotny'
                  : 'Wielokrotny'}
              </strong>
            </div>

            <div className="youth-surveys-detail-item">
              <small>
                <Clock size={14} /> Termin zakończenia
              </small>

              <strong>
                {survey.endsAt
                  ? formatSurveyDate(survey.endsAt)
                  : 'Bezterminowo'}
              </strong>
            </div>

            {!editing && h.participation && (
              <>
                <div className="youth-surveys-detail-item">
                  <small>Twoje wypełnienia</small>

                  <strong>{h.participation.submissionCount}</strong>
                </div>

                <div className="youth-surveys-detail-item">
                  <small>Pozostałe wypełnienia</small>

                  <strong>
                    {h.participation.remainingSubmissions === null
                      ? 'Bez limitu'
                      : h.participation.remainingSubmissions}
                  </strong>
                </div>
              </>
            )}
          </div>
        </section>

        {!active && (
          <div className="youth-surveys-warning">
            <AlertCircle size={19} />

            <span>
              Ankieta nie jest już aktywna. Przesłanie odpowiedzi jest
              niedostępne.
            </span>
          </div>
        )}

        {h.participationLoading && !editing && (
          <div className="youth-surveys-muted" role="status">
            <Loader2 size={17} className="youth-spin" /> Sprawdzanie limitu
            wypełnień…
          </div>
        )}

        {!editing &&
          !h.participationLoading &&
          h.participation &&
          !h.participation.canSubmit && (
            <div className="youth-surveys-warning">
              <AlertCircle size={19} />

              <span>
                Nie możesz przesłać kolejnego formularza. Sprawdź limit
                wypełnień i dostępność ankiety.
              </span>
            </div>
          )}

        <div className="youth-surveys-progress">
          <div className="youth-surveys-progress-info">
            <span>
              Uzupełniono {answeredCount}
              {' z '}
              {survey.questions.length} pytań
            </span>

            <strong>{progress}%</strong>
          </div>

          <div
            className="youth-surveys-progress-track"
            role="progressbar"
            aria-label="Postęp formularza"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span
              style={{
                width: `${progress}%`,
              }}
            />
          </div>
        </div>

        <form
          className="youth-surveys-form"
          onSubmit={(event) => void submit(event)}
          noValidate
        >
          <p className="youth-surveys-muted">
            <span className="youth-surveys-required">*</span> Pytanie
            obowiązkowe
          </p>

          {survey.questions.map((question, index) => (
            <ResponseQuestion
              key={question.id}
              question={question}
              index={index}
              value={
                h.answers.find((answer) => answer.questionId === question.id)
                  ?.value ?? null
              }
              disabled={disabled}
              onChange={(value) => h.setAnswer(question.id, value)}
              onToggle={(optionId) =>
                h.toggleMultipleAnswer(question.id, optionId)
              }
            />
          ))}

          {h.submissionLocked && !h.busy && (
            <div className="youth-surveys-warning">
              <AlertCircle size={19} />

              <span>
                Poprzednie przesłanie nie zostało potwierdzone. Ponów przesłanie
                tego samego formularza.
              </span>
            </div>
          )}

          {h.formError && (
            <div className="youth-surveys-error" role="alert">
              <AlertCircle size={19} />
              <span>{h.formError}</span>
            </div>
          )}

          {answeredRequired < requiredQuestions.length && (
            <p className="youth-surveys-muted">
              Pozostało pytań obowiązkowych:{' '}
              {requiredQuestions.length - answeredRequired}
            </p>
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
              disabled={!canSubmit}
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
                ? 'Zapisz odpowiedzi'
                : h.submissionLocked
                ? 'Ponów przesłanie'
                : 'Prześlij formularz'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default SurveyResponse;

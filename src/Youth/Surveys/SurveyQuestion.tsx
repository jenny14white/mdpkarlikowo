import { Dropdown } from '../../../components/Dropdown';
import {
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Plus,
  X,
  Circle,
  Square,
  ListChecks,
  AlignLeft,
  CalendarDays,
  Star,
} from 'lucide-react';
import type { UseYouthSurveysReturn } from '../../../hooks/useYouthSurveys';
import {
  SURVEY_LIMITS,
  SURVEY_QUESTION_LABELS,
  type SurveyQuestion as SurveyQuestionRecord,
  type SurveyQuestionType,
} from '../../../types/survey';

interface SurveyQuestionProps {
  question: SurveyQuestionRecord;
  index: number;
  h: UseYouthSurveysReturn;
}

export function SurveyQuestion({ question, index, h }: SurveyQuestionProps) {
  const disabled = h.busy;

  const total = h.form.questions.length;

  const choice = question.type === 'single' || question.type === 'multiple';

  const prefix = `survey-question-${question.id}`;

  return (
    <section
      className="youth-surveys-question"
      aria-labelledby={`${prefix}-heading`}
    >
      <header className="youth-surveys-question-header">
        <span
          id={`${prefix}-heading`}
          className="youth-surveys-question-number"
        >
          <ListChecks size={17} />
          Pytanie {index + 1}
        </span>

        <div className="youth-surveys-question-actions">
          <button
            type="button"
            className="youth-surveys-icon-button"
            title="Przenieś wyżej"
            aria-label={`Przenieś pytanie ${index + 1} wyżej`}
            disabled={disabled || index === 0}
            onClick={() => h.moveQuestion(question.id, -1)}
          >
            <ArrowUp size={17} />
          </button>

          <button
            type="button"
            className="youth-surveys-icon-button"
            title="Przenieś niżej"
            aria-label={`Przenieś pytanie ${index + 1} niżej`}
            disabled={disabled || index === total - 1}
            onClick={() => h.moveQuestion(question.id, 1)}
          >
            <ArrowDown size={17} />
          </button>

          <button
            type="button"
            className="youth-surveys-icon-button"
            title="Duplikuj pytanie"
            aria-label={`Duplikuj pytanie ${index + 1}`}
            disabled={disabled || total >= SURVEY_LIMITS.questions}
            onClick={() => h.duplicateQuestion(question.id)}
          >
            <Copy size={17} />
          </button>

          <button
            type="button"
            className="youth-surveys-icon-button is-danger"
            title="Usuń pytanie"
            aria-label={`Usuń pytanie ${index + 1}`}
            disabled={disabled || total <= 1}
            onClick={() => h.removeQuestion(question.id)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      </header>

      <div className="youth-surveys-field">
        <label htmlFor={`${prefix}-title`}>Treść pytania *</label>

        <input
          id={`${prefix}-title`}
          type="text"
          value={question.title}
          placeholder="Wprowadź treść pytania"
          maxLength={SURVEY_LIMITS.questionTitle}
          required
          disabled={disabled}
          onChange={(event) =>
            h.updateQuestion(question.id, {
              title: event.target.value,
            })
          }
        />
      </div>

      <div className="youth-surveys-field">
        <label htmlFor={`${prefix}-description`}>Opis pytania</label>

        <textarea
          id={`${prefix}-description`}
          value={question.description}
          placeholder="Opcjonalne wyjaśnienie lub instrukcja..."
          rows={2}
          style={{ minHeight: 65 }}
          maxLength={SURVEY_LIMITS.questionDescription}
          disabled={disabled}
          onChange={(event) =>
            h.updateQuestion(question.id, {
              description: event.target.value,
            })
          }
        />
      </div>

      <div className="youth-surveys-field">
        <Dropdown
          label="Rodzaj odpowiedzi"
          value={question.type}
          options={Object.entries(SURVEY_QUESTION_LABELS).map(
            ([value, label]) => ({ value, label })
          )}
          disabled={disabled}
          onChange={(value) =>
            h.changeQuestionType(question.id, value as SurveyQuestionType)
          }
        />
      </div>

      {choice && (
        <div className="youth-surveys-options">
          <div className="youth-section-heading">
            <h2>Opcje odpowiedzi</h2>

            <span>
              {question.options.length}
              {' / '}
              {SURVEY_LIMITS.options}
            </span>
          </div>

          <p className="youth-surveys-muted">
            {question.type === 'single'
              ? 'Uczestnik będzie mógł zaznaczyć tylko jedną odpowiedź.'
              : 'Uczestnik będzie mógł zaznaczyć kilka odpowiedzi.'}
          </p>

          {question.options.map((option, optionIndex) => (
            <div key={option.id} className="youth-surveys-option-row">
              {question.type === 'single' ? (
                <Circle size={17} aria-hidden="true" />
              ) : (
                <Square size={17} aria-hidden="true" />
              )}

              <input
                type="text"
                value={option.label}
                placeholder={`Opcja ${optionIndex + 1}`}
                aria-label={`Treść opcji ${optionIndex + 1}`}
                maxLength={SURVEY_LIMITS.optionLabel}
                required
                disabled={disabled}
                onChange={(event) =>
                  h.updateOption(question.id, option.id, event.target.value)
                }
              />

              <button
                type="button"
                className="youth-surveys-icon-button is-danger"
                title="Usuń odpowiedź"
                aria-label={`Usuń opcję ${optionIndex + 1}`}
                disabled={disabled || question.options.length <= 2}
                onClick={() => h.removeOption(question.id, option.id)}
              >
                <X size={18} />
              </button>
            </div>
          ))}

          <button
            type="button"
            className="btn btn-secondary"
            disabled={
              disabled || question.options.length >= SURVEY_LIMITS.options
            }
            onClick={() => h.addOption(question.id)}
          >
            <Plus size={17} />
            Dodaj opcję odpowiedzi
          </button>
        </div>
      )}

      {question.type === 'short' && (
        <div className="youth-surveys-field">
          <span>
            <AlignLeft size={16} /> Krótka odpowiedź
          </span>

          <input
            type="text"
            placeholder="Miejsce na krótką odpowiedź"
            aria-label="Podgląd krótkiej odpowiedzi"
            disabled
          />

          <small>Maksymalnie {SURVEY_LIMITS.shortAnswer} znaków.</small>
        </div>
      )}

      {question.type === 'long' && (
        <div className="youth-surveys-field">
          <span>
            <AlignLeft size={16} /> Długa odpowiedź
          </span>

          <textarea
            rows={4}
            placeholder="Miejsce na rozbudowaną odpowiedź"
            aria-label="Podgląd długiej odpowiedzi"
            disabled
          />

          <small>Maksymalnie {SURVEY_LIMITS.longAnswer} znaków.</small>
        </div>
      )}

      {question.type === 'date' && (
        <div className="youth-surveys-field">
          <span>
            <CalendarDays size={16} /> Wybór daty
          </span>

          <input type="date" aria-label="Podgląd pola daty" disabled />

          <small>Uczestnik wybierze datę za pomocą kalendarza.</small>
        </div>
      )}

      {question.type === 'scale' && (
        <section className="youth-surveys-section">
          <h3>
            <Star size={17} />
            Konfiguracja skali ocen
          </h3>

          <div className="youth-surveys-form-grid">
            <div className="youth-surveys-field">
              <Dropdown
                label="Wartość minimalna"
                value={String(question.scaleMin)}
                options={Array.from(
                  { length: question.scaleMax },
                  (_, value) => ({
                    value: String(value),
                    label: String(value),
                  })
                )}
                disabled={disabled}
                onChange={(value) =>
                  h.updateQuestion(question.id, { scaleMin: Number(value) })
                }
              />
            </div>

            <div className="youth-surveys-field">
              <Dropdown
                label="Wartość maksymalna"
                value={String(question.scaleMax)}
                options={Array.from(
                  { length: 10 - question.scaleMin },
                  (_, index) => {
                    const value = String(question.scaleMin + index + 1);
                    return { value, label: value };
                  }
                )}
                disabled={disabled}
                onChange={(value) =>
                  h.updateQuestion(question.id, { scaleMax: Number(value) })
                }
              />
            </div>

            <div className="youth-surveys-field">
              <label htmlFor={`${prefix}-min-label`}>Etykieta minimum</label>

              <input
                id={`${prefix}-min-label`}
                type="text"
                value={question.scaleMinLabel}
                placeholder="Np. Bardzo źle"
                maxLength={100}
                disabled={disabled}
                onChange={(event) =>
                  h.updateQuestion(question.id, {
                    scaleMinLabel: event.target.value,
                  })
                }
              />
            </div>

            <div className="youth-surveys-field">
              <label htmlFor={`${prefix}-max-label`}>Etykieta maksimum</label>

              <input
                id={`${prefix}-max-label`}
                type="text"
                value={question.scaleMaxLabel}
                placeholder="Np. Bardzo dobrze"
                maxLength={100}
                disabled={disabled}
                onChange={(event) =>
                  h.updateQuestion(question.id, {
                    scaleMaxLabel: event.target.value,
                  })
                }
              />
            </div>
          </div>

          <div className="youth-surveys-scale">
            {Array.from(
              {
                length: question.scaleMax - question.scaleMin + 1,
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
        </section>
      )}

      <footer className="youth-surveys-question-footer">
        <span className="youth-surveys-muted">
          {SURVEY_QUESTION_LABELS[question.type]}
        </span>

        <label className="youth-surveys-check">
          <input
            type="checkbox"
            checked={question.required}
            disabled={disabled}
            onChange={(event) =>
              h.updateQuestion(question.id, {
                required: event.target.checked,
              })
            }
          />

          <span>Pytanie obowiązkowe</span>
        </label>
      </footer>
    </section>
  );
}

export default SurveyQuestion;

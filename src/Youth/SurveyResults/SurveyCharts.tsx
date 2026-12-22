import { Dropdown } from '../../../components/Dropdown';
import {
  BarChart3,
  PieChart,
  Table2,
  ListChecks,
  MessageSquare,
  AlertCircle,
} from 'lucide-react';
import type { UseSurveyResultsReturn } from '../../../hooks/useSurveyResults';
import {
  SURVEY_QUESTION_LABELS,
  formatSurveyPercent,
  type SurveyChartType,
} from '../../../types/survey';

const COLORS = [
  '#ef4444',
  '#3b82f6',
  '#22c55e',
  '#eab308',
  '#a855f7',
  '#f97316',
  '#14b8a6',
  '#ec4899',
  '#64748b',
  '#6366f1',
];

const CHART_LABELS: Record<string, string> = {
  bar: 'Słupkowy',
  pie: 'Kołowy',
  donut: 'Pierścieniowy',
  table: 'Tabela',
};

function clamp(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
}

function ChartIcon({ type }: { type: SurveyChartType | 'donut' }) {
  if (type === 'pie' || type === 'donut') {
    return <PieChart size={17} />;
  }

  if (type === 'table') {
    return <Table2 size={17} />;
  }

  return <BarChart3 size={17} />;
}

export function SurveyCharts({ h }: { h: UseSurveyResultsReturn }) {
  const survey = h.selectedSurvey;
  const question = h.selectedQuestion;
  const result = h.questionResult;

  if (!h.canView || !h.dataReady || !survey) {
    return null;
  }

  const options = result?.options ?? [];

  const totalSelections = options.reduce(
    (sum, option) => sum + option.count,
    0
  );

  let position = 0;

  const segments = options.map((option, index) => {
    const start = position;

    const share = totalSelections ? (option.count / totalSelections) * 100 : 0;

    position += share;

    return {
      ...option,
      color: COLORS[index % COLORS.length],
      start,
      end: position,
      share,
    };
  });

  const pieBackground = totalSelections
    ? `conic-gradient(${segments
        .map((segment) => `${segment.color} ${segment.start}% ${segment.end}%`)
        .join(', ')})`
    : '#454852';

  const multiple = question?.type === 'multiple';

  const isDonut = String(h.chartType) === 'donut';
  const showPie = h.chartType === 'pie' || isDonut;

  const showTable = h.chartType === 'table';

  const showBar = !showPie && !showTable;

  return (
    <div className="youth-results-content">
      <section className="panel youth-results-widget">
        <h2>
          <ListChecks size={19} />
          Analiza odpowiedzi
        </h2>

        <div className="youth-results-chart-toolbar">
          <div className="youth-results-field">
            <Dropdown
              label="Wybierz pytanie"
              value={h.selectedQuestionId}
              options={survey.questions.map((item, index) => ({
                value: item.id,
                label: `${index + 1}. ${item.title}`,
              }))}
              onChange={h.selectQuestion}
            />
          </div>

          <div
            className="youth-results-chart-switch"
            role="group"
            aria-label="Rodzaj wykresu"
          >
            {h.availableCharts.map((type) => (
              <button
                key={type}
                type="button"
                className={
                  'youth-results-chart-button' +
                  (h.chartType === type ? ' active' : '')
                }
                aria-pressed={h.chartType === type}
                onClick={() => h.setChartType(type)}
              >
                <ChartIcon type={type} />
                {CHART_LABELS[type] ?? type}
              </button>
            ))}
          </div>
        </div>
      </section>

      {!question || !result ? (
        <section className="panel youth-state">
          <BarChart3 size={32} />
          <h2>Brak wyników pytania</h2>
          <p>Wybierz pytanie do przeanalizowania.</p>
        </section>
      ) : (
        <>
          <section className="panel youth-results-widget">
            <h2>{question.title}</h2>

            {question.description && (
              <p className="youth-results-description">
                {question.description}
              </p>
            )}

            <div className="youth-results-badges">
              <span className="youth-results-badge">
                {SURVEY_QUESTION_LABELS[question.type]}
              </span>

              {question.required && (
                <span className="youth-results-badge">Pytanie obowiązkowe</span>
              )}
            </div>

            <div className="youth-results-summary-meta">
              <div>
                <small>Udzielone odpowiedzi</small>
                <strong>{result.answeredCount}</strong>
              </div>

              <div>
                <small>Pominięte odpowiedzi</small>
                <strong>{result.skippedCount}</strong>
              </div>

              <div>
                <small>Wszystkie formularze</small>
                <strong>{result.answeredCount + result.skippedCount}</strong>
              </div>

              {result.average !== null && (
                <div>
                  <small>Średnia ocena</small>
                  <strong>
                    {result.average.toLocaleString('pl-PL', {
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </div>
              )}
            </div>

            {multiple && (
              <div className="youth-results-warning">
                <AlertCircle size={19} />

                <span>
                  Pytanie wielokrotnego wyboru. Suma procentów odpowiedzi może
                  przekraczać 100%.
                </span>
              </div>
            )}

            {result.answeredCount === 0 && (
              <p className="youth-results-muted">
                Nie udzielono jeszcze odpowiedzi na to pytanie.
              </p>
            )}

            {options.length > 0 && showBar && (
              <div className="youth-results-chart">
                {segments.map((option) => (
                  <div className="youth-results-progress" key={option.optionId}>
                    <div className="youth-results-progress-info">
                      <span>{option.label}</span>

                      <strong>
                        {option.count}
                        {' · '}
                        {formatSurveyPercent(option.percent)}
                      </strong>
                    </div>

                    <div
                      className="youth-results-progress-track"
                      style={{ height: 15 }}
                      role="progressbar"
                      aria-label={option.label}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={clamp(option.percent)}
                    >
                      <span
                        style={{
                          width: `${clamp(option.percent)}%`,
                          background: option.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {options.length > 0 && showPie && (
              <>
                <div className="youth-results-chart-pie">
                  <div
                    className="youth-results-pie-circle"
                    style={{
                      background: pieBackground,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                    role="img"
                    aria-label="Rozkład odpowiedzi"
                  >
                    {isDonut && (
                      <div
                        className="youth-results-donut-center"
                        style={{
                          width: 140,
                          height: 140,
                        }}
                      >
                        <strong>{totalSelections}</strong>
                        <small>Wybory</small>
                      </div>
                    )}
                  </div>

                  <div className="youth-results-legend">
                    {segments.map((option) => (
                      <div
                        key={option.optionId}
                        className="youth-results-legend-item"
                      >
                        <i
                          style={{
                            background: option.color,
                          }}
                        />

                        <span>{option.label}</span>

                        <strong>{formatSurveyPercent(option.share)}</strong>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="youth-results-muted">
                  Wykres kołowy przedstawia udział poszczególnych opcji wśród
                  wszystkich zaznaczonych odpowiedzi.
                </p>
              </>
            )}

            {options.length > 0 && (
              <div className="youth-results-table-wrap">
                <table className="youth-results-table">
                  <thead>
                    <tr>
                      <th>Odpowiedź</th>
                      <th>Liczba</th>
                      <th>Procent odpowiedzi</th>
                    </tr>
                  </thead>

                  <tbody>
                    {segments.map((option) => (
                      <tr key={option.optionId}>
                        <td>
                          <span
                            style={{
                              display: 'inline-block',
                              width: 9,
                              height: 9,
                              marginRight: 8,
                              borderRadius: 3,
                              background: option.color,
                            }}
                          />

                          {option.label}
                        </td>

                        <td>{option.count}</td>

                        <td>{formatSurveyPercent(option.percent)}</td>
                      </tr>
                    ))}
                  </tbody>

                  <tfoot>
                    <tr>
                      <td>
                        <strong>Łączna liczba wyborów</strong>
                      </td>

                      <td>
                        <strong>{totalSelections}</strong>
                      </td>

                      <td>—</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {result.textAnswers.length > 0 && (
            <section className="panel youth-results-widget">
              <h2>
                <MessageSquare size={19} />
                Odpowiedzi tekstowe
              </h2>

              <p className="youth-results-muted">
                Liczba odpowiedzi: {result.textAnswers.length}
              </p>

              <div className="youth-results-text-answers">
                {result.textAnswers.map((answer, index) => (
                  <article key={index} className="youth-results-text-answer">
                    <small
                      className="youth-results-muted"
                      style={{
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      Odpowiedź {index + 1}
                    </small>

                    {answer}
                  </article>
                ))}
              </div>
            </section>
          )}

          {!options.length &&
            !result.textAnswers.length &&
            result.average === null && (
              <section className="panel youth-state">
                <MessageSquare size={30} />
                <h2>Brak dodatkowych danych</h2>
                <p>Nie ma odpowiedzi do wyświetlenia.</p>
              </section>
            )}
        </>
      )}
    </div>
  );
}

export default SurveyCharts;

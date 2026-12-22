import {
  Users,
  UserCheck,
  UserMinus,
  ClipboardCheck,
  Percent,
  Repeat,
  BarChart3,
  PieChart,
  ListChecks,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import type { UseSurveyResultsReturn } from '../../../hooks/useSurveyResults';
import {
  formatSurveyPercent,
  surveyPercent,
  SURVEY_QUESTION_LABELS,
} from '../../../types/survey';

interface StatisticCardProps {
  title: string;
  value: string | number;
  description: string;
  Icon: LucideIcon;
  tone?: 'success' | 'warning' | 'default';
}

function StatisticCard({
  title,
  value,
  description,
  Icon,
  tone = 'default',
}: StatisticCardProps) {
  return (
    <article className={'panel youth-results-stat is-' + tone}>
      <div className="youth-results-stat-top">
        <span className="youth-results-stat-icon">
          <Icon size={23} />
        </span>
      </div>

      <span className="youth-results-stat-label">{title}</span>

      <strong className="youth-results-stat-value">
        {typeof value === 'number' ? value.toLocaleString('pl-PL') : value}
      </strong>

      <span className="youth-results-stat-description">{description}</span>
    </article>
  );
}

function Progress({
  label,
  value,
  displayValue,
  tone = 'red',
}: {
  label: string;
  value: number;
  displayValue?: string;
  tone?: 'red' | 'green' | 'blue' | 'warning';
}) {
  const percent = Number.isFinite(value)
    ? Math.max(0, Math.min(100, value))
    : 0;

  return (
    <div className="youth-results-progress">
      <div className="youth-results-progress-info">
        <span>{label}</span>

        <strong>{displayValue ?? formatSurveyPercent(percent)}</strong>
      </div>

      <div
        className={'youth-results-progress-track is-' + tone}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span
          style={{
            width: `${percent}%`,
          }}
        />
      </div>
    </div>
  );
}

export function SurveyStatistics({ h }: { h: UseSurveyResultsReturn }) {
  const survey = h.selectedSurvey;
  const results = h.results;
  const statistics = h.statistics;

  if (!h.canView || !h.dataReady || !survey || !results || !statistics) {
    return null;
  }

  const {
    recipientCount,
    participantCount,
    responseCount,
    pendingCount,
    participationPercent,
    averageSubmissions,
  } = statistics;

  const participation = Math.min(100, Math.max(0, participationPercent));

  const totalQuestions = results.questions.length;

  const requiredQuestions = survey.questions.filter(
    (question) => question.required
  ).length;

  const answeredCount = results.questions.reduce(
    (sum, question) => sum + question.answeredCount,
    0
  );

  const skippedCount = results.questions.reduce(
    (sum, question) => sum + question.skippedCount,
    0
  );

  const totalAnswerSlots = answeredCount + skippedCount;

  const completionPercent = surveyPercent(answeredCount, totalAnswerSlots);

  const skippedPercent = surveyPercent(skippedCount, totalAnswerSlots);

  const additionalSubmissions = Math.max(0, responseCount - participantCount);

  const multiple = survey.settings.submissionMode === 'multiple';

  const cards: StatisticCardProps[] = [
    {
      title: 'Uprawnieni odbiorcy',
      value: recipientCount,
      description: 'Liczba osób objętych ankietą',
      Icon: Users,
    },
    {
      title: 'Uczestnicy',
      value: participantCount,
      description: 'Unikalni użytkownicy, którzy odpowiedzieli',
      Icon: UserCheck,
      tone: 'success',
    },
    {
      title: 'Przesłane formularze',
      value: responseCount,
      description: 'Łączna liczba przesłanych formularzy',
      Icon: ClipboardCheck,
    },
    {
      title: 'Oczekujący uczestnicy',
      value: pendingCount,
      description: 'Osoby, które jeszcze nie odpowiedziały',
      Icon: UserMinus,
      tone: pendingCount > 0 ? 'warning' : 'success',
    },
    {
      title: 'Frekwencja',
      value: recipientCount ? formatSurveyPercent(participation) : '—',
      description: 'Udział uczestników wśród odbiorców',
      Icon: Percent,
      tone: 'success',
    },
    {
      title: 'Średnia wypełnień',
      value: averageSubmissions,
      description: 'Liczba formularzy na uczestnika',
      Icon: Repeat,
    },
  ];

  const donutBackground = `conic-gradient(
      var(--red, #ff3028) 0% ${participation}%,
      #454852 ${participation}% 100%
    )`;

  return (
    <div className="youth-results-content">
      <div className="youth-section-heading">
        <h2>
          <BarChart3 size={18} />
          Najważniejsze statystyki
        </h2>

        <span>
          {multiple ? 'Wielokrotne wypełnianie' : 'Jednokrotne wypełnianie'}
        </span>
      </div>

      <div className="youth-results-stats-grid">
        {cards.map((card) => (
          <StatisticCard key={card.title} {...card} />
        ))}
      </div>

      {responseCount === 0 && (
        <div className="youth-results-warning">
          <AlertCircle size={20} />

          <span>
            Ankieta nie posiada jeszcze odpowiedzi. Statystyki zostaną
            uzupełnione po przesłaniu pierwszego formularza.
          </span>
        </div>
      )}

      <div className="youth-results-widgets">
        <section className="panel youth-results-widget">
          <h2>
            <PieChart size={19} />
            Frekwencja uczestników
          </h2>

          <div className="youth-results-donut-layout">
            <div
              className="youth-results-donut"
              style={{
                background: donutBackground,
              }}
              role="img"
              aria-label={
                recipientCount
                  ? `Frekwencja ${formatSurveyPercent(participation)}`
                  : 'Brak danych o frekwencji'
              }
            >
              <div className="youth-results-donut-center">
                <strong>
                  {recipientCount ? formatSurveyPercent(participation) : '—'}
                </strong>

                <small>Frekwencja</small>
              </div>
            </div>

            <div className="youth-results-legend">
              <div className="youth-results-legend-item">
                <i className="is-red" />

                <span>Odpowiedzieli</span>

                <strong>{participantCount.toLocaleString('pl-PL')}</strong>
              </div>

              <div className="youth-results-legend-item">
                <i className="is-gray" />

                <span>Nie odpowiedzieli</span>

                <strong>{pendingCount.toLocaleString('pl-PL')}</strong>
              </div>

              <div className="youth-results-legend-item">
                <Users size={14} />

                <span>Wszyscy odbiorcy</span>

                <strong>{recipientCount.toLocaleString('pl-PL')}</strong>
              </div>
            </div>
          </div>

          <Progress
            label="Poziom uczestnictwa"
            value={participation}
            displayValue={
              recipientCount
                ? `${participantCount} / ${recipientCount}`
                : 'Brak odbiorców'
            }
          />

          <p className="youth-results-muted">
            Frekwencja uwzględnia unikalnych uczestników, niezależnie od liczby
            przesłanych przez nich formularzy.
          </p>
        </section>

        <section className="panel youth-results-widget">
          <h2>
            <ListChecks size={19} />
            Kompletność odpowiedzi
          </h2>

          <div className="youth-results-summary-meta">
            <div>
              <small>Wszystkie pytania</small>
              <strong>{totalQuestions}</strong>
            </div>

            <div>
              <small>Obowiązkowe</small>
              <strong>{requiredQuestions}</strong>
            </div>

            <div>
              <small>Uzupełnione odpowiedzi</small>
              <strong>{answeredCount}</strong>
            </div>

            <div>
              <small>Pominięte odpowiedzi</small>
              <strong>{skippedCount}</strong>
            </div>
          </div>

          <Progress
            label="Uzupełnione odpowiedzi"
            value={completionPercent}
            displayValue={
              totalAnswerSlots ? formatSurveyPercent(completionPercent) : '—'
            }
            tone="green"
          />

          <Progress
            label="Pominięte odpowiedzi"
            value={skippedPercent}
            displayValue={
              totalAnswerSlots ? formatSurveyPercent(skippedPercent) : '—'
            }
            tone="warning"
          />

          <p className="youth-results-muted">
            Kompletność jest obliczana na podstawie wszystkich przesłanych
            formularzy oraz liczby uzupełnionych pytań.
          </p>

          {multiple && (
            <div className="youth-results-response-details">
              <div className="youth-results-response-answer">
                <small>Dodatkowe wypełnienia</small>

                <strong>{additionalSubmissions.toLocaleString('pl-PL')}</strong>
              </div>

              <div className="youth-results-response-answer">
                <small>Limit formularzy na użytkownika</small>

                <strong>
                  {survey.settings.maxSubmissions === null
                    ? 'Bez limitu'
                    : survey.settings.maxSubmissions}
                </strong>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="panel youth-results-widget">
        <div className="youth-section-heading">
          <h2>
            <ListChecks size={19} />
            Podsumowanie pytań
          </h2>

          <span>{totalQuestions} pytań</span>
        </div>

        <div className="youth-results-question-list">
          {results.questions.map((question, index) => {
            const total = question.answeredCount + question.skippedCount;

            const percent = surveyPercent(question.answeredCount, total);

            return (
              <article
                className="youth-results-question-row"
                key={question.questionId}
              >
                <div className="youth-results-question-row-top">
                  <strong>
                    {index + 1}. {question.title}
                  </strong>

                  <small>{SURVEY_QUESTION_LABELS[question.type]}</small>
                </div>

                <Progress
                  label="Udzielone odpowiedzi"
                  value={percent}
                  displayValue={`${question.answeredCount} / ${total}`}
                  tone="blue"
                />

                {question.average !== null && (
                  <p className="youth-results-muted">
                    Średnia ocena:{' '}
                    <strong>{question.average.toLocaleString('pl-PL')}</strong>
                  </p>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      h.selectQuestion(question.questionId);

                      h.setTab('questions');
                    }}
                  >
                    Zobacz wyniki
                    <ArrowRight size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {!results.questions.length && (
          <p className="youth-results-muted">Brak pytań do wyświetlenia.</p>
        )}
      </section>

      {h.anonymous && (
        <div className="youth-results-privacy">
          <ShieldCheck size={21} />

          <div>
            <strong>Ochrona prywatności</strong>

            <p>
              Statystyki przedstawiają dane zbiorcze. W trybie anonimowym nie
              jest dostępna lista osób, które odpowiedziały lub jeszcze nie
              wypełniły formularza.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default SurveyStatistics;

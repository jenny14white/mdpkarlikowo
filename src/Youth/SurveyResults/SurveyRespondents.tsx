import { useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserMinus,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import type { UseSurveyResultsReturn } from '../../../hooks/useSurveyResults';
import {
  formatSurveyDate,
  type SurveyRecord,
  type SurveyResponse,
} from '../../../types/survey';

type RespondentFilter = 'all' | 'answered' | 'pending';

const FILTERS: {
  value: RespondentFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszyscy',
  },
  {
    value: 'answered',
    label: 'Odpowiedzieli',
  },
  {
    value: 'pending',
    label: 'Nie odpowiedzieli',
  },
];

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] ?? '')
      .join('')
      .toLocaleUpperCase('pl-PL') || '?'
  );
}

function formatAnswer(
  survey: SurveyRecord,
  response: SurveyResponse,
  questionId: string
): string {
  const question = survey.questions.find((item) => item.id === questionId);

  const value = response.answers.find(
    (answer) => answer.questionId === questionId
  )?.value;

  if (!question || value === null || value === undefined || value === '') {
    return 'Brak odpowiedzi';
  }

  if (Array.isArray(value)) {
    if (!value.length) {
      return 'Brak odpowiedzi';
    }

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

export function SurveyRespondents({ h }: { h: UseSurveyResultsReturn }) {
  const survey = h.selectedSurvey;

  const [filter, setFilter] = useState<RespondentFilter>('all');

  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  const [expandedResponse, setExpandedResponse] = useState<string | null>(null);

  const responsesByUser = useMemo(() => {
    const result = new Map<string, SurveyResponse[]>();

    for (const response of h.responses) {
      if (response.privacy !== 'named') {
        continue;
      }

      const items = result.get(response.respondentId) ?? [];

      items.push(response);

      result.set(response.respondentId, items);
    }

    for (const items of result.values()) {
      items.sort((a, b) => {
        if (a.privacy !== 'named' || b.privacy !== 'named') {
          return 0;
        }

        return b.submittedAt.toMillis() - a.submittedAt.toMillis();
      });
    }

    return result;
  }, [h.responses]);

  const respondents = h.visibleRespondents.filter((respondent) => {
    if (filter === 'answered') {
      return respondent.submissionCount > 0;
    }

    if (filter === 'pending') {
      return respondent.submissionCount === 0;
    }

    return true;
  });

  if (!h.canView || !h.dataReady || !survey) {
    return null;
  }

  if (h.anonymous || !h.canViewIndividualResponses) {
    return (
      <section className="panel youth-state">
        <ShieldCheck size={34} />

        <h2>Dane respondentów są niedostępne</h2>

        <p>
          Ankieta jest anonimowa lub nie masz uprawnień do odpowiedzi
          indywidualnych.
        </p>
      </section>
    );
  }

  const answeredCount = h.respondents.filter(
    (item) => item.submissionCount > 0
  ).length;

  const pendingCount = h.respondents.filter(
    (item) => item.submissionCount === 0
  ).length;

  function toggleUser(userId: string) {
    setExpandedUser(expandedUser === userId ? null : userId);

    setExpandedResponse(null);
  }

  return (
    <div className="youth-results-content">
      <div className="youth-results-stats-grid">
        {[
          {
            title: 'Wszyscy odbiorcy',
            value: h.respondents.length,
            Icon: Users,
            tone: 'default',
          },
          {
            title: 'Odpowiedzieli',
            value: answeredCount,
            Icon: UserCheck,
            tone: 'success',
          },
          {
            title: 'Nie odpowiedzieli',
            value: pendingCount,
            Icon: UserMinus,
            tone: 'warning',
          },
        ].map(({ title, value, Icon, tone }) => (
          <article
            className={'panel youth-results-stat is-' + tone}
            key={title}
          >
            <span className="youth-results-stat-icon">
              <Icon size={23} />
            </span>

            <span className="youth-results-stat-label">{title}</span>

            <strong className="youth-results-stat-value">{value}</strong>
          </article>
        ))}
      </div>

      <section className="panel youth-results-widget">
        <h2>
          <Users size={19} />
          Lista respondentów
        </h2>

        <div className="youth-results-search">
          <Search size={18} />

          <input
            type="search"
            value={h.search}
            placeholder="Szukaj imienia i nazwiska..."
            aria-label="Szukaj respondentów"
            onChange={(event) => h.setSearch(event.target.value)}
          />

          {h.search && (
            <button
              type="button"
              className="youth-results-icon-button"
              aria-label="Wyczyść wyszukiwanie"
              onClick={() => h.setSearch('')}
            >
              <X size={17} />
            </button>
          )}
        </div>

        <div
          className="youth-results-chart-switch"
          role="group"
          aria-label="Filtry respondentów"
        >
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={
                'youth-results-chart-button' +
                (filter === item.value ? ' active' : '')
              }
              aria-pressed={filter === item.value}
              onClick={() => {
                setFilter(item.value);
                setExpandedUser(null);
                setExpandedResponse(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="youth-results-muted">
          Wyświetlono {respondents.length}
          {' z '}
          {h.respondents.length} odbiorców.
        </p>

        {respondents.length ? (
          <div className="youth-results-table-wrap">
            <table className="youth-results-table">
              <thead>
                <tr>
                  <th>Imię i nazwisko</th>
                  <th>Status</th>
                  <th>Wypełnienia</th>
                  <th>Ostatnia odpowiedź</th>
                  <th>Akcje</th>
                </tr>
              </thead>

              <tbody>
                {respondents.map((respondent) => {
                  const answered = respondent.submissionCount > 0;

                  const expanded = expandedUser === respondent.userId;

                  return (
                    <tr key={respondent.userId}>
                      <td>
                        <div className="youth-results-person">
                          <span className="youth-results-avatar">
                            {getInitials(respondent.displayName)}
                          </span>

                          <div className="youth-results-person-info">
                            <strong>{respondent.displayName}</strong>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className="youth-results-badge"
                          style={{
                            color: answered ? '#80c99b' : '#e4b46c',
                          }}
                        >
                          {answered ? (
                            <UserCheck size={13} />
                          ) : (
                            <Clock size={13} />
                          )}

                          {answered ? 'Odpowiedział' : 'Oczekuje'}
                        </span>
                      </td>

                      <td>{respondent.submissionCount}</td>

                      <td>
                        {respondent.lastSubmittedAt
                          ? formatSurveyDate(respondent.lastSubmittedAt)
                          : '—'}
                      </td>

                      <td>
                        {answered && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            aria-expanded={expanded}
                            onClick={() => toggleUser(respondent.userId)}
                          >
                            {expanded ? (
                              <ChevronUp size={16} />
                            ) : (
                              <ChevronDown size={16} />
                            )}

                            {expanded ? 'Zamknij' : 'Odpowiedzi'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="youth-state">
            <Users size={30} />

            <h2>Brak respondentów</h2>

            <p>Nie znaleziono osób spełniających wybrane kryteria.</p>
          </div>
        )}
      </section>

      {expandedUser &&
        respondents.some((item) => item.userId === expandedUser) && (
          <section className="panel youth-results-widget">
            <div className="youth-section-heading">
              <h2>
                <ClipboardList size={19} />
                Odpowiedzi indywidualne
              </h2>

              <button
                type="button"
                className="youth-results-icon-button"
                aria-label="Zamknij odpowiedzi"
                onClick={() => {
                  setExpandedUser(null);
                  setExpandedResponse(null);
                }}
              >
                <X size={19} />
              </button>
            </div>

            <strong>
              {
                h.respondents.find((item) => item.userId === expandedUser)
                  ?.displayName
              }
            </strong>

            {(responsesByUser.get(expandedUser) ?? []).map(
              (response, index) => {
                if (response.privacy !== 'named') {
                  return null;
                }

                const expanded = expandedResponse === response.id;

                return (
                  <article
                    key={response.id}
                    className="youth-results-response-details"
                  >
                    <div className="youth-results-question-row-top">
                      <div className="youth-results-person-info">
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

                      <button
                        type="button"
                        className="btn btn-secondary"
                        aria-expanded={expanded}
                        onClick={() =>
                          setExpandedResponse(expanded ? null : response.id)
                        }
                      >
                        {expanded ? (
                          <ChevronUp size={16} />
                        ) : (
                          <ChevronDown size={16} />
                        )}

                        {expanded ? 'Zwiń' : 'Zobacz formularz'}
                      </button>
                    </div>

                    {expanded &&
                      survey.questions.map((question, questionIndex) => (
                        <div
                          key={question.id}
                          className="youth-results-response-answer"
                        >
                          <small>
                            {questionIndex + 1}. {question.title}
                          </small>

                          <strong>
                            {formatAnswer(survey, response, question.id)}
                          </strong>
                        </div>
                      ))}
                  </article>
                );
              }
            )}

            {!responsesByUser.get(expandedUser)?.length && (
              <p className="youth-results-muted">
                Brak dostępnych formularzy tego użytkownika.
              </p>
            )}
          </section>
        )}
    </div>
  );
}

export default SurveyRespondents;

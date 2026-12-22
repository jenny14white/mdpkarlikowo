import { Link } from 'react-router-dom';
import {
  ClipboardList,
  CalendarDays,
  Clock,
  ShieldCheck,
  Users,
  Repeat,
  ListChecks,
  Pin,
  PinOff,
  Pencil,
  Send,
  Lock,
  Archive,
  Trash2,
  ArrowRight,
  ChartNoAxesCombined,
} from 'lucide-react';
import type { UseYouthSurveysReturn } from '../../../hooks/useYouthSurveys';
import { YOUTH_BASE_PATH } from '../../../hooks/useYouth';
import {
  SURVEY_STATUS_LABELS,
  SURVEY_PRIVACY_LABELS,
  getSurveyStatus,
  formatSurveyDate,
  type SurveyRecord,
} from '../../../types/survey';

interface SurveyCardProps {
  survey: SurveyRecord;
  h: UseYouthSurveysReturn;
}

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

export function SurveyCard({ survey, h }: SurveyCardProps) {
  const status = getSurveyStatus(survey, h.now);

  const anonymous = survey.settings.privacy === 'anonymous';

  const multiple = survey.settings.submissionMode === 'multiple';

  const archived = survey.status === 'archived';

  const disabled = h.busy || !h.dataReady;

  const submissionLabel = multiple
    ? survey.settings.maxSubmissions === null
      ? 'Wielokrotnie, bez limitu'
      : `Maks. ${survey.settings.maxSubmissions} razy`
    : 'Jednokrotne wypełnienie';

  return (
    <article
      className={
        'panel youth-survey-card' + (survey.settings.pinned ? ' is-pinned' : '')
      }
    >
      <div className="youth-survey-card-header">
        <span className="youth-survey-card-icon" aria-hidden="true">
          <ClipboardList size={25} />
        </span>

        <div className="youth-survey-card-badges">
          {survey.settings.pinned && (
            <span className="youth-survey-badge is-pinned">
              <Pin size={12} />
              Przypięta
            </span>
          )}

          <span className={'youth-survey-badge is-' + status}>
            {SURVEY_STATUS_LABELS[status]}
          </span>

          <span
            className={
              'youth-survey-badge' + (anonymous ? ' is-anonymous' : '')
            }
          >
            {anonymous ? <ShieldCheck size={12} /> : <Users size={12} />}

            {SURVEY_PRIVACY_LABELS[survey.settings.privacy]}
          </span>
        </div>
      </div>

      <div className="youth-survey-card-content">
        <h3>{survey.title}</h3>

        {survey.description && (
          <p className="youth-survey-card-description">{survey.description}</p>
        )}
      </div>

      <div className="youth-survey-card-meta">
        <div className="youth-survey-meta-row">
          <ListChecks size={15} />

          <span>Liczba pytań</span>

          <strong>{survey.questions.length}</strong>
        </div>

        <div className="youth-survey-meta-row">
          <Repeat size={15} />

          <span>Wypełnianie</span>

          <strong>{submissionLabel}</strong>
        </div>

        <div className="youth-survey-meta-row">
          <CalendarDays size={15} />

          <span>Rozpoczęcie</span>

          <strong>{formatSurveyDate(survey.startsAt)}</strong>
        </div>

        <div
          className={
            'youth-survey-meta-row' +
            (status === 'closed' ? ' is-overdue' : ' is-deadline')
          }
        >
          <Clock size={15} />

          <span>Zakończenie</span>

          <strong>
            {survey.endsAt ? formatSurveyDate(survey.endsAt) : 'Bezterminowo'}
          </strong>
        </div>

        {h.manage && (
          <div className="youth-survey-meta-row">
            <Users size={15} />

            <span>Odbiorcy</span>

            <strong>
              {[
                ...(survey.audience.allMdp ? ['Wszyscy druhowie MDP'] : []),
                ...(survey.audience.accountTypes.length
                  ? [`Grupy (${survey.audience.accountTypes.length})`]
                  : []),
                ...(survey.audience.userIds.length
                  ? [`Osoby (${survey.audience.userIds.length})`]
                  : []),
                ...(survey.audience.roleIds.length
                  ? [`Role (${survey.audience.roleIds.length})`]
                  : []),
              ].join(' · ') || 'Wybrani odbiorcy'}
            </strong>
          </div>
        )}
      </div>

      <div className="youth-survey-card-footer">
        <div className="youth-survey-author">
          <span className="youth-survey-avatar" aria-hidden="true">
            {getInitials(survey.createdByName)}
          </span>

          <div className="youth-survey-author-info">
            <strong>{survey.createdByName || 'Użytkownik'}</strong>

            <small>
              {formatSurveyDate(survey.publishedAt ?? survey.createdAt)}
            </small>
          </div>
        </div>

        <div className="youth-survey-card-actions">
          {h.manage && (
            <>
              {h.canPublish && survey.status === 'draft' && (
                <button
                  type="button"
                  className="youth-surveys-icon-button"
                  title="Opublikuj"
                  aria-label={`Opublikuj: ${survey.title}`}
                  disabled={disabled}
                  onClick={() => h.openPublish(survey)}
                >
                  <Send size={17} />
                </button>
              )}

              {h.canEdit && !archived && (
                <button
                  type="button"
                  className="youth-surveys-icon-button"
                  title={survey.settings.pinned ? 'Odepnij' : 'Przypnij'}
                  aria-label={
                    survey.settings.pinned
                      ? `Odepnij: ${survey.title}`
                      : `Przypnij: ${survey.title}`
                  }
                  disabled={disabled}
                  onClick={() => void h.togglePinned(survey)}
                >
                  {survey.settings.pinned ? (
                    <PinOff size={17} />
                  ) : (
                    <Pin size={17} />
                  )}
                </button>
              )}

              {h.canEdit && survey.status === 'draft' && (
                <button
                  type="button"
                  className="youth-surveys-icon-button"
                  title="Edytuj"
                  aria-label={`Edytuj: ${survey.title}`}
                  disabled={disabled}
                  onClick={() => h.openEdit(survey)}
                >
                  <Pencil size={17} />
                </button>
              )}

              {h.canClose && survey.status === 'published' && (
                <button
                  type="button"
                  className="youth-surveys-icon-button"
                  title="Zamknij ankietę"
                  aria-label={`Zamknij: ${survey.title}`}
                  disabled={disabled}
                  onClick={() => h.openClose(survey)}
                >
                  <Lock size={17} />
                </button>
              )}

              {h.canViewResults && survey.status !== 'draft' && (
                <Link
                  className="youth-surveys-icon-button"
                  title="Wyniki ankiet"
                  aria-label={`Wyniki: ${survey.title}`}
                  to={
                    `${YOUTH_BASE_PATH}/wyniki-ankiet` +
                    `?surveyId=${encodeURIComponent(survey.id)}`
                  }
                >
                  <ChartNoAxesCombined size={17} />
                </Link>
              )}

              {h.canArchive && !archived && (
                <button
                  type="button"
                  className="youth-surveys-icon-button"
                  title="Archiwizuj"
                  aria-label={`Archiwizuj: ${survey.title}`}
                  disabled={disabled}
                  onClick={() => h.openArchive(survey)}
                >
                  <Archive size={17} />
                </button>
              )}

              {h.canDelete && (
                <button
                  type="button"
                  className="youth-surveys-icon-button is-danger"
                  title="Usuń"
                  aria-label={`Usuń: ${survey.title}`}
                  disabled={disabled}
                  onClick={() => h.openDelete(survey)}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            className={
              status === 'active' && h.canRespond && !h.manage
                ? 'btn btn-primary'
                : 'btn btn-secondary'
            }
            disabled={disabled}
            onClick={() => h.openDetails(survey)}
          >
            <ArrowRight size={16} />

            {status === 'active' && h.canRespond && !h.manage
              ? 'Otwórz formularz'
              : 'Szczegóły'}
          </button>
        </div>
      </div>
    </article>
  );
}

export default SurveyCard;

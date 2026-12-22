import { useState } from 'react';
import {
  CalendarPlus,
  CalendarDays,
  ArrowLeft,
  ArrowRight,
  Check,
  Save,
  Send,
  X,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import type { useEvents } from '../../hooks/useEvents';
import {
  EVENT_WIZARD_STEPS,
  normalizeEventAudience,
  validateEventAudience,
  type EventWizardStep,
} from '../../types/event';
import { EventForm } from './EventForm';
import { EventParticipants } from './EventParticipants';
import { EventSummary } from './EventSummary';
import './EventWizard.css';

interface EventWizardProps {
  h: ReturnType<typeof useEvents>;
}

function scrollToTop() {
  window.dispatchEvent(new Event('mdp:scroll-to-top'));
}

export function EventWizard({ h }: EventWizardProps) {
  const [confirmClose, setConfirmClose] = useState(false);

  const isEditing = h.mode === 'edit';

  const isPublished = h.editingEvent?.publicationStatus === 'published';

  const isCancelled = h.editingEvent?.publicationStatus === 'cancelled';

  const declarationsEnabled = h.form.declarationsEnabled === true;

  const audience = normalizeEventAudience(h.form.audience);

  const audienceError = validateEventAudience(audience);

  const totalSteps = EVENT_WIZARD_STEPS.length;

  const progress = Math.round((h.step / totalSteps) * 100);

  const heading =
    h.step === 1
      ? isEditing
        ? 'Edytowanie wydarzenia'
        : 'Dodawanie wydarzenia'
      : h.step === 2
      ? 'Wybieranie odbiorców'
      : 'Podsumowanie wydarzenia';

  const description =
    h.step === 1
      ? isEditing
        ? 'Zaktualizuj podstawowe informacje o wydarzeniu.'
        : 'Wprowadź podstawowe informacje o nowym wydarzeniu.'
      : h.step === 2
      ? 'Wybierz całą jednostkę, grupy druhów lub spersonalizowanych odbiorców.'
      : 'Sprawdź dane wydarzenia, odbiorców i ustawienia deklaracji przed zapisaniem.';

  const HeadingIcon = isEditing ? CalendarDays : CalendarPlus;

  const hasSavePermission = isEditing
    ? Boolean(h.editingEvent && h.canEditEvent(h.editingEvent))
    : h.canCreate;

  const requiresAudienceAccess = !isEditing || h.audienceChanged;

  const audienceAccessReady =
    !requiresAudienceAccess ||
    (h.canManageAudience &&
      h.canReadMembers &&
      !h.membersLoading &&
      !h.membersError);

  const canSave =
    h.step === 3 &&
    !h.saving &&
    !isCancelled &&
    Boolean(h.author) &&
    hasSavePermission &&
    audienceAccessReady &&
    !audienceError;

  const canPublish =
    isPublished ||
    (isEditing && h.editingEvent
      ? h.canPublishEvent(h.editingEvent)
      : h.canPublish);

  const canContinue =
    !h.saving &&
    !isCancelled &&
    hasSavePermission &&
    (h.step !== 2 || (audienceAccessReady && !audienceError));

  function handleClose() {
    if (h.saving) return;

    setConfirmClose(true);
  }

  function handleNext() {
    if (!canContinue) return;

    h.nextStep();
  }

  function handlePrevious() {
    if (h.saving || h.step <= 1) return;

    h.previousStep();
  }

  function handleGoToStep(step: EventWizardStep) {
    if (h.saving || step >= h.step) return;

    h.goToStep(step);
  }

  async function handleSaveDraft() {
    if (!canSave || isPublished || isCancelled) return;

    const success = await h.save('draft');

    if (success) {
      scrollToTop();
    }
  }

  async function handleSavePublished() {
    if (!canSave || !canPublish || isCancelled) return;

    const success = await h.save('published');

    if (success) {
      scrollToTop();
    }
  }

  function handleConfirmClose() {
    if (h.saving) return;

    setConfirmClose(false);
    h.closeWizard();
    scrollToTop();
  }

  return (
    <div className="event-wizard" aria-busy={h.saving}>
      <header className="event-wizard-header">
        <div className="event-wizard-heading">
          <div className="event-wizard-heading-icon">
            <HeadingIcon size={25} />
          </div>

          <div>
            <h1>{heading}</h1>

            <p>{description}</p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={h.saving}
          onClick={handleClose}
        >
          <X size={17} />
          Anuluj
        </button>
      </header>

      <div
        className="event-wizard-progress"
        aria-label="Etapy tworzenia wydarzenia"
      >
        {EVENT_WIZARD_STEPS.map((item, index) => {
          const completed = h.step > item.id;

          const current = h.step === item.id;

          return (
            <div
              className={[
                'event-wizard-progress-item',
                completed ? 'completed' : '',
                current ? 'current' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              key={item.id}
            >
              <button
                type="button"
                className="event-wizard-step"
                disabled={!completed || h.saving}
                aria-current={current ? 'step' : undefined}
                onClick={() => handleGoToStep(item.id as EventWizardStep)}
              >
                <span className="event-wizard-step-number">
                  {completed ? <Check size={19} /> : item.id}
                </span>

                <span className="event-wizard-step-text">
                  <strong>{item.title}</strong>

                  <small>{item.description}</small>
                </span>
              </button>

              {index < totalSteps - 1 && (
                <div className="event-wizard-step-line" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      <div className="event-wizard-panel">
        <div className="event-wizard-panel-top">
          <span>
            KROK {h.step} Z {totalSteps}
          </span>

          <span>{progress}%</span>
        </div>

        <div
          className="event-wizard-progress-bar"
          role="progressbar"
          aria-label="Postęp kreatora wydarzenia"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div
            style={{
              width: `${progress}%`,
            }}
          />
        </div>

        <div className="event-wizard-content" key={h.step}>
          {h.step === 1 && (
            <EventForm
              value={h.form}
              onChange={h.updateForm}
              disabled={h.saving || isCancelled || !hasSavePermission}
            />
          )}

          {h.step === 2 && <EventParticipants h={h} />}

          {h.step === 3 && <EventSummary h={h} />}
        </div>

        {isCancelled && (
          <div className="event-wizard-error" role="alert">
            <AlertCircle size={18} />

            <span>
              Odwołanego wydarzenia nie można edytować ani ponownie publikować.
            </span>
          </div>
        )}

        {!hasSavePermission && !isCancelled && (
          <div className="event-wizard-error" role="alert">
            <AlertCircle size={18} />

            <span>Nie masz uprawnień do zapisania tego wydarzenia.</span>
          </div>
        )}

        {h.step >= 2 &&
          requiresAudienceAccess &&
          !h.membersLoading &&
          !h.formError &&
          (!h.canManageAudience ||
            !h.canReadMembers ||
            Boolean(h.membersError)) && (
            <div className="event-wizard-error" role="alert">
              <AlertCircle size={18} />

              <span>
                {h.membersError ||
                  'Nie masz wymaganych uprawnień do zarządzania odbiorcami wydarzenia.'}
              </span>
            </div>
          )}

        {h.step === 3 && audienceError && !h.formError && (
          <div className="event-wizard-error" role="alert">
            <AlertCircle size={18} />

            <span>{audienceError}</span>
          </div>
        )}

        {h.formError && (
          <div className="event-wizard-error" role="alert">
            <AlertCircle size={18} />

            <span>{h.formError}</span>
          </div>
        )}

        <footer className="event-wizard-footer">
          <div className="event-wizard-footer-left">
            {h.step > 1 ? (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.saving}
                onClick={handlePrevious}
              >
                <ArrowLeft size={17} />
                Wstecz
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={h.saving}
                onClick={handleClose}
              >
                <X size={17} />
                Anuluj
              </button>
            )}
          </div>

          <div className="event-wizard-footer-right">
            {h.step < totalSteps ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!canContinue}
                onClick={handleNext}
              >
                {h.step === 2 && requiresAudienceAccess && h.membersLoading ? (
                  <>
                    <Loader2 size={17} className="event-wizard-spinner" />
                    Wczytywanie odbiorców...
                  </>
                ) : (
                  <>
                    Dalej
                    <ArrowRight size={17} />
                  </>
                )}
              </button>
            ) : (
              <>
                {!isPublished && !isCancelled && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!canSave}
                    onClick={() => void handleSaveDraft()}
                  >
                    {h.saving ? (
                      <Loader2 size={17} className="event-wizard-spinner" />
                    ) : (
                      <Save size={17} />
                    )}

                    {h.saving ? 'Zapisywanie...' : 'Zapisz jako planowane'}
                  </button>
                )}

                {canPublish && !isCancelled && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!canSave}
                    onClick={() => void handleSavePublished()}
                  >
                    {h.saving ? (
                      <Loader2 size={17} className="event-wizard-spinner" />
                    ) : isPublished ? (
                      <Save size={17} />
                    ) : (
                      <Send size={17} />
                    )}

                    {h.saving
                      ? 'Zapisywanie...'
                      : isPublished
                      ? 'Zapisz zmiany'
                      : 'Zapisz i opublikuj'}
                  </button>
                )}
              </>
            )}
          </div>
        </footer>
      </div>

      {confirmClose && (
        <Dialog
          title="Anulować wprowadzanie danych?"
          tone="warning"
          confirmLabel="Odrzuć zmiany"
          onClose={() => {
            if (!h.saving) {
              setConfirmClose(false);
            }
          }}
          onConfirm={handleConfirmClose}
        >
          <p>
            Wszystkie niezapisane zmiany, w tym dane wydarzenia, wybrane grupy
            oraz spersonalizowani odbiorcy
            {declarationsEnabled
              ? ', a także ustawienia deklaracji udziału MDP'
              : ''}
            , zostaną utracone. Czy na pewno chcesz opuścić formularz?
          </p>
        </Dialog>
      )}
    </div>
  );
}

export default EventWizard;

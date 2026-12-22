import { useState } from 'react';
import {
  ClipboardCheck,
  ArrowLeft,
  ArrowRight,
  Check,
  Save,
  X,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { useAttendance } from '../../hooks/useAttendance';
import { AttendanceForm } from './AttendanceForm';
import { AttendanceParticipants } from './AttendanceParticipants';
import { AttendanceMarking } from './AttendanceMarking';
import { AttendanceSummary } from './AttendanceSummary';
import './AttendanceWizard.css';
import './AttendanceSteps.css';

type AttendanceWizardHook = ReturnType<typeof useAttendance>;

interface AttendanceWizardProps {
  h: AttendanceWizardHook;
  onCancel: () => void;
}

const WIZARD_STEPS = [
  {
    id: 1,
    title: 'Informacje o liście',
    shortTitle: 'Informacje',
  },
  {
    id: 2,
    title: 'Wybieranie uczestników',
    shortTitle: 'Uczestnicy',
  },
  {
    id: 3,
    title: 'Oznaczanie obecności',
    shortTitle: 'Obecności',
  },
  {
    id: 4,
    title: 'Podsumowanie',
    shortTitle: 'Podsumowanie',
  },
] as const;

const LAST_STEP = WIZARD_STEPS.length;

export function AttendanceWizard({ h, onCancel }: AttendanceWizardProps) {
  const [confirmSave, setConfirmSave] = useState(false);

  const [backward, setBackward] = useState(false);
  const editing = h.mode === 'edit';

  const isLastStep = h.step === LAST_STEP;

  const progress = Math.round((h.step / LAST_STEP) * 100);

  const canSave =
    isLastStep &&
    h.canSave &&
    !h.busy &&
    h.statistics.total > 0 &&
    h.statistics.unmarked === 0;

  const scrollToTop = () => {
    window.dispatchEvent(new Event('mdp:scroll-to-top'));
  };

  const handlePrevious = () => {
    if (h.busy || h.step <= 1) {
      return;
    }

    setConfirmSave(false);

    h.clearFormError();

    setBackward(true);
    h.previousStep();

    scrollToTop();
  };

  const handleNext = () => {
    if (h.busy || isLastStep) {
      return;
    }

    setConfirmSave(false);

    setBackward(false);
    h.nextStep();

    scrollToTop();
  };

  const handleStepClick = (step: number) => {
    if (h.busy || step < 1 || step >= h.step || step > LAST_STEP) {
      return;
    }

    setBackward(true);
    setConfirmSave(false);
    h.goToStep(step as typeof h.step);
    scrollToTop();
  };

  const handleRequestSave = () => {
    if (!canSave) {
      return;
    }

    setConfirmSave(true);
  };

  const handleCloseConfirmation = () => {
    if (h.busy) {
      return;
    }

    setConfirmSave(false);
  };

  const handleSave = async () => {
    if (!canSave) {
      return;
    }

    setConfirmSave(false);

    await h.save();

    scrollToTop();
  };

  const handleCancel = () => {
    if (h.busy) {
      return;
    }

    setConfirmSave(false);

    onCancel();
  };

  return (
    <div className="attendance-wizard" aria-busy={h.busy}>
      <section className="attendance-wizard-header">
        <nav
          className="attendance-wizard-steps"
          aria-label="Etapy tworzenia listy obecności"
        >
          {WIZARD_STEPS.map((item) => {
            const completed = item.id < h.step;

            const active = item.id === h.step;

            const clickable = completed && !h.busy;

            const className = [
              'attendance-wizard-step',
              active ? 'is-active' : '',
              completed ? 'is-completed' : '',
              clickable ? 'is-clickable' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={item.id}
                type="button"
                className={className}
                disabled={!clickable}
                aria-current={active ? 'step' : undefined}
                aria-label={`Etap ${item.id}: ${item.title}`}
                title={item.title}
                onClick={() => handleStepClick(item.id)}
              >
                <span className="attendance-wizard-step-number">
                  {completed ? <Check size={16} /> : item.id}
                </span>

                <span className="attendance-wizard-step-content">
                  <strong className="attendance-wizard-step-title">
                    {item.shortTitle}
                  </strong>
                </span>
              </button>
            );
          })}
        </nav>

        <div
          className="attendance-wizard-progress"
          role="progressbar"
          aria-label="Postęp kreatora listy obecności"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-valuetext={`Etap ${h.step} z ${LAST_STEP}`}
        >
          <div
            className="attendance-wizard-progress-fill"
            style={{
              width: `${progress}%`,
            }}
          />
        </div>
      </section>

      <section className="attendance-wizard-panel">
        <div
          key={h.step}
          className={
            'attendance-wizard-panel-content ' +
            (backward ? 'aw-back' : 'aw-next')
          }
        >
          {h.formError && (
            <div className="attendance-wizard-error" role="alert">
              <AlertCircle size={18} />

              <div className="attendance-wizard-error-content">
                <span>{h.formError}</span>
              </div>

              <button
                type="button"
                className="attendance-wizard-error-close"
                aria-label="Zamknij komunikat"
                onClick={h.clearFormError}
                disabled={h.busy}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {h.step === 1 && <AttendanceForm h={h} />}

          {h.step === 2 && <AttendanceParticipants h={h} />}

          {h.step === 3 && <AttendanceMarking h={h} />}

          {h.step === 4 && <AttendanceSummary h={h} />}
        </div>

        {h.stepError && !h.formError && h.step !== 4 && (
          <span className="aw-hint" role="status">
            {h.step === 1 && !h.form.name.trim()
              ? 'Podaj nazwę listy i sprawdź datę.'
              : h.step === 3 && h.statistics.unmarked
                ? 'Do oznaczenia: ' + h.statistics.unmarked
                : h.stepError}
          </span>
        )}
        <footer className="attendance-wizard-footer">
          <div className="attendance-wizard-footer-left">
            <button
              type="button"
              className="btn btn-secondary attendance-wizard-cancel"
              onClick={handleCancel}
              disabled={h.busy}
            >
              Anuluj
            </button>
          </div>

          <div className="attendance-wizard-footer-center">
            <span>
              Krok {h.step} z {LAST_STEP}
            </span>
          </div>

          <div className="attendance-wizard-footer-right">
            {h.step > 1 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handlePrevious}
                disabled={h.busy}
              >
                <ArrowLeft size={16} />
                Wstecz
              </button>
            )}

            {!isLastStep && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleNext}
                disabled={h.busy || !h.canContinue}
              >
                {h.step === 3 ? 'Podsumowanie' : 'Dalej'}

                <ArrowRight size={16} />
              </button>
            )}

            {isLastStep && (
              <button
                type="button"
                className="btn btn-success"
                onClick={handleRequestSave}
                disabled={!canSave}
              >
                {h.busy ? (
                  <Loader2 size={16} className="attendance-spinner" />
                ) : (
                  <Save size={16} />
                )}

                {h.busy
                  ? 'Zapisywanie...'
                  : editing
                    ? 'Zapisz zmiany'
                    : 'Zapisz listę obecności'}
              </button>
            )}
          </div>
        </footer>
      </section>

      {confirmSave && isLastStep && (
        <AttendanceSaveConfirmation
          h={h}
          editing={editing}
          onClose={handleCloseConfirmation}
          onConfirm={handleSave}
        />
      )}
    </div>
  );
}

interface AttendanceSaveConfirmationProps {
  h: AttendanceWizardHook;
  editing: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

function AttendanceSaveConfirmation({
  h,
  editing,
  onClose,
  onConfirm,
}: AttendanceSaveConfirmationProps) {
  return (
    <AttendanceConfirmationDialog
      title={editing ? 'Zapisać zmiany?' : 'Zapisać listę obecności?'}
      busy={h.busy}
      editing={editing}
      name={h.form.name}
      date={h.form.date}
      total={h.statistics.total}
      present={h.statistics.present}
      absent={h.statistics.absent}
      excused={h.statistics.excused}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

interface AttendanceConfirmationDialogProps {
  title: string;
  busy: boolean;
  editing: boolean;
  name: string;
  date: string;
  total: number;
  present: number;
  absent: number;
  excused: number;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

function AttendanceConfirmationDialog({
  title,
  busy,
  editing,
  name,
  date,
  total,
  present,
  absent,
  excused,
  onClose,
  onConfirm,
}: AttendanceConfirmationDialogProps) {
  const formattedDate = date ? date.split('-').reverse().join('.') : '—';

  return (
    <dialog
      className="attendance-wizard-confirmation-dialog"
      aria-labelledby="attendance-confirmation-title"
      ref={(element) => {
        if (element && !element.open) {
          element.showModal();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();

        if (!busy) {
          onClose();
        }
      }}
    >
      <div className="attendance-wizard-confirmation">
        <header className="attendance-wizard-confirmation-header">
          <div className="attendance-wizard-confirmation-icon">
            <ClipboardCheck size={24} />
          </div>

          <button
            type="button"
            className="attendance-wizard-confirmation-close"
            aria-label="Zamknij okno"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} />
          </button>

          <h2 id="attendance-confirmation-title">{title}</h2>

          <p>
            {editing
              ? 'Zmiany zostaną zapisane w istniejącej liście.'
              : 'Nowa lista obecności zostanie zapisana w systemie.'}
          </p>
        </header>

        <div className="attendance-wizard-confirmation-details">
          <div className="attendance-wizard-confirmation-field">
            <span>Nazwa listy</span>

            <strong>{name}</strong>
          </div>

          <div className="attendance-wizard-confirmation-field">
            <span>Data</span>

            <strong>{formattedDate}</strong>
          </div>

          <div className="attendance-wizard-confirmation-field">
            <span>Uczestnicy</span>

            <strong>{total}</strong>
          </div>
        </div>

        <div className="attendance-wizard-confirmation-statistics">
          <div className="attendance-wizard-confirmation-stat is-present">
            <strong>{present}</strong>

            <span>Obecni</span>
          </div>

          <div className="attendance-wizard-confirmation-stat is-absent">
            <strong>{absent}</strong>

            <span>Nieobecni</span>
          </div>

          <div className="attendance-wizard-confirmation-stat is-excused">
            <strong>{excused}</strong>

            <span>Usprawiedliwieni</span>
          </div>
        </div>

        <footer className="attendance-wizard-confirmation-footer">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={onClose}
            autoFocus
          >
            Anuluj
          </button>

          <button
            type="button"
            className="btn btn-success"
            disabled={busy}
            onClick={() => {
              void onConfirm();
            }}
          >
            {busy ? (
              <Loader2 size={16} className="attendance-spinner" />
            ) : (
              <Save size={16} />
            )}

            {busy
              ? 'Zapisywanie...'
              : editing
                ? 'Zapisz zmiany'
                : 'Zapisz listę'}
          </button>
        </footer>
      </div>
    </dialog>
  );
}

export default AttendanceWizard;

import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

import {
  PackageMinus,
  PackageCheck,
  ArrowLeftRight,
  ClipboardCheck,
  Package,
  UserRound,
  CalendarDays,
  AlertCircle,
  AlertTriangle,
  Info,
  Check,
  Save,
  X,
  Loader2,
} from 'lucide-react';

import type { UseEquipmentReturn } from '../../hooks/useEquipment';

import {
  type EquipmentAssignment,
  type EquipmentCondition,
  type EquipmentReturnFormValues,
  type EquipmentTransferFormValues,
  type EquipmentSettlementFormValues,
  type EquipmentSettlementEntry,
  type EquipmentSettlementAction,
  type EquipmentFormErrors,
  EQUIPMENT_CONDITION_OPTIONS,
  EQUIPMENT_CONDITION_LABELS,
  EQUIPMENT_SETTLEMENT_OPTIONS,
  EQUIPMENT_MEMBER_TYPE_LABELS,
  EQUIPMENT_LIMITS,
  createEquipmentReturnForm,
  createEquipmentTransferForm,
  createEquipmentSettlementForm,
  validateEquipmentReturnForm,
  validateEquipmentTransferForm,
  validateEquipmentSettlementForm,
  formatEquipmentQuantity,
  formatEquipmentDate,
  getEquipmentDate,
  isActiveEquipmentAssignment,
  isDamagedEquipmentCondition,
} from '../../types/equipment';

import './EquipmentReturn.css';

interface Props {
  h: UseEquipmentReturn;
}

interface AssignmentProps extends Props {
  assignment: EquipmentAssignment;
}

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  help?: string;
  children: ReactNode;
}

function Field({ label, required, error, help, children }: FieldProps) {
  return (
    <label className="equipment-return-field">
      <span className="equipment-return-field-label">
        {label}

        {required && <span className="equipment-return-required">*</span>}
      </span>

      {children}

      {help && <span className="equipment-return-field-help">{help}</span>}

      {error && <span className="equipment-return-field-error">{error}</span>}
    </label>
  );
}

function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  children: ReactNode;
}) {
  const Icon =
    tone === 'danger'
      ? AlertCircle
      : tone === 'warning'
      ? AlertTriangle
      : tone === 'success'
      ? Check
      : Info;

  return (
    <div
      className={`equipment-return-notice is-${tone}`}
      role={tone === 'danger' ? 'alert' : undefined}
    >
      <Icon size={19} />

      <div>
        {title && <strong>{title}</strong>}

        <div className="equipment-return-notice-text">{children}</div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="equipment-return-section">
      <h3>{title}</h3>

      <div className="equipment-return-section-content">{children}</div>
    </section>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="equipment-return-detail">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function AssignmentSummary({
  assignment,
}: {
  assignment: EquipmentAssignment;
}) {
  return (
    <div className="equipment-return-assignment">
      <div className="equipment-return-assignment-header">
        <div className="equipment-return-assignment-icon">
          <Package size={25} />
        </div>

        <div>
          <h3>{assignment.itemName}</h3>

          <p>{assignment.categoryName}</p>

          {(assignment.variantName || assignment.size) && (
            <span className="equipment-return-variant">
              {[assignment.variantName, assignment.size]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </div>
      </div>

      <div className="equipment-return-assignment-details">
        <Detail label="Posiadacz" value={assignment.memberName} />

        <Detail
          label="Aktualna ilość"
          value={formatEquipmentQuantity(assignment.quantity, assignment.unit)}
        />

        <Detail
          label="Data wydania"
          value={formatEquipmentDate(assignment.issueDate)}
        />

        <Detail
          label="Stan techniczny"
          value={EQUIPMENT_CONDITION_LABELS[assignment.condition]}
        />

        {assignment.serialNumber && (
          <Detail
            label="Numer identyfikacyjny"
            value={assignment.serialNumber}
          />
        )}
      </div>
    </div>
  );
}

function FormIntro({ mode }: { mode: 'return' | 'transfer' | 'settlement' }) {
  const config = {
    return: {
      icon: PackageMinus,
      title: 'Zwrot wyposażenia',
      description:
        'Zarejestruj zwrot całości lub części wyposażenia do jednostki.',
    },
    transfer: {
      icon: ArrowLeftRight,
      title: 'Przekazanie wyposażenia',
      description:
        'Przekaż wyposażenie innemu członkowi jednostki bez zwrotu do magazynu.',
    },
    settlement: {
      icon: ClipboardCheck,
      title: 'Rozliczenie wyposażenia',
      description:
        'Określ sposób rozliczenia wyposażenia pozostającego u członka jednostki.',
    },
  }[mode];

  const Icon = config.icon;

  return (
    <div className={`equipment-return-intro is-${mode}`}>
      <div className="equipment-return-intro-icon">
        <Icon size={25} />
      </div>

      <div>
        <h3>{config.title}</h3>
        <p>{config.description}</p>
      </div>
    </div>
  );
}

function FormActions({
  busy,
  disabled,
  label,
  onCancel,
}: {
  busy: boolean;
  disabled?: boolean;
  label: string;
  onCancel: () => void;
}) {
  return (
    <div className="equipment-return-actions">
      <button
        type="button"
        className="btn btn-secondary"
        onClick={onCancel}
        disabled={busy}
      >
        <X size={17} />
        Anuluj
      </button>

      <button
        type="submit"
        className="btn btn-primary"
        disabled={busy || disabled}
      >
        {busy ? (
          <Loader2 size={17} className="equipment-return-spin" />
        ) : (
          <Save size={17} />
        )}

        {busy ? 'Zapisywanie...' : label}
      </button>
    </div>
  );
}

function QuantityField({
  assignment,
  quantity,
  error,
  onChange,
}: {
  assignment: EquipmentAssignment;
  quantity: number;
  error?: string;
  onChange: (quantity: number) => void;
}) {
  return (
    <Field
      label="Ilość"
      required
      error={error}
      help={`Maksymalnie ${formatEquipmentQuantity(
        assignment.quantity,
        assignment.unit
      )}`}
    >
      <div className="equipment-return-quantity-input">
        <input
          type="number"
          min={1}
          max={assignment.quantity}
          step={1}
          value={Number.isFinite(quantity) ? quantity : ''}
          className={error ? 'is-invalid' : ''}
          onChange={(event) =>
            onChange(
              event.target.value === ''
                ? Number.NaN
                : Number(event.target.value)
            )
          }
        />

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onChange(assignment.quantity)}
        >
          Całość
        </button>
      </div>
    </Field>
  );
}

function ConditionField({
  value,
  error,
  onChange,
}: {
  value: EquipmentCondition;
  error?: string;
  onChange: (value: EquipmentCondition) => void;
}) {
  return (
    <Field label="Stan techniczny" required error={error}>
      <select
        value={value}
        className={error ? 'is-invalid' : ''}
        onChange={(event) => onChange(event.target.value as EquipmentCondition)}
      >
        {EQUIPMENT_CONDITION_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function NotesField({
  value,
  error,
  label = 'Uwagi',
  onChange,
}: {
  value: string;
  error?: string;
  label?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} error={error}>
      <textarea
        rows={4}
        value={value}
        maxLength={EQUIPMENT_LIMITS.notes}
        placeholder="Dodaj informacje dotyczące operacji..."
        className={error ? 'is-invalid' : ''}
        onChange={(event) => onChange(event.target.value)}
      />

      <span className="equipment-return-character-count">
        {value.length}/{EQUIPMENT_LIMITS.notes}
      </span>
    </Field>
  );
}

function ReturnForm({ h, assignment }: AssignmentProps) {
  const [values, setValues] = useState<EquipmentReturnFormValues>(() =>
    createEquipmentReturnForm(assignment)
  );

  const [errors, setErrors] = useState<EquipmentFormErrors>({});

  const [submitError, setSubmitError] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const [confirmed, setConfirmed] = useState(false);

  const busy = h.busy || submitting;

  const damaged = isDamagedEquipmentCondition(values.condition);

  const validQuantity =
    Number.isSafeInteger(values.quantity) &&
    values.quantity > 0 &&
    values.quantity <= assignment.quantity;

  const remaining = validQuantity
    ? assignment.quantity - values.quantity
    : assignment.quantity;

  const updateValues = (changes: Partial<EquipmentReturnFormValues>) => {
    setValues((current) => ({
      ...current,
      ...changes,
    }));

    setErrors((current) => {
      const next = { ...current };

      Object.keys(changes).forEach((key) => {
        delete next[key];
      });

      return next;
    });

    setConfirmed(false);
    setSubmitError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (
      busy ||
      !confirmed ||
      !h.canReturn ||
      !isActiveEquipmentAssignment(assignment)
    ) {
      return;
    }

    const payload = {
      ...values,
      notes: values.notes.trim(),
    };

    const validation = validateEquipmentReturnForm(payload, assignment);

    setErrors(validation.errors);

    if (!validation.valid) {
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      await h.submitReturn(payload);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Nie udało się zarejestrować zwrotu.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="equipment-return-form" onSubmit={handleSubmit} noValidate>
      <FormIntro mode="return" />

      <AssignmentSummary assignment={assignment} />

      <fieldset className="equipment-return-fieldset" disabled={busy}>
        <Section title="Informacje o zwrocie">
          <QuantityField
            assignment={assignment}
            quantity={values.quantity}
            error={errors.quantity}
            onChange={(quantity) => updateValues({ quantity })}
          />

          <ConditionField
            value={values.condition}
            error={errors.condition}
            onChange={(condition) => updateValues({ condition })}
          />

          <Field label="Data zwrotu" required error={errors.returnDate}>
            <input
              type="date"
              value={values.returnDate}
              min={assignment.issueDate}
              max={getEquipmentDate()}
              className={errors.returnDate ? 'is-invalid' : ''}
              onChange={(event) =>
                updateValues({
                  returnDate: event.target.value,
                })
              }
            />
          </Field>

          <NotesField
            label="Uwagi do zwrotu"
            value={values.notes}
            error={errors.notes}
            onChange={(notes) => updateValues({ notes })}
          />
        </Section>

        {validQuantity && (
          <Section title="Podsumowanie zwrotu">
            <div className="equipment-return-preview">
              <div>
                <span>Zwracane wyposażenie</span>

                <strong className="is-green">
                  {formatEquipmentQuantity(values.quantity, assignment.unit)}
                </strong>
              </div>

              <div>
                <span>Pozostanie u członka</span>

                <strong>
                  {formatEquipmentQuantity(remaining, assignment.unit)}
                </strong>
              </div>
            </div>

            <Detail
              label="Zmiana stanu ewidencyjnego"
              value={`+${formatEquipmentQuantity(
                values.quantity,
                assignment.unit
              )}`}
            />

            <Detail
              label="Zmiana dostępności w magazynie"
              value={
                damaged
                  ? formatEquipmentQuantity(0, assignment.unit)
                  : `+${formatEquipmentQuantity(
                      values.quantity,
                      assignment.unit
                    )}`
              }
            />

            <Detail
              label="Rodzaj zwrotu"
              value={remaining === 0 ? 'Całkowity' : 'Częściowy'}
            />
          </Section>
        )}

        {damaged ? (
          <Notice tone="warning" title="Wyposażenie uszkodzone">
            Zwrot zostanie zarejestrowany, ale wyposażenie nie zwiększy liczby
            przedmiotów dostępnych do ponownego wydania.
          </Notice>
        ) : (
          <Notice tone="info" title="Aktualizacja magazynu">
            Zwrócona ilość zwiększy stan ewidencyjny oraz ilość wyposażenia
            dostępnego w magazynie.
          </Notice>
        )}

        <label className="equipment-return-confirmation">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />

          <span>
            Potwierdzam faktyczny odbiór wyposażenia i poprawność wprowadzonych
            informacji.
          </span>
        </label>
      </fieldset>

      {Object.keys(errors).length > 0 && (
        <Notice tone="danger">{Object.values(errors).join(' ')}</Notice>
      )}

      {submitError && <Notice tone="danger">{submitError}</Notice>}

      <FormActions
        busy={busy}
        disabled={!confirmed || !validQuantity || !h.dataReady}
        label="Zarejestruj zwrot"
        onCancel={h.backToAssignment}
      />
    </form>
  );
}

function TransferForm({ h, assignment }: AssignmentProps) {
  const [values, setValues] = useState<EquipmentTransferFormValues>(() =>
    createEquipmentTransferForm(assignment)
  );

  const [errors, setErrors] = useState<EquipmentFormErrors>({});

  const [submitError, setSubmitError] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const [confirmed, setConfirmed] = useState(false);

  const busy = h.busy || submitting;

  const recipients = h.activeMembers
    .filter((member) => member.id !== assignment.memberId)
    .sort(
      (a, b) =>
        a.lastName.localeCompare(b.lastName, 'pl') ||
        a.firstName.localeCompare(b.firstName, 'pl')
    );

  const recipient = recipients.find(
    (member) => member.id === values.targetMemberId
  );

  const validQuantity =
    Number.isSafeInteger(values.quantity) &&
    values.quantity > 0 &&
    values.quantity <= assignment.quantity;

  const updateValues = (changes: Partial<EquipmentTransferFormValues>) => {
    setValues((current) => ({
      ...current,
      ...changes,
    }));

    setErrors((current) => {
      const next = { ...current };

      Object.keys(changes).forEach((key) => {
        delete next[key];
      });

      return next;
    });

    setConfirmed(false);
    setSubmitError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (
      busy ||
      !confirmed ||
      !h.canTransfer ||
      !isActiveEquipmentAssignment(assignment)
    ) {
      return;
    }

    const payload = {
      ...values,
      notes: values.notes.trim(),
    };

    const validation = validateEquipmentTransferForm(
      payload,
      assignment,
      h.members
    );

    setErrors(validation.errors);

    if (!validation.valid) {
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      await h.submitTransfer(payload);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Nie udało się przekazać wyposażenia.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="equipment-return-form" onSubmit={handleSubmit} noValidate>
      <FormIntro mode="transfer" />

      <AssignmentSummary assignment={assignment} />

      <fieldset className="equipment-return-fieldset" disabled={busy}>
        <Section title="Informacje o przekazaniu">
          <Field label="Nowy posiadacz" required error={errors.targetMemberId}>
            <select
              value={values.targetMemberId}
              className={errors.targetMemberId ? 'is-invalid' : ''}
              onChange={(event) =>
                updateValues({
                  targetMemberId: event.target.value,
                })
              }
            >
              <option value="">Wybierz członka jednostki</option>

              {recipients.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName ||
                    `${member.firstName} ${member.lastName}`}
                  {' — '}
                  {EQUIPMENT_MEMBER_TYPE_LABELS[member.accountType]}
                </option>
              ))}
            </select>
          </Field>

          {recipients.length === 0 && (
            <Notice tone="warning">
              Brak innych aktywnych członków, którym można przekazać
              wyposażenie.
            </Notice>
          )}

          <QuantityField
            assignment={assignment}
            quantity={values.quantity}
            error={errors.quantity}
            onChange={(quantity) => updateValues({ quantity })}
          />

          <Field label="Data przekazania" required error={errors.transferDate}>
            <input
              type="date"
              value={values.transferDate}
              min={assignment.issueDate}
              max={getEquipmentDate()}
              className={errors.transferDate ? 'is-invalid' : ''}
              onChange={(event) =>
                updateValues({
                  transferDate: event.target.value,
                })
              }
            />
          </Field>

          <NotesField
            label="Uwagi do przekazania"
            value={values.notes}
            error={errors.notes}
            onChange={(notes) => updateValues({ notes })}
          />
        </Section>

        {recipient && validQuantity && (
          <Section title="Podsumowanie przekazania">
            <div className="equipment-return-transfer-person">
              <div className="equipment-return-person-icon">
                <UserRound size={22} />
              </div>

              <div>
                <span>Przekazujący</span>
                <strong>{assignment.memberName}</strong>
              </div>
            </div>

            <div className="equipment-return-transfer-arrow">
              <ArrowLeftRight size={20} />

              <strong>
                {formatEquipmentQuantity(values.quantity, assignment.unit)}
              </strong>
            </div>

            <div className="equipment-return-transfer-person">
              <div className="equipment-return-person-icon is-green">
                <UserRound size={22} />
              </div>

              <div>
                <span>Odbierający</span>

                <strong>
                  {recipient.displayName ||
                    `${recipient.firstName} ${recipient.lastName}`}
                </strong>
              </div>
            </div>

            <Detail
              label="Pozostanie u przekazującego"
              value={formatEquipmentQuantity(
                assignment.quantity - values.quantity,
                assignment.unit
              )}
            />

            <Detail label="Zmiana stanu magazynowego" value="Bez zmian" />
          </Section>
        )}

        <Notice tone="info" title="Przekazanie bez zwrotu">
          Wyposażenie zmieni posiadacza. Stan ewidencyjny, dostępność magazynowa
          i łączna ilość wydanego wyposażenia pozostaną bez zmian.
        </Notice>

        <label className="equipment-return-confirmation">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />

          <span>
            Potwierdzam przekazanie wyposażenia wskazanemu członkowi jednostki.
          </span>
        </label>
      </fieldset>

      {Object.keys(errors).length > 0 && (
        <Notice tone="danger">{Object.values(errors).join(' ')}</Notice>
      )}

      {submitError && <Notice tone="danger">{submitError}</Notice>}

      <FormActions
        busy={busy}
        disabled={!confirmed || !recipient || !validQuantity || !h.dataReady}
        label="Przekaż wyposażenie"
        onCancel={h.backToAssignment}
      />
    </form>
  );
}

function SettlementEntry({
  h,
  assignment,
  entry,
  index,
  errors,
  onChange,
}: {
  h: UseEquipmentReturn;
  assignment: EquipmentAssignment;
  entry: EquipmentSettlementEntry;
  index: number;
  errors: EquipmentFormErrors;
  onChange: (changes: Partial<EquipmentSettlementEntry>) => void;
}) {
  const recipients = h.activeMembers.filter(
    (member) => member.id !== assignment.memberId
  );

  const explanations: Record<EquipmentSettlementAction, string> = {
    return:
      'Wyposażenie zostanie zwrócone do jednostki. Dostępność magazynowa zależy od jego stanu technicznego.',
    retain:
      'Wyposażenie pozostanie fizycznie u członka, ale zostanie rozliczone i wyłączone z aktywnych wydań.',
    lost: 'Wyposażenie zostanie oznaczone jako utracone. Nie zwiększy dostępności magazynowej.',
    pending:
      'Wyposażenie pozostanie przypisane do członka ze statusem oczekującego zwrotu.',
    transfer:
      'Wyposażenie zostanie przekazane innemu członkowi bez zmiany stanów magazynowych.',
  };

  const updateAction = (action: EquipmentSettlementAction) => {
    onChange({
      action,
      targetMemberId: '',
      quantity: action === 'pending' ? assignment.quantity : entry.quantity,
    });
  };

  return (
    <article className="equipment-return-settlement-entry">
      <div className="equipment-return-settlement-entry-header">
        <div className="equipment-return-settlement-entry-icon">
          <Package size={21} />
        </div>

        <div>
          <h4>{assignment.itemName}</h4>

          <p>
            {[assignment.variantName, assignment.size]
              .filter(Boolean)
              .join(' · ') || assignment.categoryName}
          </p>
        </div>

        <strong className="equipment-return-settlement-quantity">
          {formatEquipmentQuantity(assignment.quantity, assignment.unit)}
        </strong>
      </div>

      <div className="equipment-return-settlement-entry-content">
        <Field
          label="Sposób rozliczenia"
          required
          error={errors[`entries.${index}.action`]}
        >
          <select
            value={entry.action}
            onChange={(event) =>
              updateAction(event.target.value as EquipmentSettlementAction)
            }
          >
            {EQUIPMENT_SETTLEMENT_OPTIONS.filter((option) => {
              if (option.value === 'transfer') {
                return h.canTransfer;
              }

              if (option.value === 'return') {
                return h.canReturn;
              }

              return true;
            }).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        {entry.action === 'pending' ? (
          <Detail
            label="Ilość oczekująca na zwrot"
            value={formatEquipmentQuantity(
              assignment.quantity,
              assignment.unit
            )}
          />
        ) : (
          <QuantityField
            assignment={assignment}
            quantity={entry.quantity}
            error={errors[`entries.${index}.quantity`]}
            onChange={(quantity) => onChange({ quantity })}
          />
        )}

        {entry.action === 'return' && (
          <ConditionField
            value={entry.condition}
            error={errors[`entries.${index}.condition`]}
            onChange={(condition) => onChange({ condition })}
          />
        )}

        {entry.action === 'transfer' && (
          <Field
            label="Nowy posiadacz"
            required
            error={errors[`entries.${index}.targetMemberId`]}
          >
            <select
              value={entry.targetMemberId}
              onChange={(event) =>
                onChange({
                  targetMemberId: event.target.value,
                })
              }
            >
              <option value="">Wybierz członka jednostki</option>

              {recipients.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName ||
                    `${member.firstName} ${member.lastName}`}
                </option>
              ))}
            </select>
          </Field>
        )}

        <NotesField
          value={entry.notes}
          error={errors[`entries.${index}.notes`]}
          onChange={(notes) => onChange({ notes })}
        />

        <Notice
          tone={
            entry.action === 'lost' ||
            entry.action === 'retain' ||
            entry.action === 'pending'
              ? 'warning'
              : 'info'
          }
        >
          {explanations[entry.action]}
        </Notice>

        {entry.action !== 'pending' &&
          Number.isFinite(entry.quantity) &&
          entry.quantity > 0 &&
          entry.quantity < assignment.quantity && (
            <Notice tone="warning">
              Po tej operacji u członka pozostanie{' '}
              {formatEquipmentQuantity(
                assignment.quantity - entry.quantity,
                assignment.unit
              )}
              .
            </Notice>
          )}
      </div>
    </article>
  );
}

function SettlementForm({ h }: Props) {
  const member = h.selectedMember;

  const assignments = h.assignments.filter(
    (assignment) =>
      assignment.memberId === member?.id &&
      isActiveEquipmentAssignment(assignment)
  );

  const [values, setValues] = useState<EquipmentSettlementFormValues>(() =>
    createEquipmentSettlementForm(member?.id || '', assignments)
  );

  const [errors, setErrors] = useState<EquipmentFormErrors>({});

  const [submitError, setSubmitError] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const [confirmed, setConfirmed] = useState(false);

  const busy = h.busy || submitting;

  const latestIssueDate = assignments.reduce(
    (latest, assignment) =>
      assignment.issueDate > latest ? assignment.issueDate : latest,
    ''
  );

  const assignmentsChanged =
    assignments.length !== values.entries.length ||
    values.entries.some(
      (entry) =>
        !assignments.some((assignment) => assignment.id === entry.assignmentId)
    );

  const updateEntry = (
    assignmentId: string,
    changes: Partial<EquipmentSettlementEntry>
  ) => {
    setValues((current) => ({
      ...current,
      entries: current.entries.map((entry) =>
        entry.assignmentId === assignmentId ? { ...entry, ...changes } : entry
      ),
    }));

    setErrors({});
    setConfirmed(false);
    setSubmitError('');
  };

  const applyActionToAll = (action: EquipmentSettlementAction) => {
    setValues((current) => ({
      ...current,
      entries: current.entries.map((entry) => {
        const assignment = assignments.find(
          (item) => item.id === entry.assignmentId
        );

        return {
          ...entry,
          action,
          targetMemberId: '',
          quantity: assignment?.quantity || entry.quantity,
        };
      }),
    }));

    setErrors({});
    setConfirmed(false);
    setSubmitError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (
      busy ||
      !confirmed ||
      !member ||
      !h.canSettle ||
      assignmentsChanged ||
      values.entries.length === 0
    ) {
      return;
    }

    const payload = {
      ...values,
      entries: values.entries.map((entry) => ({
        ...entry,
        notes: entry.notes.trim(),
      })),
    };

    const validation = validateEquipmentSettlementForm(
      payload,
      h.assignments,
      h.members
    );

    const nextErrors = {
      ...validation.errors,
    };

    payload.entries.forEach((entry, index) => {
      const assignment = assignments.find(
        (item) => item.id === entry.assignmentId
      );

      if (entry.action === 'return' && !h.canReturn) {
        nextErrors[`entries.${index}.action`] =
          'Brak uprawnień do zwrotu wyposażenia.';
      }

      if (entry.action === 'transfer' && !h.canTransfer) {
        nextErrors[`entries.${index}.action`] =
          'Brak uprawnień do przekazywania wyposażenia.';
      }

      if (
        entry.action === 'pending' &&
        assignment &&
        entry.quantity !== assignment.quantity
      ) {
        nextErrors[`entries.${index}.quantity`] =
          'Oczekujący zwrot musi obejmować całą pozostałą ilość wydania.';
      }
    });

    setErrors(nextErrors);

    if (!validation.valid || Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      await h.submitSettlement(payload);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Nie udało się rozliczyć wyposażenia.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!member) {
    return <Notice tone="danger">Nie wybrano członka jednostki.</Notice>;
  }

  return (
    <form className="equipment-return-form" onSubmit={handleSubmit} noValidate>
      <FormIntro mode="settlement" />

      <div className="equipment-return-member">
        <div className="equipment-return-member-avatar">
          {member.photoURL ? (
            <img src={member.photoURL} alt="" />
          ) : (
            <UserRound size={29} />
          )}
        </div>

        <div>
          <h3>
            {member.displayName || `${member.firstName} ${member.lastName}`}
          </h3>

          <p>{EQUIPMENT_MEMBER_TYPE_LABELS[member.accountType]}</p>
        </div>
      </div>

      {assignments.length === 0 ? (
        <>
          <div className="equipment-return-empty">
            <PackageCheck size={42} />

            <h3>Brak wyposażenia do rozliczenia</h3>

            <p>Członek nie posiada aktywnych wydań wyposażenia.</p>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.backToMember}
            disabled={busy}
          >
            Wróć do karty członka
          </button>
        </>
      ) : (
        <>
          <fieldset className="equipment-return-fieldset" disabled={busy}>
            <Section title="Informacje o rozliczeniu">
              <Field label="Data rozliczenia" required error={errors.date}>
                <input
                  type="date"
                  value={values.date}
                  min={latestIssueDate || undefined}
                  max={getEquipmentDate()}
                  onChange={(event) => {
                    setValues((current) => ({
                      ...current,
                      date: event.target.value,
                    }));

                    setErrors({});
                    setConfirmed(false);
                  }}
                />
              </Field>

              <div className="equipment-return-bulk-actions">
                <span>Ustaw dla wszystkich pozycji</span>

                <div>
                  {h.canReturn && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => applyActionToAll('return')}
                    >
                      <PackageMinus size={16} />
                      Zwrot
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => applyActionToAll('pending')}
                  >
                    <CalendarDays size={16} />
                    Oczekuje na zwrot
                  </button>
                </div>
              </div>
            </Section>

            <Notice tone="info" title="Rozliczenie poszczególnych przedmiotów">
              Dla każdego wydania wybierz odpowiednią operację. Rozliczenie
              wyposażenia nie zmienia statusu konta członka jednostki.
            </Notice>

            <div className="equipment-return-settlement-list">
              {values.entries.map((entry, index) => {
                const assignment = assignments.find(
                  (item) => item.id === entry.assignmentId
                );

                if (!assignment) {
                  return null;
                }

                return (
                  <SettlementEntry
                    key={entry.assignmentId}
                    h={h}
                    assignment={assignment}
                    entry={entry}
                    index={index}
                    errors={errors}
                    onChange={(changes) =>
                      updateEntry(entry.assignmentId, changes)
                    }
                  />
                );
              })}
            </div>

            <Notice tone="warning" title="Potwierdzenie rozliczenia">
              Zapisane operacje wpłyną na ewidencję wyposażenia i zostaną
              zapisane w historii. Pozycje oczekujące na zwrot nadal pozostaną
              przypisane do członka.
            </Notice>

            <label className="equipment-return-confirmation">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />

              <span>
                Potwierdzam poprawność wszystkich wybranych sposobów rozliczenia
                wyposażenia.
              </span>
            </label>
          </fieldset>

          {assignmentsChanged && (
            <Notice tone="warning">
              Lista aktywnych wydań zmieniła się podczas rozliczania. Wróć do
              karty członka i otwórz rozliczenie ponownie.
            </Notice>
          )}

          {Object.keys(errors).length > 0 && (
            <Notice tone="danger">{Object.values(errors).join(' ')}</Notice>
          )}

          {submitError && <Notice tone="danger">{submitError}</Notice>}

          <FormActions
            busy={busy}
            disabled={!confirmed || assignmentsChanged || !h.dataReady}
            label="Zapisz rozliczenie"
            onCancel={h.backToMember}
          />
        </>
      )}
    </form>
  );
}

export default function EquipmentReturn({ h }: Props) {
  if (h.panelMode === 'settlement') {
    if (!h.canSettle || !h.selectedMember) {
      return (
        <Notice tone="danger">Rozliczenie wyposażenia jest niedostępne.</Notice>
      );
    }

    return <SettlementForm key={h.selectedMember.id} h={h} />;
  }

  const assignment = h.selectedAssignment;

  if (!assignment || !isActiveEquipmentAssignment(assignment)) {
    return (
      <div className="equipment-return-empty">
        <AlertCircle size={38} />

        <h3>Operacja niedostępna</h3>

        <p>Nie znaleziono aktywnego wydania wyposażenia.</p>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={h.closePanel}
        >
          Zamknij
        </button>
      </div>
    );
  }

  if (h.panelMode === 'return' && h.canReturn) {
    return (
      <ReturnForm
        key={`return-${assignment.id}`}
        h={h}
        assignment={assignment}
      />
    );
  }

  if (h.panelMode === 'transfer' && h.canTransfer) {
    return (
      <TransferForm
        key={`transfer-${assignment.id}`}
        h={h}
        assignment={assignment}
      />
    );
  }

  return (
    <Notice tone="danger">
      Nie posiadasz uprawnień do wykonania tej operacji.
    </Notice>
  );
}

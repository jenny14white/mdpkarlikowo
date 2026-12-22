import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { AlertCircle, Save, X, Loader2 } from 'lucide-react';
import type { UseEquipmentReturn } from '../../hooks/useEquipment';
import {
  EQUIPMENT_LIMITS,
  warehouseRows,
  stockSize,
  EQUIPMENT_UNIT_OPTIONS,
  EQUIPMENT_CONDITION_OPTIONS,
  getEquipmentDate,
  type EquipmentEditAssignmentValues,
} from '../../types/equipment';
import './Equipment.css';

interface Props {
  h: UseEquipmentReturn;
}

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="equipment-form-group">
      <span className="equipment-form-label">
        {label}
        {required && <span className="equipment-form-required"> *</span>}
      </span>
      {children}
      {error && <span className="equipment-form-error">{error}</span>}
    </label>
  );
}

export default function EquipmentAssignForm({ h }: Props) {
  const suggestionsId = useId();
  const editing = h.panelMode === 'editAssignment';
  const values = editing ? h.editAssignmentForm : h.assignForm;
  const [manual, setManual] = useState(false);
  const warehouse = !editing && !manual;
  const options = h.stock
    .filter((item) => item.status === 'active')
    .map((item) => warehouseRows([item])[0])
    .filter((row) => row.total > 0);
  const selected = options.find((row) => row.id === h.assignForm.stockItemId);
  const available = selected?.sizes.get(values.size) ?? 0;
  const limit = Math.min(
    EQUIPMENT_LIMITS.quantity,
    h.stock
      .find((item) => item.id === selected?.id)
      ?.variants.filter(
        (v) => v.unit === 'piece' && stockSize(v.size) === values.size,
      )
      .map((v) => v.availableQuantity)
      .sort((a, b) => b - a)
      .slice(0, 4)
      .reduce((sum, n) => sum + n, 0) ?? 0,
  );
  const invalidStock =
    warehouse &&
    (!selected ||
      !available ||
      values.quantity > limit ||
      h.stockLoading ||
      !!h.stockError);
  const errors = h.formErrors;
  const allowed = editing
    ? h.canEdit && Boolean(h.selectedAssignment)
    : h.canAssign;
  const disabled = h.busy || !h.dataReady || !allowed;
  const update = (changes: Partial<EquipmentEditAssignmentValues>) => {
    if (editing) h.updateEditAssignmentForm(changes);
    else h.updateAssignForm(changes);
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || invalidStock) return;
    if (editing) await h.saveEditAssignment();
    else await h.saveAssign();
  };
  if (!allowed)
    return (
      <div className="equipment-inline-info">
        <AlertCircle size={18} /> Formularz jest niedostępny.
      </div>
    );
  return (
    <form className="equipment-form" onSubmit={submit} noValidate>
      {editing && (
        <div className="equipment-inline-info">
          {h.selectedAssignment?.memberName}
        </div>
      )}
      {!editing && (
        <Field label="Źródło wyposażenia">
          <select
            className="equipment-select"
            disabled={disabled}
            value={manual ? 'manual' : 'warehouse'}
            onChange={(event) => {
              setManual(event.target.value === 'manual');
              h.updateAssignForm({
                stockItemId: undefined,
                itemName: '',
                size: '',
                quantity: 1,
                unit: 'piece',
              });
            }}
          >
            <option value="warehouse">Wydanie z magazynu</option>
            <option value="manual">Wpis ręczny poza magazynem</option>
          </select>
        </Field>
      )}
      {warehouse ? (
        <>
          <Field
            label="Wyposażenie z magazynu"
            required
            error={errors.itemName}
          >
            <select
              className="equipment-select"
              value={selected?.id ?? ''}
              disabled={disabled || h.stockLoading || !!h.stockError}
              onChange={(event) => {
                const row = options.find((r) => r.id === event.target.value);
                h.updateAssignForm({
                  stockItemId: row?.id,
                  itemName: row?.name ?? '',
                  size: '',
                  quantity: 1,
                  unit: 'piece',
                });
              }}
            >
              <option value="">Wybierz wyposażenie</option>
              {options.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name} · {row.total} szt.
                </option>
              ))}
            </select>
            {(h.stockLoading || h.stockError || !options.length) && (
              <span className="equipment-form-help">
                {h.stockError ||
                  (h.stockLoading
                    ? 'Ładowanie magazynu…'
                    : 'Brak dostępnych sztuk w magazynie.')}
              </span>
            )}
          </Field>
          <Field label="Rozmiar" required error={errors.size}>
            <select
              className="equipment-select"
              disabled={disabled || !selected}
              value={available ? values.size : ''}
              onChange={(event) =>
                update({ size: event.target.value, quantity: 1 })
              }
            >
              <option value="">Wybierz rozmiar</option>
              {selected &&
                [...selected.sizes]
                  .filter(([, n]) => n > 0)
                  .map(([size, n]) => (
                    <option key={size} value={size}>
                      {size} · {n} szt.
                    </option>
                  ))}
            </select>
            {values.size && (
              <span className="equipment-form-help" role="status">
                {values.quantity > available ? 'Za mało sztuk. ' : ''}Dostępne:{' '}
                {available} szt.{' '}
                {limit < available &&
                  'Jednorazowo do ' +
                    limit +
                    ' szt. Większą ilość podziel na kilka wydań. '}
                {values.quantity > 0 &&
                  values.quantity <= limit &&
                  'Po wydaniu: ' + (available - values.quantity) + ' szt.'}
              </span>
            )}
          </Field>
        </>
      ) : (
        <>
          {' '}
          <Field label="Nazwa wyposażenia" required error={errors.itemName}>
            <input
              className="equipment-input"
              value={values.itemName}
              list={suggestionsId}
              maxLength={EQUIPMENT_LIMITS.name}
              placeholder="Np. hełm, rękawice, mundur"
              disabled={disabled}
              onChange={(event) => update({ itemName: event.target.value })}
            />
            <datalist id={suggestionsId}>
              {h.itemNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <span className="equipment-form-help">
              Wpisz nową nazwę lub wybierz podpowiedź.
            </span>
          </Field>
          {!editing && (
            <span className="equipment-form-help">
              Wpis ręczny nie zmienia stanu magazynu.
            </span>
          )}
        </>
      )}
      <div className="equipment-form-row">
        <Field label="Ilość" required error={errors.quantity}>
          <input
            className="equipment-input"
            type="number"
            min={1}
            max={warehouse ? limit : EQUIPMENT_LIMITS.quantity}
            step={1}
            value={Number.isFinite(values.quantity) ? values.quantity : ''}
            disabled={disabled}
            onChange={(event) =>
              update({
                quantity:
                  event.target.value === ''
                    ? Number.NaN
                    : Number(event.target.value),
              })
            }
          />
        </Field>
        <Field label="Jednostka" required error={errors.unit}>
          <select
            className="equipment-select"
            value={values.unit}
            disabled={disabled || warehouse}
            onChange={(event) =>
              update({
                unit: event.target
                  .value as EquipmentEditAssignmentValues['unit'],
              })
            }
          >
            {EQUIPMENT_UNIT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {!warehouse && (
        <Field label="Rozmiar" error={errors.size}>
          <input
            className="equipment-input"
            value={values.size}
            maxLength={EQUIPMENT_LIMITS.size}
            placeholder="Opcjonalnie, np. M, 42"
            disabled={disabled}
            onChange={(event) => update({ size: event.target.value })}
          />
        </Field>
      )}
      <div className="equipment-form-row">
        <Field label="Stan techniczny" required error={errors.condition}>
          <select
            className="equipment-select"
            value={values.condition}
            disabled={disabled}
            onChange={(event) =>
              update({
                condition: event.target
                  .value as EquipmentEditAssignmentValues['condition'],
              })
            }
          >
            {EQUIPMENT_CONDITION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Data wydania" required error={errors.issueDate}>
          <input
            className="equipment-input"
            type="date"
            value={values.issueDate}
            max={getEquipmentDate()}
            disabled={disabled}
            onChange={(event) => update({ issueDate: event.target.value })}
          />
        </Field>
      </div>
      <Field label="Uwagi" error={errors.notes}>
        <textarea
          className="equipment-textarea"
          rows={4}
          value={values.notes}
          maxLength={EQUIPMENT_LIMITS.notes}
          placeholder="Opcjonalne informacje"
          disabled={disabled}
          onChange={(event) => update({ notes: event.target.value })}
        />
        <span className="equipment-form-help">
          {values.notes.length}/{EQUIPMENT_LIMITS.notes}
        </span>
      </Field>
      {h.formError && (
        <div className="equipment-form-error" role="alert">
          <AlertCircle size={16} /> {h.formError}
        </div>
      )}
      <div className="equipment-form-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={h.busy}
          onClick={h.closePanel}
        >
          <X size={17} /> Anuluj
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={disabled || invalidStock}
        >
          {h.busy ? (
            <Loader2 size={17} className="equipment-spin" />
          ) : (
            <Save size={17} />
          )}
          {h.busy
            ? 'Zapisywanie...'
            : editing
              ? 'Zapisz zmiany'
              : warehouse
                ? 'Wydaj z magazynu'
                : 'Dodaj wyposażenie'}
        </button>
      </div>
    </form>
  );
}

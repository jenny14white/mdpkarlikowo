import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  LockKeyhole,
  Palette,
  Info,
  Save,
  X,
  Plus,
  Pencil,
  Eye,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';

import RoleBadge from './RoleBadge';
import PermissionSelector from './PermissionSelector';

import { PERMISSIONS, normalizePermissions } from '../config/permissions';

import {
  ROLE_COLORS,
  isProtectedRole,
  ROLE_STATUS_LABELS,
  ROLE_TYPE_LABELS,
} from '../services/rolesService';

import type { Role, CreateRoleInput, UpdateRoleInput } from '../types/role';

import type { Permission, PermissionList } from '../types/permission';

import './RoleForm.css';

export type RoleFormMode = 'create' | 'edit' | 'view';

export type RoleFormValues = {
  name: string;
  description: string;
  color: string;
  priority: number;
  permissions: PermissionList;
};

export type RoleFormProps = {
  mode?: RoleFormMode;
  role?: Role | null;
  submitting?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string | null;
  allowedPermissions?: readonly Permission[];
  canGrantPermission?: (permission: Permission) => boolean;
  onSubmit?: (values: RoleFormValues) => Promise<void> | void;
  onCancel?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onClearError?: () => void;
  className?: string;
};

type RoleFormErrors = Partial<Record<keyof RoleFormValues, string>>;

const DEFAULT_COLOR = '#3b82f6';

const DEFAULT_VALUES: RoleFormValues = {
  name: '',
  description: '',
  color: DEFAULT_COLOR,
  priority: 0,
  permissions: [],
};

const MODE_CONFIG = {
  create: {
    title: 'Utwórz nową rolę',
    description: 'Zdefiniuj rolę oraz zakres dostępu do systemu.',
    submitLabel: 'Utwórz rolę',
    icon: Plus,
  },
  edit: {
    title: 'Edytuj rolę',
    description: 'Zmień informacje oraz uprawnienia istniejącej roli.',
    submitLabel: 'Zapisz zmiany',
    icon: Pencil,
  },
  view: {
    title: 'Szczegóły roli',
    description: 'Przeglądaj informacje oraz przypisane uprawnienia.',
    submitLabel: '',
    icon: Eye,
  },
} as const;

function getInitialValues(role?: Role | null): RoleFormValues {
  if (!role) {
    return {
      ...DEFAULT_VALUES,
      permissions: [],
    };
  }

  return {
    name: role.name,
    description: role.description,
    color: role.color,
    priority: role.priority,
    permissions: normalizePermissions(role.permissions),
  };
}

function isValidColor(color: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(color.trim());
}

function normalizeColor(color: string): string {
  return isValidColor(color) ? color.trim().toLowerCase() : DEFAULT_COLOR;
}

function normalizeValues(values: RoleFormValues): RoleFormValues {
  return {
    name: values.name.trim(),
    description: values.description.trim(),
    color: values.color.trim().toLowerCase(),
    priority: values.priority,
    permissions: normalizePermissions(values.permissions).sort(),
  };
}

function areValuesEqual(
  first: RoleFormValues,
  second: RoleFormValues
): boolean {
  return (
    JSON.stringify(normalizeValues(first)) ===
    JSON.stringify(normalizeValues(second))
  );
}

function arePermissionsEqual(
  first: readonly Permission[],
  second: readonly Permission[]
): boolean {
  return (
    JSON.stringify(normalizePermissions(first).sort()) ===
    JSON.stringify(normalizePermissions(second).sort())
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Nie udało się zapisać roli.';
}

export function toCreateRoleInput(values: RoleFormValues): CreateRoleInput {
  return normalizeValues(values);
}

export function toUpdateRoleInput(
  role: Role,
  values: RoleFormValues
): UpdateRoleInput {
  const initial = normalizeValues(getInitialValues(role));

  const current = normalizeValues(values);

  const changes: UpdateRoleInput = {};

  if (current.name !== initial.name) {
    changes.name = current.name;
  }

  if (current.description !== initial.description) {
    changes.description = current.description;
  }

  if (current.color !== initial.color) {
    changes.color = current.color;
  }

  if (current.priority !== initial.priority) {
    changes.priority = current.priority;
  }

  if (!arePermissionsEqual(current.permissions, initial.permissions)) {
    changes.permissions = current.permissions;
  }

  return changes;
}

export function RoleForm({
  mode = 'create',
  role = null,
  submitting = false,
  disabled = false,
  readOnly = false,
  error = null,
  allowedPermissions,
  canGrantPermission,
  onSubmit,
  onCancel,
  onDirtyChange,
  onClearError,
  className = '',
}: RoleFormProps) {
  const formId = useId();

  const nameRef = useRef<HTMLInputElement>(null);

  const colorRef = useRef<HTMLInputElement>(null);

  const priorityRef = useRef<HTMLInputElement>(null);

  const submittingRef = useRef(false);

  const mountedRef = useRef(true);

  const formVersionRef = useRef(0);

  const initialValues = useMemo(() => getInitialValues(role), [role]);

  const [baseline, setBaseline] = useState<RoleFormValues>(() =>
    getInitialValues(role)
  );

  const [values, setValues] = useState<RoleFormValues>(() =>
    getInitialValues(role)
  );

  const [errors, setErrors] = useState<RoleFormErrors>({});

  const [localError, setLocalError] = useState<string | null>(null);

  const [localSubmitting, setLocalSubmitting] = useState(false);

  const [confirmCancel, setConfirmCancel] = useState(false);

  const [confirmReset, setConfirmReset] = useState(false);

  const roleId = role?.id ?? null;

  const protectedRole = role !== null && isProtectedRole(role);

  const hasFullAccess = values.permissions.includes(PERMISSIONS.ALL);

  const invalidMode = mode !== 'create' && !role;

  const isReadOnly =
    readOnly ||
    mode === 'view' ||
    protectedRole ||
    hasFullAccess ||
    invalidMode ||
    !onSubmit;

  const isSubmitting = submitting || localSubmitting;

  const isLocked = disabled || isReadOnly || isSubmitting;

  const isDirty = useMemo(
    () => !areValuesEqual(values, baseline),
    [values, baseline]
  );

  const hasExternalChanges =
    mode === 'edit' && isDirty && !areValuesEqual(initialValues, baseline);

  const currentError = localError || error;

  const effectiveMode: RoleFormMode = isReadOnly ? 'view' : mode;

  const config = MODE_CONFIG[effectiveMode];

  const HeaderIcon = config.icon;

  const previewColor = normalizeColor(values.color);

  const previewRole = {
    id: role?.id ?? 'preview',
    name: values.name.trim() || 'Nazwa roli',
    color: previewColor,
    status: role?.status ?? 'active',
    type: role?.type ?? 'custom',
    protected: protectedRole,
  } as const;

  const allowedSet = useMemo(
    () =>
      allowedPermissions === undefined
        ? null
        : new Set(normalizePermissions(allowedPermissions)),
    [allowedPermissions]
  );

  const permissionsChanged = !arePermissionsEqual(
    values.permissions,
    baseline.permissions
  );

  const canSave =
    !isLocked && !hasExternalChanges && (mode === 'create' || isDirty);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      formVersionRef.current += 1;
    };
  }, []);

  useEffect(() => {
    formVersionRef.current += 1;

    const nextValues = getInitialValues(role);

    setValues(nextValues);
    setBaseline(nextValues);
    setErrors({});
    setLocalError(null);
    setConfirmCancel(false);
    setConfirmReset(false);
    setLocalSubmitting(false);

    submittingRef.current = false;
  }, [roleId, mode]);

  useEffect(() => {
    if (!isDirty && !isSubmitting) {
      setValues(initialValues);
      setBaseline(initialValues);
    }
  }, [initialValues, isDirty, isSubmitting]);

  useEffect(() => {
    onDirtyChange?.(!isReadOnly && isDirty);
  }, [isDirty, isReadOnly, onDirtyChange]);

  useEffect(() => {
    if (!isDirty || isReadOnly) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty, isReadOnly]);

  function clearMessages() {
    setLocalError(null);
    onClearError?.();
  }

  function updateField<K extends keyof RoleFormValues>(
    field: K,
    value: RoleFormValues[K]
  ) {
    if (isLocked) {
      return;
    }

    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setConfirmCancel(false);
    setConfirmReset(false);

    clearMessages();
  }

  function isPermissionAllowed(permission: Permission): boolean {
    if (permission === PERMISSIONS.ALL) {
      return false;
    }

    const allowedByList =
      allowedSet === null ||
      allowedSet.has(PERMISSIONS.ALL) ||
      allowedSet.has(permission);

    const allowedByCallback =
      !canGrantPermission || canGrantPermission(permission);

    return allowedByList && allowedByCallback;
  }

  function handlePermissionsChange(permissions: PermissionList) {
    if (isLocked) {
      return;
    }

    const normalized = normalizePermissions(permissions);

    if (normalized.includes(PERMISSIONS.ALL)) {
      return;
    }

    const previousSet = new Set(values.permissions);

    const nextSet = new Set(normalized);

    const changedPermissions = [
      ...values.permissions.filter((permission) => !nextSet.has(permission)),
      ...normalized.filter((permission) => !previousSet.has(permission)),
    ];

    if (
      changedPermissions.some((permission) => !isPermissionAllowed(permission))
    ) {
      setErrors((previous) => ({
        ...previous,
        permissions: 'Nie możesz zmieniać wybranych uprawnień.',
      }));

      return;
    }

    updateField('permissions', normalized);
  }

  function validate(): boolean {
    const nextErrors: RoleFormErrors = {};

    const name = values.name.trim();

    const description = values.description.trim();

    if (name.length < 2) {
      nextErrors.name = 'Nazwa musi zawierać co najmniej 2 znaki.';
    } else if (name.length > 60) {
      nextErrors.name = 'Nazwa nie może przekraczać 60 znaków.';
    }

    if (description.length > 500) {
      nextErrors.description = 'Opis nie może przekraczać 500 znaków.';
    }

    if (!isValidColor(values.color)) {
      nextErrors.color = 'Wprowadź poprawny kolor HEX, np. #3b82f6.';
    }

    if (
      !Number.isInteger(values.priority) ||
      values.priority < 0 ||
      values.priority > 999
    ) {
      nextErrors.priority = 'Priorytet musi być liczbą całkowitą od 0 do 999.';
    }

    if (values.permissions.includes(PERMISSIONS.ALL)) {
      nextErrors.permissions =
        'Pełny dostęp jest zarezerwowany dla chronionej roli administratora.';
    }

    if (mode === 'create' || permissionsChanged) {
      if (
        values.permissions.some(
          (permission) => !isPermissionAllowed(permission)
        )
      ) {
        nextErrors.permissions =
          'Nie posiadasz uprawnień do nadania całego wybranego zakresu.';
      }
    }

    setErrors(nextErrors);

    if (nextErrors.name) {
      nameRef.current?.focus();
    } else if (nextErrors.color) {
      colorRef.current?.focus();
    } else if (nextErrors.priority) {
      priorityRef.current?.focus();
    }

    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSave || !onSubmit || submittingRef.current) {
      return;
    }

    clearMessages();

    setConfirmCancel(false);
    setConfirmReset(false);

    if (!validate()) {
      return;
    }

    const version = formVersionRef.current;

    const submittedValues = normalizeValues(values);

    submittingRef.current = true;

    setLocalSubmitting(true);

    try {
      await onSubmit(submittedValues);

      if (mountedRef.current && version === formVersionRef.current) {
        setBaseline(submittedValues);
        setValues(submittedValues);
        setErrors({});
      }
    } catch (submitError) {
      if (mountedRef.current && version === formVersionRef.current) {
        setLocalError(getErrorMessage(submitError));
      }
    } finally {
      if (mountedRef.current && version === formVersionRef.current) {
        submittingRef.current = false;
        setLocalSubmitting(false);
      }
    }
  }

  function handleReset() {
    if (isLocked) {
      return;
    }

    if (isDirty) {
      setConfirmReset(true);
      setConfirmCancel(false);
    }
  }

  function resetValues() {
    if (isLocked) {
      return;
    }

    setValues(initialValues);
    setBaseline(initialValues);
    setErrors({});
    setConfirmReset(false);
    setConfirmCancel(false);

    clearMessages();
  }

  function handleCancel() {
    if (isSubmitting) {
      return;
    }

    if (isDirty && !isReadOnly) {
      setConfirmCancel(true);
      setConfirmReset(false);

      return;
    }

    onCancel?.();
  }

  function confirmDiscard() {
    setConfirmCancel(false);
    onCancel?.();
  }

  const classes = [
    'role-form',
    `role-form--${effectiveMode}`,
    isReadOnly ? 'role-form--readonly' : '',
    isSubmitting ? 'role-form--submitting' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <form
      className={classes}
      onSubmit={handleSubmit}
      aria-labelledby={`${formId}-title`}
      aria-busy={isSubmitting}
      noValidate
    >
      <div className="role-form__header">
        <div className="role-form__heading">
          <div className="role-form__header-icon">
            <HeaderIcon size={24} aria-hidden="true" />
          </div>

          <div>
            <h2 id={`${formId}-title`} className="role-form__title">
              {config.title}
            </h2>

            <p className="role-form__subtitle">{config.description}</p>
          </div>
        </div>

        {onCancel && (
          <button
            type="button"
            className="role-form__close"
            disabled={isSubmitting}
            aria-label="Zamknij formularz"
            title="Zamknij formularz"
            onClick={handleCancel}
          >
            <X size={20} />
          </button>
        )}
      </div>

      {invalidMode && (
        <div
          className="role-form__notice role-form__notice--error"
          role="alert"
        >
          <AlertCircle size={19} />

          <div>
            <strong>Nie znaleziono roli</strong>

            <p>Wybierz istniejącą rolę, aby wyświetlić jej szczegóły.</p>
          </div>
        </div>
      )}

      {protectedRole && (
        <div className="role-form__notice role-form__notice--protected">
          <ShieldCheck size={21} />

          <div>
            <strong>Chroniona rola systemowa</strong>

            <p>
              Ta rola jest zabezpieczona przed edycją i usunięciem. Możesz
              przeglądać jej dane oraz zakres uprawnień.
            </p>
          </div>

          <LockKeyhole size={17} />
        </div>
      )}

      {currentError && (
        <div
          className="role-form__notice role-form__notice--error"
          role="alert"
        >
          <AlertCircle size={19} />

          <div>
            <strong>Nie udało się wykonać operacji</strong>

            <p>{currentError}</p>
          </div>

          <button
            type="button"
            className="role-form__notice-close"
            aria-label="Zamknij komunikat"
            onClick={clearMessages}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {hasExternalChanges && (
        <div
          className="role-form__notice role-form__notice--warning"
          role="alert"
        >
          <ShieldAlert size={19} />

          <div>
            <strong>Rola została zmieniona</strong>

            <p>
              Dane tej roli zmieniły się podczas edycji. Wczytaj aktualne dane
              przed zapisaniem.
            </p>

            <button
              type="button"
              className="role-form__inline-action"
              onClick={handleReset}
              disabled={isLocked}
            >
              <RotateCcw size={14} />
              Wczytaj aktualne dane
            </button>
          </div>
        </div>
      )}

      {!invalidMode && (
        <div className="role-form__body">
          <div className="role-form__section">
            <div className="role-form__section-header">
              <Shield size={19} />

              <div>
                <h3>Informacje podstawowe</h3>

                <p>Nazwa, opis i identyfikacja wizualna roli.</p>
              </div>
            </div>

            <div className="role-form__fields">
              <div className="role-form__field">
                <label htmlFor={`${formId}-name`} className="role-form__label">
                  Nazwa roli
                  {!isReadOnly && (
                    <span className="role-form__required">*</span>
                  )}
                </label>

                <input
                  ref={nameRef}
                  id={`${formId}-name`}
                  className={[
                    'role-form__input',
                    errors.name ? 'role-form__input--invalid' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  type="text"
                  value={values.name}
                  maxLength={60}
                  placeholder="Wprowadź nazwę roli"
                  disabled={disabled || isSubmitting}
                  readOnly={isReadOnly}
                  required={!isReadOnly}
                  autoComplete="off"
                  aria-invalid={!!errors.name}
                  aria-describedby={
                    errors.name ? `${formId}-name-error` : `${formId}-name-help`
                  }
                  onChange={(event) => updateField('name', event.target.value)}
                />

                <div className="role-form__field-meta">
                  <span id={`${formId}-name-help`} className="role-form__help">
                    Nazwa widoczna w systemie.
                  </span>

                  <span className="role-form__length">
                    {values.name.length}/60
                  </span>
                </div>

                {errors.name && (
                  <span
                    id={`${formId}-name-error`}
                    className="role-form__field-error"
                  >
                    <AlertCircle size={13} />
                    {errors.name}
                  </span>
                )}
              </div>

              <div className="role-form__field">
                <label
                  htmlFor={`${formId}-description`}
                  className="role-form__label"
                >
                  Opis roli
                  <span className="role-form__optional">Opcjonalnie</span>
                </label>

                <textarea
                  id={`${formId}-description`}
                  className={[
                    'role-form__textarea',
                    errors.description ? 'role-form__input--invalid' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  value={values.description}
                  maxLength={500}
                  rows={4}
                  placeholder="Opisz przeznaczenie tej roli..."
                  disabled={disabled || isSubmitting}
                  readOnly={isReadOnly}
                  aria-invalid={!!errors.description}
                  onChange={(event) =>
                    updateField('description', event.target.value)
                  }
                />

                <div className="role-form__field-meta">
                  <span className="role-form__help">
                    Krótki opis obowiązków i przeznaczenia roli.
                  </span>

                  <span className="role-form__length">
                    {values.description.length}
                    /500
                  </span>
                </div>

                {errors.description && (
                  <span className="role-form__field-error">
                    <AlertCircle size={13} />
                    {errors.description}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="role-form__section">
            <div className="role-form__section-header">
              <Palette size={19} />

              <div>
                <h3>Wygląd roli</h3>

                <p>Ustaw kolor oznaczenia wyświetlanego w aplikacji.</p>
              </div>
            </div>

            <div className="role-form__color-layout">
              <div className="role-form__color-settings">
                <div className="role-form__field">
                  <span className="role-form__label">Paleta kolorów</span>

                  <div
                    className="role-form__color-palette"
                    role="group"
                    aria-label="Paleta kolorów roli"
                  >
                    {ROLE_COLORS.map((color) => {
                      const selected =
                        values.color.toLowerCase() === color.toLowerCase();

                      return (
                        <button
                          key={color}
                          type="button"
                          className={[
                            'role-form__color-swatch',
                            selected ? 'role-form__color-swatch--selected' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          style={{
                            backgroundColor: color,
                          }}
                          disabled={isLocked}
                          title={color}
                          aria-label={`Wybierz kolor ${color}`}
                          aria-pressed={selected}
                          onClick={() => updateField('color', color)}
                        >
                          {selected && <CheckCircle2 size={17} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="role-form__field">
                  <label
                    htmlFor={`${formId}-color`}
                    className="role-form__label"
                  >
                    Własny kolor HEX
                  </label>

                  <div className="role-form__color-input-row">
                    <input
                      type="color"
                      className="role-form__native-color"
                      value={previewColor}
                      disabled={isLocked}
                      aria-label="Wybierz własny kolor"
                      onChange={(event) =>
                        updateField('color', event.target.value)
                      }
                    />

                    <input
                      ref={colorRef}
                      id={`${formId}-color`}
                      type="text"
                      className={[
                        'role-form__input',
                        'role-form__hex-input',
                        errors.color ? 'role-form__input--invalid' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      value={values.color}
                      maxLength={7}
                      placeholder="#3b82f6"
                      disabled={disabled || isSubmitting}
                      readOnly={isReadOnly}
                      spellCheck={false}
                      autoComplete="off"
                      aria-invalid={!!errors.color}
                      onChange={(event) =>
                        updateField('color', event.target.value)
                      }
                    />
                  </div>

                  {errors.color && (
                    <span className="role-form__field-error">
                      <AlertCircle size={13} />
                      {errors.color}
                    </span>
                  )}
                </div>
              </div>

              <div className="role-form__preview">
                <div className="role-form__preview-header">
                  <Eye size={16} />

                  <span>Podgląd na żywo</span>
                </div>

                <div className="role-form__preview-content">
                  <RoleBadge role={previewRole} size="lg" variant="soft" />

                  <RoleBadge role={previewRole} size="md" variant="outline" />

                  <RoleBadge role={previewRole} size="md" variant="solid" />
                </div>

                <p>Tak będzie wyglądało oznaczenie tej roli.</p>
              </div>
            </div>
          </div>

          <div className="role-form__section">
            <div className="role-form__section-header">
              <SlidersHorizontal size={19} />

              <div>
                <h3>Konfiguracja roli</h3>

                <p>Ustaw kolejność wyświetlania oraz sprawdź status roli.</p>
              </div>
            </div>

            <div className="role-form__configuration">
              <div className="role-form__field">
                <label
                  htmlFor={`${formId}-priority`}
                  className="role-form__label"
                >
                  Priorytet
                </label>

                <input
                  ref={priorityRef}
                  id={`${formId}-priority`}
                  type="number"
                  min={0}
                  max={protectedRole ? 1000 : 999}
                  step={1}
                  className={[
                    'role-form__input',
                    errors.priority ? 'role-form__input--invalid' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  value={Number.isNaN(values.priority) ? '' : values.priority}
                  disabled={disabled || isSubmitting}
                  readOnly={isReadOnly}
                  aria-invalid={!!errors.priority}
                  onChange={(event) =>
                    updateField(
                      'priority',
                      event.target.value === ''
                        ? Number.NaN
                        : event.target.valueAsNumber
                    )
                  }
                />

                <span className="role-form__help">
                  Wyższa wartość oznacza wcześniejszą pozycję na liście.
                </span>

                {errors.priority && (
                  <span className="role-form__field-error">
                    <AlertCircle size={13} />
                    {errors.priority}
                  </span>
                )}
              </div>

              <div className="role-form__field">
                <span className="role-form__label">Typ roli</span>

                <div className="role-form__readonly-value">
                  <Shield size={16} />

                  {ROLE_TYPE_LABELS[role?.type ?? 'custom']}
                </div>
              </div>

              <div className="role-form__field">
                <span className="role-form__label">Status roli</span>

                <div className="role-form__readonly-value">
                  <span
                    className={[
                      'role-form__status-dot',
                      `role-form__status-dot--${role?.status ?? 'active'}`,
                    ].join(' ')}
                  />

                  {ROLE_STATUS_LABELS[role?.status ?? 'active']}
                </div>
              </div>
            </div>

            <div className="role-form__info">
              <Info size={16} />

              <span>
                Priorytet wpływa wyłącznie na kolejność wyświetlania ról. Nie
                zwiększa zakresu uprawnień ani nie nadaje dostępu
                administracyjnego.
              </span>
            </div>
          </div>

          <div className="role-form__permissions">
            <PermissionSelector
              value={values.permissions}
              onChange={handlePermissionsChange}
              allowedPermissions={allowedPermissions}
              canGrantPermission={canGrantPermission}
              readOnly={isReadOnly}
              disabled={disabled || isSubmitting}
              showSearch
              showDescriptions
              showSensitiveWarning
              defaultExpanded={false}
              title="Uprawnienia roli"
              description="Określ, do których modułów i operacji będzie miała dostęp ta rola."
            />

            {errors.permissions && (
              <div
                className="role-form__notice role-form__notice--error"
                role="alert"
              >
                <AlertCircle size={18} />

                <div>
                  <strong>Nieprawidłowe uprawnienia</strong>

                  <p>{errors.permissions}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {confirmCancel && (
        <div className="role-form__confirmation" role="alert">
          <div className="role-form__confirmation-heading">
            <AlertCircle size={20} />

            <div>
              <strong>Odrzucić niezapisane zmiany?</strong>

              <p>
                Wprowadzone zmiany zostaną utracone po zamknięciu formularza.
              </p>
            </div>
          </div>

          <div className="role-form__confirmation-actions">
            <button
              type="button"
              className="role-form__button role-form__button--secondary"
              onClick={() => setConfirmCancel(false)}
            >
              Kontynuuj edycję
            </button>

            <button
              type="button"
              className="role-form__button role-form__button--danger"
              onClick={confirmDiscard}
            >
              Odrzuć zmiany
            </button>
          </div>
        </div>
      )}

      {confirmReset && (
        <div className="role-form__confirmation" role="alert">
          <div className="role-form__confirmation-heading">
            <RotateCcw size={20} />

            <div>
              <strong>Przywrócić aktualne dane?</strong>

              <p>Wszystkie niezapisane zmiany zostaną odrzucone.</p>
            </div>
          </div>

          <div className="role-form__confirmation-actions">
            <button
              type="button"
              className="role-form__button role-form__button--secondary"
              onClick={() => setConfirmReset(false)}
            >
              Anuluj
            </button>

            <button
              type="button"
              className="role-form__button role-form__button--danger"
              onClick={resetValues}
            >
              Przywróć dane
            </button>
          </div>
        </div>
      )}

      <div className="role-form__footer">
        <div className="role-form__footer-status" aria-live="polite">
          {isSubmitting ? (
            <>
              <LoaderCircle size={15} className="role-form__spinner" />

              <span>Zapisywanie danych...</span>
            </>
          ) : isReadOnly ? (
            <>
              <LockKeyhole size={15} />

              <span>Tryb tylko do odczytu</span>
            </>
          ) : isDirty ? (
            <>
              <span className="role-form__dirty-dot" />

              <span className="role-form__dirty-label">Niezapisane zmiany</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={15} />

              <span>
                {mode === 'create'
                  ? 'Formularz nowej roli'
                  : 'Brak niezapisanych zmian'}
              </span>
            </>
          )}
        </div>

        <div className="role-form__footer-actions">
          {!isReadOnly && mode === 'edit' && (
            <button
              type="button"
              className="role-form__button role-form__button--ghost"
              disabled={isLocked || !isDirty}
              onClick={handleReset}
            >
              <RotateCcw size={15} />
              Przywróć
            </button>
          )}

          {onCancel && (
            <button
              type="button"
              className="role-form__button role-form__button--secondary"
              disabled={isSubmitting}
              onClick={handleCancel}
            >
              {isReadOnly ? 'Zamknij' : 'Anuluj'}
            </button>
          )}

          {!isReadOnly && (
            <button
              type="submit"
              className="role-form__button role-form__button--primary"
              disabled={!canSave || confirmCancel || confirmReset}
            >
              {isSubmitting ? (
                <LoaderCircle size={17} className="role-form__spinner" />
              ) : mode === 'create' ? (
                <Plus size={17} />
              ) : (
                <Save size={17} />
              )}

              {isSubmitting ? 'Zapisywanie...' : config.submitLabel}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

export default RoleForm;

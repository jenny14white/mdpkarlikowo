import { useState, useRef, type FormEvent } from 'react';
import {
  UserRound,
  Users,
  ShieldCheck,
  Mail,
  CalendarDays,
  Save,
  ArrowLeft,
  AlertCircle,
  LoaderCircle,
  LockKeyhole,
} from 'lucide-react';
import { Dropdown } from './Dropdown';
import { Dialog } from './Dialog';
import PermissionSelector from './PermissionSelector';
import type { Role } from '../types/role';
import type {
  User,
  UserPrivateData,
  UserFormMode,
  UserFormValues,
  UserFormErrors,
  CreateUserInput,
  UpdateUserInput,
  CreatableUserAccountType,
} from '../types/user';
import {
  DEFAULT_USER_FORM_VALUES,
  USER_ACCOUNT_TYPE_OPTIONS,
  USER_ACCOUNT_TYPE_LABELS,
  calculateUserAge,
  isValidBirthDate,
  isMinor,
  normalizePolishPhoneNumber,
  formatPolishPhoneNumber,
  validateUserForm,
  toCreateUserInput,
  getUserGroup,
  isCreatableUserAccountType,
} from '../types/user';
import './UserForm.css';

export type UserFormProps = {
  mode?: UserFormMode;
  user?: User | null;
  privateData?: UserPrivateData | null;
  birthDate?: string | null;
  canEditBirthDate?: boolean;
  roles?: readonly Role[];
  submitting?: boolean;
  readOnly?: boolean;
  canAssignRoles?: boolean;
  canManagePermissions?: boolean;
  error?: string | null;
  onCreate?: (input: CreateUserInput) => Promise<unknown> | unknown;
  onUpdate?: (id: string, input: UpdateUserInput) => Promise<unknown> | unknown;
  onCancel?: () => void;
};

function initialValues(
  user: User | null,
  data: UserPrivateData | null
): UserFormValues {
  return {
    ...DEFAULT_USER_FORM_VALUES,
    accountType:
      user && isCreatableUserAccountType(user.accountType)
        ? user.accountType
        : 'mdp',
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    phoneNumber: formatPolishPhoneNumber(data?.phoneNumber ?? user?.phoneNumber)
      .replace(/^\+48\s*/, '')
      .replace('Nie podano', ''),
    birthDate: data?.birthDate ?? '',
    includeGuardian: Boolean(data?.guardian),
    guardianFirstName: data?.guardian?.firstName ?? '',
    guardianLastName: data?.guardian?.lastName ?? '',
    guardianPhoneNumber: data?.guardian
      ? formatPolishPhoneNumber(data.guardian.phoneNumber).replace(
          /^\+48\s*/,
          ''
        )
      : '',
    roleIds: [...(user?.roleIds ?? [])],
    individualPermissions: [...(user?.individualPermissions ?? [])],
    memberId: user?.memberId ?? null,
  };
}

export function UserForm(props: UserFormProps) {
  return (
    <UserFormContent
      key={`${props.mode ?? 'create'}:${props.user?.id ?? 'new'}:${
        props.birthDate ?? props.privateData?.birthDate ?? ''
      }`}
      {...props}
    />
  );
}

function UserFormContent({
  mode = 'create',
  user = null,
  privateData = null,
  birthDate,
  canEditBirthDate = false,
  submitting = false,
  readOnly = false,
  canManagePermissions = false,
  error,
  onCreate,
  onUpdate,
  onCancel,
}: UserFormProps) {
  const creating = mode === 'create';
  const locked =
    readOnly ||
    mode === 'view' ||
    (!creating &&
      (!user ||
        user.protected ||
        getUserGroup(user) === 'administrator' ||
        user.status === 'archived'));
  const [baseline] = useState(() => ({
    ...initialValues(user, privateData),
    birthDate: birthDate ?? privateData?.birthDate ?? '',
  }));
  const [values, setValues] = useState(baseline);
  const [errors, setErrors] = useState<UserFormErrors>({});
  const [localError, setLocalError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<'save' | 'cancel' | null>(null);
  const lock = useRef(false);
  const disabled = locked || busy || submitting;
  const dirty = JSON.stringify(values) !== JSON.stringify(baseline);
  const age = calculateUserAge(values.birthDate);
  const minor = isMinor(values.birthDate);
  const mdp = values.accountType === 'mdp';
  const change = <K extends keyof UserFormValues>(
    key: K,
    value: UserFormValues[K]
  ) => {
    setValues((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
    setLocalError('');
  };
  const changeType = (value: string) => {
    if (!isCreatableUserAccountType(value)) return;
    setValues((old) => ({
      ...old,
      accountType: value as CreatableUserAccountType,
    }));
    setErrors({});
  };
  const validate = () => {
    if (creating) {
      const result = validateUserForm(values);
      setErrors(result.errors);
      return result.valid;
    }
    const next: UserFormErrors = {};
    if (
      values.firstName.trim().length < 2 ||
      values.firstName.trim().length > 80
    )
      next.firstName = 'Podaj imię od 2 do 80 znaków.';
    if (values.lastName.trim().length < 2 || values.lastName.trim().length > 80)
      next.lastName = 'Podaj nazwisko od 2 do 80 znaków.';
    if (canEditBirthDate && !isValidBirthDate(values.birthDate))
      next.birthDate = 'Podaj prawidłową datę urodzenia.';
    if (
      (['osp', 'osp_management'].includes(values.accountType) ||
        values.phoneNumber.trim()) &&
      !normalizePolishPhoneNumber(values.phoneNumber)
    )
      next.phoneNumber = 'Podaj prawidłowy numer telefonu.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const submit = async () => {
    if (disabled || lock.current || !validate()) return;
    lock.current = true;
    setConfirm(null);
    setBusy(true);
    setLocalError('');
    try {
      if (creating) {
        if (!onCreate) throw new Error('Nie podłączono tworzenia kont.');
        await onCreate(toCreateUserInput(values));
      } else if (user && onUpdate) {
        await onUpdate(user.id, {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          phoneNumber: normalizePolishPhoneNumber(values.phoneNumber),
          ...(canEditBirthDate && values.birthDate !== baseline.birthDate
            ? { birthDate: values.birthDate }
            : {}),
        });
      } else throw new Error('Nie podłączono edycji kont.');
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Nie udało się zapisać danych.'
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!disabled && (creating || dirty) && validate()) setConfirm('save');
  };
  const field = (
    key:
      | 'firstName'
      | 'lastName'
      | 'email'
      | 'guardianFirstName'
      | 'guardianLastName',
    label: string,
    required = true,
    fixed = false
  ) => (
    <label className="form-group uf-field">
      <span className="form-label">
        {label}
        {required && <span className="uf-required"> *</span>}
      </span>
      <input
        className="form-input"
        type={key === 'email' ? 'email' : 'text'}
        value={values[key]}
        maxLength={key === 'email' ? 254 : 80}
        disabled={disabled || fixed}
        onChange={(e) => change(key, e.target.value)}
        aria-invalid={Boolean(errors[key])}
      />
      {errors[key] && <span className="form-error">{errors[key]}</span>}
    </label>
  );
  const phone = (
    key: 'phoneNumber' | 'guardianPhoneNumber',
    label: string,
    fixed = false,
    required = true
  ) => (
    <label className="form-group uf-field">
      <span className="form-label">
        {label} {required && <span className="uf-required">*</span>}
      </span>
      <span className="uf-phone">
        <span>+48</span>
        <input
          className="form-input"
          type="tel"
          inputMode="numeric"
          placeholder="000 000 000"
          value={values[key]}
          disabled={disabled || fixed}
          onChange={(e) =>
            change(
              key,
              e.target.value
                .replace(/\D/g, '')
                .slice(0, 9)
                .replace(/(\d{3})(?=\d)/g, '$1 ')
            )
          }
          onBlur={() => {
            const normalized = normalizePolishPhoneNumber(values[key]);
            if (normalized)
              change(key, formatPolishPhoneNumber(normalized).slice(4));
          }}
          aria-invalid={Boolean(errors[key])}
        />
      </span>
      {errors[key] && <span className="form-error">{errors[key]}</span>}
    </label>
  );
  return (
    <form className="user-form" onSubmit={handleSubmit} noValidate>
      <header className="uf-header">
        <span className="uf-icon">
          <UserRound size={24} />
        </span>
        <div>
          <h2>
            {creating
              ? 'Dodaj użytkownika'
              : mode === 'view'
              ? 'Szczegóły użytkownika'
              : 'Edytuj użytkownika'}
          </h2>
          <p>Dane konta i dostęp do systemu MDP Karlikowo.</p>
        </div>
      </header>
      {(error || localError) && (
        <div className="uf-error" role="alert">
          <AlertCircle size={18} />
          {localError || error}
        </div>
      )}
      <fieldset disabled={disabled} className="uf-section">
        <legend>
          <Users size={18} /> Grupa użytkownika
        </legend>
        {creating ? (
          <Dropdown
            label="Typ użytkownika"
            value={values.accountType}
            options={USER_ACCOUNT_TYPE_OPTIONS}
            onChange={changeType}
          />
        ) : (
          <strong>
            {user
              ? USER_ACCOUNT_TYPE_LABELS[getUserGroup(user)]
              : 'Nie wybrano konta'}
          </strong>
        )}
        <p className="uf-help">
          Grupa określa miejsce na liście użytkowników. Dostęp do funkcji wynika
          z przypisanych uprawnień.
        </p>
      </fieldset>
      <fieldset disabled={disabled} className="uf-section">
        <legend>
          <UserRound size={18} /> Dane podstawowe
        </legend>
        <div className="uf-grid">
          {field('firstName', 'Imię')}
          {field('lastName', 'Nazwisko')}
        </div>
        {field('email', 'Adres e-mail', true, !creating)}
        {!creating && (
          <p className="uf-help">
            <LockKeyhole size={14} /> Zmiana adresu logowania wymaga
            aktualizacji w Firebase Authentication.
          </p>
        )}
      </fieldset>
      <fieldset disabled={disabled} className="uf-section">
        <legend>
          <CalendarDays size={18} /> Dane kontaktowe i prywatne
        </legend>
        <>
          <label className="form-group uf-field">
            <span className="form-label">
              Data urodzenia <span className="uf-required">*</span>
            </span>
            <input
              className="form-input"
              type="date"
              disabled={!creating && !canEditBirthDate}
              value={values.birthDate}
              max={new Date().toLocaleDateString('sv-SE')}
              onChange={(e) => change('birthDate', e.target.value)}
              aria-invalid={Boolean(errors.birthDate)}
            />
            {errors.birthDate && (
              <span className="form-error">{errors.birthDate}</span>
            )}
          </label>
          {age !== null && (
            <div className="uf-age">
              <CalendarDays size={17} />
              <strong>Wiek: {age} lat</strong>
              <span>
                {minor ? 'Osoba niepełnoletnia' : 'Osoba pełnoletnia'}
              </span>
            </div>
          )}
          {creating && mdp && minor && (
            <>
              <label className="uf-check">
                <input
                  type="checkbox"
                  checked={values.includeGuardian}
                  onChange={(e) => change('includeGuardian', e.target.checked)}
                />{' '}
                Dodaj dane rodzica lub opiekuna (opcjonalnie)
              </label>
              {values.includeGuardian && (
                <div className="uf-guardian">
                  <h3>Dane opiekuna</h3>
                  <div className="uf-grid">
                    {field('guardianFirstName', 'Imię opiekuna')}
                    {field('guardianLastName', 'Nazwisko opiekuna')}
                  </div>
                  {phone('guardianPhoneNumber', 'Telefon kontaktowy')}
                </div>
              )}
            </>
          )}
        </>
        {phone('phoneNumber', 'Numer telefonu', false, !mdp)}
        {!creating && (
          <p className="uf-help">
            Datę urodzenia może poprawić wyłącznie administrator.
          </p>
        )}
      </fieldset>
      <section className="uf-section uf-permissions">
        <h3>
          <ShieldCheck size={18} /> Uprawnienia indywidualne
        </h3>
        <PermissionSelector
          value={values.individualPermissions}
          onChange={(v) => change('individualPermissions', v)}
          readOnly={disabled || !creating || !canManagePermissions}
          disabled={busy || submitting}
          title="Uprawnienia użytkownika"
          description="Określ dostęp użytkownika do funkcji systemu."
        />
      </section>
      {creating && (
        <div className="uf-notice">
          <Mail size={21} />
          <div>
            <strong>Zaproszenie do systemu</strong>
            <p>
              Po utworzeniu konta system spróbuje wysłać wiadomość weryfikacyjną
              na podany adres e-mail.
            </p>
          </div>
        </div>
      )}
      <footer className="uf-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || submitting}
          onClick={() =>
            dirty && !locked ? setConfirm('cancel') : onCancel?.()
          }
        >
          <ArrowLeft size={16} />
          {locked ? 'Wróć' : 'Anuluj'}
        </button>
        {!locked && (
          <button
            type="submit"
            className="btn btn-primary"
            disabled={disabled || (!creating && !dirty)}
          >
            {busy || submitting ? (
              <LoaderCircle className="uf-spinner" size={17} />
            ) : (
              <Save size={17} />
            )}
            {creating ? 'Utwórz konto' : 'Zapisz zmiany'}
          </button>
        )}
      </footer>
      {confirm && (
        <Dialog
          title={confirm === 'save' ? 'Potwierdź zapis' : 'Odrzucić zmiany?'}
          tone={confirm === 'save' ? 'edit' : 'warning'}
          onClose={() => setConfirm(null)}
          onConfirm={() => {
            if (confirm === 'save') void submit();
            else {
              setConfirm(null);
              onCancel?.();
            }
          }}
          confirmLabel={confirm === 'save' ? 'Zapisz' : 'Odrzuć'}
        >
          <p>
            {confirm === 'save'
              ? creating
                ? 'Czy utworzyć konto i wysłać zaproszenie?'
                : 'Czy zapisać zmiany danych użytkownika?'
              : 'Niezapisane zmiany zostaną utracone.'}
          </p>
        </Dialog>
      )}
    </form>
  );
}

export default UserForm;

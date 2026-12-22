import type { User as FirebaseUser } from 'firebase/auth';
import type { Timestamp } from 'firebase/firestore';
import type { PermissionList } from './permission';
import type { Role, RoleSummary } from './role';

export type UserStatus =
  | 'active'
  | 'inactive'
  | 'blocked'
  | 'pending'
  | 'archived';

export type UserAccountType =
  | 'mdp'
  | 'osp'
  | 'osp_management'
  | 'administrator'
  | 'external';

export type CreatableUserAccountType = 'mdp' | 'osp' | 'osp_management';

export type UserGroup =
  | 'mdp'
  | 'osp'
  | 'osp_management'
  | 'administrator'
  | 'external';

export type UserOnboardingStatus =
  | 'invited'
  | 'password_pending'
  | 'verification_pending'
  | 'activation_pending'
  | 'completed';

export type UserInvitationStatus = 'not_sent' | 'sent' | 'failed';

export type UserGuardian = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
};

export type UserPrivateData = {
  userId: string;
  birthDate: string | null;
  phoneNumber: string | null;
  guardian: UserGuardian | null;
  createdAt: Timestamp;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string | null;
};

export type UserPrivateDataDocument = Omit<UserPrivateData, 'userId'>;

export type UserOnboarding = {
  status: UserOnboardingStatus;
  invitationStatus: UserInvitationStatus;
  invitationSentAt: Timestamp | null;
  invitationSentBy: string | null;
  completedAt: Timestamp | null;
  firstLoginAt: Timestamp | null;
};

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  photoURL: string | null;
  phoneNumber: string | null;
  accountType: UserAccountType;
  status: UserStatus;
  roleIds: string[];
  individualPermissions: PermissionList;
  memberId: string | null;
  protected: boolean;
  mustChangePassword: boolean;
  emailVerified?: boolean;
  emailVerifiedAt?: Timestamp | null;
  onboarding?: UserOnboarding;
  createdAt: Timestamp;
  createdBy: string | null;
  updatedAt: Timestamp | null;
  updatedBy: string | null;
  lastLoginAt: Timestamp | null;
  activatedAt: Timestamp | null;
  activatedBy: string | null;
  deactivatedAt: Timestamp | null;
  deactivatedBy: string | null;
  archivedAt: Timestamp | null;
  archivedBy: string | null;
};

export type UserDocument = Omit<User, 'id'>;

export type UserSummary = Pick<
  User,
  | 'id'
  | 'firstName'
  | 'lastName'
  | 'displayName'
  | 'email'
  | 'photoURL'
  | 'status'
  | 'accountType'
>;

export type UserWithRoles = User & {
  roles: Role[];
  effectivePermissions: PermissionList;
};

export type UserWithRoleSummaries = User & {
  roles: RoleSummary[];
};

export type UserWithPrivateData = User & {
  privateData: UserPrivateData | null;
};

export type UserDetails = User & {
  roles: Role[];
  effectivePermissions: PermissionList;
  privateData: UserPrivateData | null;
};

export type CreateUserBaseInput = {
  email: string;
  firstName: string;
  lastName: string;
  roleIds: string[];
  individualPermissions?: PermissionList;
  memberId?: string | null;
};

export type CreateMDPUserInput = CreateUserBaseInput & {
  accountType: 'mdp';
  birthDate: string;
  phoneNumber?: string | null;
  guardian?: UserGuardian | null;
};

export type CreateOSPUserInput = CreateUserBaseInput & {
  accountType: 'osp' | 'osp_management';
  phoneNumber: string;
  birthDate: string;
  guardian?: never;
};

export type CreateUserInput = CreateMDPUserInput | CreateOSPUserInput;

export type CreateUserResult = {
  userId: string;
  email: string;
  resetEmailSent: boolean;
  verificationEmailSent?: boolean;
  invitationStatus?: UserInvitationStatus;
};

export type UpdateUserInput = {
  birthDate?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  phoneNumber?: string | null;
  photoURL?: string | null;
  accountType?: CreatableUserAccountType;
  memberId?: string | null;
};

export type UpdateUserGroupInput = {
  userId: string;
  accountType: CreatableUserAccountType;
  phoneNumber?: string | null;
  birthDate?: string;
};

export type UpdateUserPrivateDataInput = {
  userId: string;
  birthDate?: string | null;
  phoneNumber?: string | null;
  guardian?: UserGuardian | null;
};

export type UpdateUserRolesInput = {
  userId: string;
  roleIds: string[];
};

export type UpdateUserPermissionsInput = {
  userId: string;
  individualPermissions: PermissionList;
};

export type UpdateUserStatusInput = {
  userId: string;
  status: UserStatus;
  reason?: string;
};

export type UpdateUserEmailInput = {
  userId: string;
  newEmail: string;
};

export type UpdateUserEmailResult = {
  userId: string;
  previousEmail: string;
  newEmail: string;
  requiresConsoleUpdate: boolean;
};

export type UpdateUserOnboardingInput = {
  userId: string;
  status: UserOnboardingStatus;
};

export type UserInvitationInput = {
  userId: string;
};

export type UserInvitationResult = {
  userId: string;
  email: string;
  sent: boolean;
  status: UserInvitationStatus;
};

export type UpdateProfileInput = {
  displayName?: string;
  phoneNumber?: string | null;
  photoURL?: string | null;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type FirstLoginInput = {
  email: string;
};

export type FirstLoginResult = {
  accepted: boolean;
  message: string;
};

export type ResetPasswordInput = {
  email: string;
};

export type SetPasswordInput = {
  actionCode: string;
  password: string;
  confirmPassword: string;
};

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type ChangeOwnEmailInput = {
  newEmail: string;
  currentPassword: string;
};

export type PasswordRequirements = {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireSpecialCharacter: boolean;
  requireNumber: boolean;
};

export type PasswordValidationResult = {
  valid: boolean;
  minLength: boolean;
  uppercase: boolean;
  lowercase: boolean;
  specialCharacter: boolean;
  number: boolean;
  errors: string[];
};

export type AuthActionMode =
  | 'resetPassword'
  | 'verifyEmail'
  | 'verifyAndChangeEmail'
  | 'recoverEmail';

export type AuthActionInput = {
  mode: AuthActionMode;
  oobCode: string;
  continueUrl?: string;
  lang?: string;
};

export type AuthActionResult = {
  success: boolean;
  email?: string;
  message: string;
};

export type AuthState = {
  firebaseUser: FirebaseUser | null;
  user: User | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
};

export type AuthContextValue = AuthState & {
  isAuthenticated: boolean;
  isActive: boolean;
  isEmailVerified?: boolean;
  requiresEmailVerification?: boolean;
  requiresOnboarding?: boolean;
  login: (input: LoginInput) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (input: ChangePasswordInput) => Promise<void>;
  refreshUser: () => Promise<void>;
  clearError: () => void;
  requestFirstLogin?: (input: FirstLoginInput) => Promise<FirstLoginResult>;
  sendEmailVerification?: () => Promise<void>;
  refreshEmailVerification?: () => Promise<boolean>;
  changeOwnEmail?: (input: ChangeOwnEmailInput) => Promise<void>;
};

export type UserFilters = {
  search?: string;
  status?: UserStatus | 'all';
  accountType?: UserAccountType | 'all';
  group?: UserGroup | 'all';
  roleId?: string;
  linkedToMember?: boolean;
  protected?: boolean;
  emailVerified?: boolean;
  onboardingStatus?: UserOnboardingStatus | 'all';
  invitationStatus?: UserInvitationStatus | 'all';
  createdFrom?: string;
  createdTo?: string;
};

export type UserSortField =
  | 'firstName'
  | 'lastName'
  | 'displayName'
  | 'email'
  | 'createdAt'
  | 'lastLoginAt'
  | 'status'
  | 'accountType'
  | 'roles';

export type UserSortDirection = 'asc' | 'desc';

export type UserSort = {
  field: UserSortField;
  direction: UserSortDirection;
};

export type UserStatistics = {
  total: number;
  active: number;
  inactive: number;
  blocked: number;
  pending: number;
  archived: number;
  mdp: number;
  osp: number;
  osp_management: number;
  administrator: number;
  external: number;
  protected: number;
  withoutRoles: number;
  emailVerified: number;
  emailUnverified: number;
  onboardingCompleted: number;
  onboardingPending: number;
  invitationSent: number;
  invitationFailed: number;
};

export type UserGroupDefinition = {
  id: UserGroup;
  label: string;
  singularLabel: string;
  description: string;
  color: string;
  order: number;
  protected: boolean;
  creatable: boolean;
};

export type UserGroupData = {
  group: UserGroupDefinition;
  users: User[];
  total: number;
  active: number;
  pending: number;
  blocked: number;
  archived: number;
};

export type UserChange = {
  userId: string;
  previousUser: User;
  updatedUser: User;
  changedFields: (keyof UserDocument)[];
  changedAt: Timestamp;
  changedBy: string;
};

export type UserPrivateDataChange = {
  userId: string;
  previousData: UserPrivateData | null;
  updatedData: UserPrivateData;
  changedFields: (keyof UserPrivateDataDocument)[];
  changedAt: Timestamp;
  changedBy: string;
};

export type UserOperation =
  | 'create'
  | 'update'
  | 'updateGroup'
  | 'updatePrivateData'
  | 'updateRoles'
  | 'updatePermissions'
  | 'updateEmail'
  | 'activate'
  | 'deactivate'
  | 'block'
  | 'unblock'
  | 'archive'
  | 'restore'
  | 'resetPassword'
  | 'sendInvitation'
  | 'resendInvitation';

export type UserOperationState = {
  type: UserOperation;
  userId: string | null;
};

export type UsersState = {
  users: User[];
  loading: boolean;
  error: string | null;
};

export type UserFormMode = 'create' | 'edit' | 'view';

export type UserFormValues = {
  accountType: CreatableUserAccountType;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  birthDate: string;
  includeGuardian: boolean;
  guardianFirstName: string;
  guardianLastName: string;
  guardianPhoneNumber: string;
  roleIds: string[];
  individualPermissions: PermissionList;
  memberId: string | null;
};

export type UserFormErrors = Partial<Record<keyof UserFormValues, string>>;

export type UserFormValidationResult = {
  valid: boolean;
  errors: UserFormErrors;
};

export const MAIN_ADMINISTRATOR_ID = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';

export const MAX_ROLES_PER_USER = 5;

export const DEFAULT_PHONE_COUNTRY_CODE = '+48';

export const LEGAL_ADULT_AGE = 18;

export const PASSWORD_REQUIREMENTS: PasswordRequirements = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireSpecialCharacter: true,
  requireNumber: false,
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Aktywne',
  inactive: 'Nieaktywne',
  blocked: 'Zablokowane',
  pending: 'Oczekujące',
  archived: 'Zarchiwizowane',
};

export const USER_STATUS_COLORS: Record<UserStatus, string> = {
  active: '#22c55e',
  inactive: '#9299a3',
  blocked: '#ef4444',
  pending: '#ffb800',
  archived: '#59616c',
};

export const USER_ACCOUNT_TYPE_LABELS: Record<UserAccountType, string> = {
  mdp: 'Druh MDP',
  osp: 'Druh OSP',
  osp_management: 'Druh OSP Zarządzający',
  administrator: 'Administrator',
  external: 'Użytkownik zewnętrzny',
};

export const USER_ACCOUNT_TYPE_COLORS: Record<UserAccountType, string> = {
  mdp: '#60a5fa',
  osp: '#fb923c',
  osp_management: '#a78bfa',
  administrator: '#ff3028',
  external: '#9299a3',
};

export const USER_GROUP_LABELS: Record<UserGroup, string> = {
  mdp: 'Druhowie MDP',
  osp: 'Druhowie OSP',
  osp_management: 'Druhowie OSP Zarządzający',
  administrator: 'Administrator',
  external: 'Użytkownicy zewnętrzni',
};

export const USER_ONBOARDING_STATUS_LABELS: Record<
  UserOnboardingStatus,
  string
> = {
  invited: 'Zaproszony',
  password_pending: 'Oczekuje na pierwsze logowanie',
  verification_pending: 'Oczekuje na potwierdzenie e-mail',
  activation_pending: 'Oczekuje na akceptację administratora',
  completed: 'Konfiguracja zakończona',
};

export const USER_ONBOARDING_STATUS_COLORS: Record<
  UserOnboardingStatus,
  string
> = {
  invited: '#60a5fa',
  password_pending: '#ffb800',
  verification_pending: '#fb923c',
  activation_pending: '#3b82f6',
  completed: '#22c55e',
};

export const USER_INVITATION_STATUS_LABELS: Record<
  UserInvitationStatus,
  string
> = {
  not_sent: 'Nie wysłano',
  sent: 'Wysłano zaproszenie',
  failed: 'Błąd wysyłania',
};

export const USER_INVITATION_STATUS_COLORS: Record<
  UserInvitationStatus,
  string
> = {
  not_sent: '#9299a3',
  sent: '#22c55e',
  failed: '#ef4444',
};

export const USER_GROUPS: UserGroupDefinition[] = [
  {
    id: 'mdp',
    label: 'Druhowie MDP',
    singularLabel: 'Druh MDP',
    description: 'Członkowie Młodzieżowej Drużyny Pożarniczej.',
    color: '#60a5fa',
    order: 1,
    protected: false,
    creatable: true,
  },
  {
    id: 'osp',
    label: 'Druhowie OSP',
    singularLabel: 'Druh OSP',
    description: 'Członkowie Ochotniczej Straży Pożarnej.',
    color: '#fb923c',
    order: 2,
    protected: false,
    creatable: true,
  },
  {
    id: 'osp_management',
    label: 'Druhowie OSP Zarządzający',
    singularLabel: 'Druh OSP Zarządzający',
    description: 'Członkowie OSP pełniący funkcje zarządzające.',
    color: '#a78bfa',
    order: 3,
    protected: false,
    creatable: true,
  },
  {
    id: 'administrator',
    label: 'Administrator',
    singularLabel: 'Administrator',
    description: 'Chronione konto głównego administratora systemu.',
    color: '#ff3028',
    order: 4,
    protected: true,
    creatable: false,
  },
];

export const CREATABLE_USER_ACCOUNT_TYPES: CreatableUserAccountType[] = [
  'mdp',
  'osp',
  'osp_management',
];

export const USER_ACCOUNT_TYPE_OPTIONS = [
  {
    value: 'mdp',
    label: 'Druh MDP',
  },
  {
    value: 'osp',
    label: 'Druh OSP',
  },
  {
    value: 'osp_management',
    label: 'Druh OSP Zarządzający',
  },
];

export const USER_STATUS_OPTIONS = [
  {
    value: 'all',
    label: 'Wszystkie statusy',
  },
  ...Object.entries(USER_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

export const USER_GROUP_OPTIONS = [
  {
    value: 'all',
    label: 'Wszystkie grupy',
  },
  ...USER_GROUPS.map((group) => ({
    value: group.id,
    label: group.label,
  })),
];

export const USER_SORT_OPTIONS = [
  {
    value: 'lastName:asc',
    label: 'Nazwisko A–Z',
  },
  {
    value: 'lastName:desc',
    label: 'Nazwisko Z–A',
  },
  {
    value: 'firstName:asc',
    label: 'Imię A–Z',
  },
  {
    value: 'firstName:desc',
    label: 'Imię Z–A',
  },
  {
    value: 'createdAt:desc',
    label: 'Najnowsze konta',
  },
  {
    value: 'createdAt:asc',
    label: 'Najstarsze konta',
  },
  {
    value: 'lastLoginAt:desc',
    label: 'Ostatnio zalogowani',
  },
  {
    value: 'status:asc',
    label: 'Status konta',
  },
];

export const USER_PAGE_SIZE_OPTIONS = [
  {
    value: '10',
    label: '10 użytkowników',
  },
  {
    value: '25',
    label: '25 użytkowników',
  },
  {
    value: '50',
    label: '50 użytkowników',
  },
  {
    value: '100',
    label: '100 użytkowników',
  },
];

export const DEFAULT_USER_FILTERS: UserFilters = {
  search: '',
  status: 'all',
  accountType: 'all',
  group: 'all',
  roleId: 'all',
  onboardingStatus: 'all',
  invitationStatus: 'all',
};

export const DEFAULT_USER_SORT: UserSort = {
  field: 'lastName',
  direction: 'asc',
};

export const DEFAULT_USER_FORM_VALUES: UserFormValues = {
  accountType: 'mdp',
  firstName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
  birthDate: '',
  includeGuardian: false,
  guardianFirstName: '',
  guardianLastName: '',
  guardianPhoneNumber: '',
  roleIds: [],
  individualPermissions: [],
  memberId: null,
};

export const DEFAULT_USER_STATISTICS: UserStatistics = {
  total: 0,
  active: 0,
  inactive: 0,
  blocked: 0,
  pending: 0,
  archived: 0,
  mdp: 0,
  osp: 0,
  osp_management: 0,
  administrator: 0,
  external: 0,
  protected: 0,
  withoutRoles: 0,
  emailVerified: 0,
  emailUnverified: 0,
  onboardingCompleted: 0,
  onboardingPending: 0,
  invitationSent: 0,
  invitationFailed: 0,
};

export function getUserGroup(
  user: Pick<User, 'id' | 'accountType'>
): UserGroup {
  if (user.id === MAIN_ADMINISTRATOR_ID) {
    return 'administrator';
  }

  return user.accountType;
}

export function getUserGroupDefinition(
  group: UserGroup
): UserGroupDefinition | undefined {
  return USER_GROUPS.find((item) => item.id === group);
}

export function isCreatableUserAccountType(
  value: unknown
): value is CreatableUserAccountType {
  return (
    typeof value === 'string' &&
    CREATABLE_USER_ACCOUNT_TYPES.includes(value as CreatableUserAccountType)
  );
}

export function isValidBirthDate(
  birthDate: string,
  referenceDate: Date = new Date()
): boolean {
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return false;
  }

  const [year, month, day] = birthDate.split('-').map(Number);

  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return false;
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  return date.getTime() <= today.getTime();
}

export function calculateUserAge(
  birthDate: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!birthDate || !isValidBirthDate(birthDate, referenceDate)) {
    return null;
  }

  const [year, month, day] = birthDate.split('-').map(Number);

  let age = referenceDate.getFullYear() - year;

  const currentMonth = referenceDate.getMonth() + 1;
  const currentDay = referenceDate.getDate();

  if (currentMonth < month || (currentMonth === month && currentDay < day)) {
    age -= 1;
  }

  return age;
}

export function isMinor(
  birthDate: string | null | undefined,
  referenceDate: Date = new Date()
): boolean {
  const age = calculateUserAge(birthDate, referenceDate);

  return age !== null && age < LEGAL_ADULT_AGE;
}

export function formatBirthDate(birthDate: string | null | undefined): string {
  if (!birthDate || !isValidBirthDate(birthDate)) {
    return 'Nie podano';
  }

  const [year, month, day] = birthDate.split('-');

  return `${day}-${month}-${year}`;
}

export function normalizePolishPhoneNumber(value: string): string | null {
  if (!value.trim()) {
    return null;
  }

  const normalized = value.replace(/[\s()-]/g, '');

  if (/^\d{9}$/.test(normalized)) {
    return `+48${normalized}`;
  }

  if (/^48\d{9}$/.test(normalized)) {
    return `+${normalized}`;
  }

  if (/^\+48\d{9}$/.test(normalized)) {
    return normalized;
  }

  return null;
}

export function isValidPolishPhoneNumber(value: string): boolean {
  return normalizePolishPhoneNumber(value) !== null;
}

export function formatPolishPhoneNumber(
  value: string | null | undefined
): string {
  if (!value) {
    return 'Nie podano';
  }

  const normalized = normalizePolishPhoneNumber(value);

  if (!normalized) {
    return value;
  }

  const digits = normalized.slice(3);

  return `+48 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(
    6,
    9
  )}`;
}

export function validatePassword(
  password: string,
  requirements: PasswordRequirements = PASSWORD_REQUIREMENTS
): PasswordValidationResult {
  const minLength = password.length >= requirements.minLength;

  const uppercase = /[A-Z]/.test(password);

  const lowercase = /[a-z]/.test(password);

  const specialCharacter = /[!@#$%^&*()_+\-=[\]{};:'",.<>/?\\|`~]/.test(
    password
  );

  const number = /[0-9]/.test(password);

  const errors: string[] = [];

  if (!minLength) {
    errors.push(
      `Hasło musi zawierać minimum ${requirements.minLength} znaków.`
    );
  }

  if (requirements.requireUppercase && !uppercase) {
    errors.push('Hasło musi zawierać przynajmniej jedną wielką literę.');
  }

  if (requirements.requireLowercase && !lowercase) {
    errors.push('Hasło musi zawierać przynajmniej jedną małą literę.');
  }

  if (requirements.requireSpecialCharacter && !specialCharacter) {
    errors.push('Hasło musi zawierać przynajmniej jeden znak specjalny.');
  }

  if (requirements.requireNumber && !number) {
    errors.push('Hasło musi zawierać przynajmniej jedną cyfrę.');
  }

  return {
    valid: errors.length === 0,
    minLength,
    uppercase,
    lowercase,
    specialCharacter,
    number,
    errors,
  };
}

export function validatePasswordConfirmation(
  password: string,
  confirmPassword: string
): boolean {
  return password.length > 0 && password === confirmPassword;
}

export function validateUserForm(
  values: UserFormValues
): UserFormValidationResult {
  const errors: UserFormErrors = {};

  if (!isCreatableUserAccountType(values.accountType)) {
    errors.accountType = 'Wybierz prawidłowy typ użytkownika.';
  }

  if (
    values.firstName.trim().length < 2 ||
    values.firstName.trim().length > 80
  ) {
    errors.firstName = 'Imię musi zawierać od 2 do 80 znaków.';
  }

  if (values.lastName.trim().length < 2 || values.lastName.trim().length > 80) {
    errors.lastName = 'Nazwisko musi zawierać od 2 do 80 znaków.';
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) ||
    values.email.trim().length > 254
  ) {
    errors.email = 'Podaj prawidłowy adres e-mail.';
  }

  if (!isValidBirthDate(values.birthDate)) {
    errors.birthDate = 'Podaj prawidłową datę urodzenia.';
  }

  if (values.accountType === 'mdp') {
    if (values.includeGuardian && isMinor(values.birthDate)) {
      if (
        values.guardianFirstName.trim().length < 2 ||
        values.guardianFirstName.trim().length > 80
      ) {
        errors.guardianFirstName =
          'Podaj prawidłowe imię rodzica lub opiekuna.';
      }

      if (
        values.guardianLastName.trim().length < 2 ||
        values.guardianLastName.trim().length > 80
      ) {
        errors.guardianLastName =
          'Podaj prawidłowe nazwisko rodzica lub opiekuna.';
      }

      if (!isValidPolishPhoneNumber(values.guardianPhoneNumber)) {
        errors.guardianPhoneNumber =
          'Podaj prawidłowy numer telefonu opiekuna.';
      }
    }

    if (
      values.phoneNumber.trim() &&
      !isValidPolishPhoneNumber(values.phoneNumber)
    ) {
      errors.phoneNumber = 'Podaj prawidłowy numer telefonu.';
    }
  }

  if (values.accountType === 'osp' || values.accountType === 'osp_management') {
    if (!isValidPolishPhoneNumber(values.phoneNumber)) {
      errors.phoneNumber = 'Podaj prawidłowy numer telefonu.';
    }
  }

  if (new Set(values.roleIds).size > MAX_ROLES_PER_USER) {
    errors.roleIds = `Można przypisać maksymalnie ${MAX_ROLES_PER_USER} ról.`;
  }

  if (values.roleIds.includes('administrator')) {
    errors.roleIds = 'Nie można przypisać chronionej roli Administrator.';
  }

  if (values.individualPermissions.includes('*')) {
    errors.individualPermissions =
      'Nie można nadać pełnego dostępu systemowego.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function toCreateUserInput(values: UserFormValues): CreateUserInput {
  const validation = validateUserForm(values);

  if (!validation.valid) {
    throw new Error(
      Object.values(validation.errors)[0] ||
        'Formularz zawiera nieprawidłowe dane.'
    );
  }

  const base: CreateUserBaseInput = {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim().toLowerCase(),
    roleIds: Array.from(new Set(values.roleIds)),
    individualPermissions: Array.from(new Set(values.individualPermissions)),
    memberId: values.memberId || null,
  };

  if (values.accountType === 'mdp') {
    const guardian =
      isMinor(values.birthDate) && values.includeGuardian
        ? {
            firstName: values.guardianFirstName.trim(),
            lastName: values.guardianLastName.trim(),
            phoneNumber: normalizePolishPhoneNumber(
              values.guardianPhoneNumber
            )!,
          }
        : null;

    return {
      ...base,
      accountType: 'mdp',
      birthDate: values.birthDate,
      phoneNumber: normalizePolishPhoneNumber(values.phoneNumber),
      guardian,
    };
  }

  return {
    ...base,
    accountType: values.accountType,
    birthDate: values.birthDate,
    phoneNumber: normalizePolishPhoneNumber(values.phoneNumber)!,
  };
}

export type UserRegistrationStage = UserOnboardingStatus | 'unknown';

export function getUserRegistrationStage(
  user: Pick<User, 'status' | 'emailVerified' | 'onboarding'>
): UserRegistrationStage {
  if (user.status !== 'pending' && user.status !== 'active') {
    return 'unknown';
  }

  if (user.status === 'pending') {
    return user.emailVerified === true
      ? 'activation_pending'
      : 'verification_pending';
  }
  if (user.emailVerified === false) return 'verification_pending';
  if (user.emailVerified !== true) return 'unknown';
  if (user.onboarding?.status === 'completed') return 'completed';
  if (user.onboarding?.status === 'password_pending') return 'password_pending';
  return 'unknown';
}

export const USER_GROUP_CHANGE_OPTIONS = CREATABLE_USER_ACCOUNT_TYPES.map(
  (value) => ({ value, label: USER_GROUP_LABELS[value] })
);

export function canChangeUserGroup(user: User): boolean {
  return (
    user.id !== MAIN_ADMINISTRATOR_ID &&
    user.protected === false &&
    user.status !== 'archived' &&
    !user.roleIds.includes('administrator') &&
    !user.individualPermissions.includes('*') &&
    isCreatableUserAccountType(user.accountType)
  );
}

export function validateUserGroupChange(
  user: User,
  input: UpdateUserGroupInput
): string[] {
  const errors: string[] = [];
  if (input.userId !== user.id || !canChangeUserGroup(user))
    errors.push('Nie można zmienić grupy tego użytkownika.');
  if (!isCreatableUserAccountType(input.accountType))
    errors.push('Wybierz prawidłową grupę.');
  if (input.accountType === user.accountType)
    errors.push('Wybierz inną grupę niż obecna.');
  if (
    input.accountType !== 'mdp' &&
    !normalizePolishPhoneNumber(user.phoneNumber ?? '')
  )
    errors.push(
      'Uzupełnij prawidłowy numer telefonu w edycji użytkownika przed zmianą grupy.'
    );
  if (input.phoneNumber !== undefined || input.birthDate !== undefined)
    errors.push('Dane osobowe można zmieniać wyłącznie w edycji użytkownika.');
  return errors;
}

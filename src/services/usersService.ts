import { FirebaseError, initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth,
  inMemoryPersistence,
  setPersistence,
  sendEmailVerification,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type DocumentData,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { app, auth, db, configured } from '../lib/firebase';
import { AUDIT_COLLECTION } from '../types/audit';
import { normalizePermissions, isValidPermission } from '../config/permissions';
import type { Permission } from '../types/permission';
import type { Role } from '../types/role';
import type {
  User,
  UserStatus,
  UserAccountType,
  CreateUserInput,
  UpdateUserInput,
  UpdateUserRolesInput,
  UpdateUserPermissionsInput,
  UpdateUserStatusInput,
  UpdateUserGroupInput,
} from '../types/user';

import {
  validateUserGroupChange,
  normalizePolishPhoneNumber,
  isValidBirthDate,
} from '../types/user';

const USERS_COLLECTION = 'users';
const ROLES_COLLECTION = 'roles';
const ADMINISTRATOR_ROLE_ID = 'administrator';
const MAIN_ADMINISTRATOR_ID = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';
const MAX_ROLES_PER_USER = 5;

type UserListener = (users: User[]) => void;
type UserErrorListener = (error: Error) => void;

export type UserSearchOptions = {
  search?: string;
  status?: UserStatus | 'all';
  accountType?: UserAccountType | 'all';
  roleId?: string | 'all';
  protected?: boolean;
};

export type UserSortField =
  | 'name'
  | 'email'
  | 'status'
  | 'accountType'
  | 'createdAt'
  | 'lastLoginAt'
  | 'roles';

export type UserSortDirection = 'asc' | 'desc';

export type UserStatistics = {
  total: number;
  active: number;
  inactive: number;
  blocked: number;
  pending: number;
  archived: number;
  protected: number;
  mdp: number;
  osp: number;
  external: number;
  withoutRoles: number;
  osp_management: number;
  administrator: number;
};

export type CreateUserResult = {
  userId: string;
  email: string;
  resetEmailSent: boolean;
  verificationEmailSent: boolean;
  invitationError?: string;
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Aktywny',
  inactive: 'Nieaktywny',
  blocked: 'Zablokowany',
  pending: 'Oczekujący',
  archived: 'Zarchiwizowany',
};

export const USER_ACCOUNT_TYPE_LABELS: Record<
  UserAccountType | 'osp_management' | 'administrator',
  string
> = {
  mdp: 'MDP',
  osp: 'OSP',
  external: 'Konto zewnętrzne',
  osp_management: 'Druhowie OSP Zarządzający',
  administrator: 'Administrator',
};

export const USER_STATUS_COLORS: Record<UserStatus, string> = {
  active: '#22c55e',
  inactive: '#94a3b8',
  blocked: '#ef4444',
  pending: '#f59e0b',
  archived: '#6b7280',
};

const VALID_STATUSES: UserStatus[] = [
  'active',
  'inactive',
  'blocked',
  'pending',
  'archived',
];

const VALID_ACCOUNT_TYPES = [
  'mdp',
  'osp',
  'osp_management',
  'administrator',
  'external',
] as UserAccountType[];

function requireDatabase() {
  if (!configured || !db) {
    throw new Error('Firebase nie został prawidłowo skonfigurowany.');
  }

  return db;
}

function requireAuth() {
  if (!configured || !auth) {
    throw new Error('Uwierzytelnianie Firebase jest niedostępne.');
  }

  return auth;
}

function requireSession() {
  const authentication = requireAuth();
  const currentUser = authentication.currentUser;

  if (!currentUser) {
    throw new Error('Musisz być zalogowany.');
  }

  return currentUser;
}

type UserAuditAction = 'create' | 'update' | 'activate' | 'block' | 'archive';

function writeUserAudit(
  transaction: Transaction,
  actor: User,
  targetId: string,
  action: UserAuditAction,
  description: string
): string {
  const session = requireSession();

  if (session.uid !== actor.id || !session.emailVerified) {
    throw new Error('Sesja administratora została zmieniona.');
  }

  if (
    typeof actor.displayName !== 'string' ||
    !actor.displayName.trim() ||
    actor.displayName.length > 160
  ) {
    throw new Error('Profil administratora nie zawiera prawidłowej nazwy.');
  }

  const reference = doc(collection(requireDatabase(), AUDIT_COLLECTION));

  transaction.set(reference, {
    module: 'users',
    action,
    actorId: actor.id,
    actorName: actor.displayName,
    targetId: validateId(targetId, 'Identyfikator użytkownika'),
    targetName: null,
    description,
    createdAt: serverTimestamp(),
  });

  return reference.id;
}

function userStatusAudit(
  previous: UserStatus,
  next: UserStatus
): {
  action: UserAuditAction;
  description: string;
} {
  if (next === 'active') {
    return { action: 'activate', description: 'Aktywowano użytkownika' };
  }

  if (next === 'blocked') {
    return { action: 'block', description: 'Zablokowano użytkownika' };
  }

  if (next === 'archived') {
    return { action: 'archive', description: 'Zarchiwizowano użytkownika' };
  }

  return {
    action: 'update',
    description:
      previous === 'archived'
        ? 'Przywrócono użytkownika z archiwum'
        : previous === 'blocked'
        ? 'Odblokowano użytkownika'
        : 'Dezaktywowano użytkownika',
  };
}

function normalizeError(error: unknown): Error {
  if (error instanceof FirebaseError) {
    const messages: Record<string, string> = {
      'permission-denied': 'Nie masz uprawnień do wykonania tej operacji.',
      'firestore/permission-denied':
        'Nie masz uprawnień do wykonania tej operacji.',
      'auth/email-already-in-use': 'Konto z tym adresem e-mail już istnieje.',
      'auth/invalid-email': 'Podany adres e-mail jest nieprawidłowy.',
      'auth/weak-password': 'Hasło nie spełnia wymagań bezpieczeństwa.',
      'auth/user-not-found': 'Nie znaleziono konta użytkownika.',
      'auth/user-disabled': 'Konto użytkownika zostało wyłączone.',
      'auth/too-many-requests':
        'Wykonano zbyt wiele prób. Spróbuj ponownie później.',
      'auth/network-request-failed': 'Nie udało się połączyć z Firebase.',
      'auth/operation-not-allowed':
        'Ta metoda uwierzytelniania nie jest włączona.',
      'auth/unauthorized-continue-uri':
        'Domena linku zaproszenia nie jest autoryzowana w Firebase.',
      'auth/invalid-continue-uri':
        'Adres przekierowania zaproszenia jest nieprawidłowy.',
      'auth/quota-exceeded':
        'Przekroczono limit wysyłania wiadomości Firebase.',
      'auth/requires-recent-login': 'Operacja wymaga ponownego zalogowania.',
      unavailable: 'Baza danych jest chwilowo niedostępna.',
      'not-found': 'Nie znaleziono wskazanego dokumentu.',
      'resource-exhausted': 'Przekroczono dostępny limit Firebase.',
      'deadline-exceeded': 'Przekroczono czas oczekiwania na odpowiedź.',
      aborted: 'Dane zostały zmienione. Spróbuj ponownie.',
      unauthenticated: 'Sesja wygasła. Zaloguj się ponownie.',
    };

    return new Error(
      `${
        messages[error.code] || 'Wystąpił błąd podczas komunikacji z Firebase.'
      } (${error.code})`
    );
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error('Wystąpił nieoczekiwany błąd.');
}

function validateId(value: string, label = 'Identyfikator') {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > 128 ||
    value.includes('/') ||
    value === '.' ||
    value === '..'
  ) {
    throw new Error(`${label} jest nieprawidłowy.`);
  }

  return value;
}

function validateEmail(value: string) {
  const email = value.trim().toLowerCase();

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Podaj prawidłowy adres e-mail.');
  }

  return email;
}

function validateName(value: string, label: string) {
  const name = value.trim().replace(/\s+/g, ' ');

  if (name.length < 2 || name.length > 80) {
    throw new Error(`${label} musi zawierać od 2 do 80 znaków.`);
  }

  return name;
}

function validateDisplayName(value: string) {
  const name = value.trim().replace(/\s+/g, ' ');

  if (name.length < 2 || name.length > 160) {
    throw new Error('Nazwa wyświetlana musi zawierać od 2 do 160 znaków.');
  }

  return name;
}

function validatePhone(value?: string | null) {
  if (!value || !value.trim()) {
    return null;
  }

  const phone = normalizePolishPhoneNumber(value);
  if (!phone) throw new Error('Podaj prawidłowy numer telefonu.');
  return phone;
}

function validatePhotoURL(value?: string | null) {
  if (!value || !value.trim()) {
    return null;
  }

  const url = value.trim();

  if (url.length > 2048) {
    throw new Error('Adres zdjęcia jest zbyt długi.');
  }

  try {
    const parsed = new URL(url);

    if (parsed.protocol !== 'https:') {
      throw new Error();
    }

    return url;
  } catch {
    throw new Error('Adres zdjęcia musi być prawidłowym adresem HTTPS.');
  }
}

function validateMemberId(value?: string | null) {
  if (!value || !value.trim()) {
    return null;
  }

  return validateId(value.trim(), 'Identyfikator członka');
}

function validateAccountType(value: UserAccountType) {
  if (!VALID_ACCOUNT_TYPES.includes(value)) {
    throw new Error('Wybrano nieprawidłowy typ konta.');
  }

  return value;
}

function validateStatus(value: UserStatus) {
  if (!VALID_STATUSES.includes(value)) {
    throw new Error('Wybrano nieprawidłowy status konta.');
  }

  return value;
}

function validateRoleIds(values: readonly string[]) {
  if (!Array.isArray(values)) {
    throw new Error('Lista ról jest nieprawidłowa.');
  }

  const roleIds = Array.from(new Set(values));

  if (roleIds.length > MAX_ROLES_PER_USER) {
    throw new Error(
      `Użytkownik może posiadać maksymalnie ${MAX_ROLES_PER_USER} ról.`
    );
  }

  for (const roleId of roleIds) {
    validateId(roleId, 'Identyfikator roli');

    if (roleId === ADMINISTRATOR_ROLE_ID) {
      throw new Error('Nie można przypisać chronionej roli Administrator.');
    }
  }

  return roleIds;
}

function validatePermissions(values: readonly Permission[]): Permission[] {
  if (!Array.isArray(values)) {
    throw new Error('Lista uprawnień jest nieprawidłowa.');
  }

  for (const permission of values) {
    if (!isValidPermission(permission) || permission === '*') {
      throw new Error('Lista zawiera niedozwolone uprawnienia.');
    }
  }

  return normalizePermissions(values);
}

function normalizeSearch(value: string) {
  return value
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .trim();
}

function parseUser(id: string, data: DocumentData): User {
  if (
    typeof data.email !== 'string' ||
    typeof data.firstName !== 'string' ||
    typeof data.lastName !== 'string' ||
    typeof data.displayName !== 'string' ||
    typeof data.protected !== 'boolean' ||
    typeof data.mustChangePassword !== 'boolean' ||
    !VALID_STATUSES.includes(data.status) ||
    !VALID_ACCOUNT_TYPES.includes(data.accountType) ||
    !Array.isArray(data.roleIds) ||
    !data.roleIds.every((value: unknown) => typeof value === 'string') ||
    !Array.isArray(data.individualPermissions) ||
    !data.individualPermissions.every(isValidPermission)
  ) {
    throw new Error(`Dokument użytkownika ${id} zawiera nieprawidłowe dane.`);
  }

  return {
    ...data,
    emailVerified:
      typeof data.emailVerified === 'boolean'
        ? data.emailVerified
        : data.status === 'pending'
        ? false
        : undefined,
    id,
    accountType:
      id === MAIN_ADMINISTRATOR_ID ? 'administrator' : data.accountType,
    roleIds: Array.from(new Set(data.roleIds)),
    individualPermissions: normalizePermissions(data.individualPermissions),
  } as User;
}

function timestampValue(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof value.toMillis === 'function'
  ) {
    return value.toMillis();
  }

  return 0;
}

function sameValues(first: readonly string[], second: readonly string[]) {
  return (
    first.length === second.length &&
    first.every((value) => second.includes(value))
  );
}

function generateTemporaryPassword() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  const random = Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');

  return `Aa1!${random}`;
}

export function getUserDisplayName(user: User) {
  return (
    user.displayName?.trim() ||
    `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
    user.email
  );
}

export function getUserInitials(user: User) {
  const firstName = user.firstName?.trim();
  const lastName = user.lastName?.trim();

  if (firstName && lastName) {
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
  }

  return (
    getUserDisplayName(user)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((value) => value.charAt(0))
      .join('')
      .toUpperCase() || '?'
  );
}

export function isProtectedUser(user: User) {
  return (
    user.id === MAIN_ADMINISTRATOR_ID ||
    user.protected !== false ||
    user.roleIds.includes(ADMINISTRATOR_ROLE_ID) ||
    user.individualPermissions.includes('*')
  );
}

export function isActiveUser(user: User) {
  return user.status === 'active' && !user.mustChangePassword;
}

export function isMainAdministrator(user: User) {
  return (
    user.id === MAIN_ADMINISTRATOR_ID &&
    user.status === 'active' &&
    user.protected === true &&
    user.roleIds.includes(ADMINISTRATOR_ROLE_ID) &&
    !user.mustChangePassword
  );
}

export function canManageUser(actor: User, target: User) {
  return (
    isMainAdministrator(actor) &&
    actor.id !== target.id &&
    !isProtectedUser(target)
  );
}

async function requireAdministrator() {
  const database = requireDatabase();
  const session = requireSession();

  if (session.uid !== MAIN_ADMINISTRATOR_ID) {
    throw new Error(
      'Operacja jest dostępna wyłącznie dla głównego administratora.'
    );
  }

  const [userSnapshot, roleSnapshot] = await Promise.all([
    getDocFromServer(doc(database, USERS_COLLECTION, session.uid)),
    getDocFromServer(doc(database, ROLES_COLLECTION, ADMINISTRATOR_ROLE_ID)),
  ]);

  if (!userSnapshot.exists() || !roleSnapshot.exists()) {
    throw new Error('Nie znaleziono konfiguracji administratora.');
  }

  const actor = parseUser(userSnapshot.id, userSnapshot.data());

  const role = roleSnapshot.data();

  if (
    !isMainAdministrator(actor) ||
    role.status !== 'active' ||
    role.type !== 'system' ||
    role.protected !== true ||
    !Array.isArray(role.permissions) ||
    !role.permissions.includes('*')
  ) {
    throw new Error('Nie masz uprawnień głównego administratora.');
  }

  return actor;
}

function assertManageableUser(
  actor: User,
  target: User,
  allowArchived = false
) {
  if (!canManageUser(actor, target)) {
    throw new Error('Nie można modyfikować własnego lub chronionego konta.');
  }

  if (!allowArchived && target.status === 'archived') {
    throw new Error('Najpierw przywróć zarchiwizowane konto.');
  }
}

async function validateAssignableRoles(roleIds: readonly string[]) {
  const database = requireDatabase();
  const normalized = validateRoleIds(roleIds);

  const snapshots = await Promise.all(
    normalized.map((roleId) =>
      getDocFromServer(doc(database, ROLES_COLLECTION, roleId))
    )
  );

  for (const snapshot of snapshots) {
    if (!snapshot.exists()) {
      throw new Error('Jedna z wybranych ról nie istnieje.');
    }

    const role = snapshot.data();

    if (
      role.status !== 'active' ||
      role.type !== 'custom' ||
      role.protected !== false ||
      !Array.isArray(role.permissions) ||
      role.permissions.includes('*') ||
      !role.permissions.every(isValidPermission)
    ) {
      throw new Error(
        'Można przypisywać wyłącznie aktywne i niechronione role.'
      );
    }
  }

  return normalized;
}

export function sortUsers(
  users: readonly User[],
  field: UserSortField = 'name',
  direction: UserSortDirection = 'asc'
): User[] {
  return [...users].sort((first, second) => {
    let result = 0;

    switch (field) {
      case 'name':
        result =
          first.lastName.localeCompare(second.lastName, 'pl') ||
          first.firstName.localeCompare(second.firstName, 'pl');
        break;

      case 'email':
        result = first.email.localeCompare(second.email, 'pl');
        break;

      case 'status':
        result = USER_STATUS_LABELS[first.status].localeCompare(
          USER_STATUS_LABELS[second.status],
          'pl'
        );
        break;

      case 'accountType':
        result = USER_ACCOUNT_TYPE_LABELS[first.accountType].localeCompare(
          USER_ACCOUNT_TYPE_LABELS[second.accountType],
          'pl'
        );
        break;

      case 'createdAt':
        result =
          timestampValue(first.createdAt) - timestampValue(second.createdAt);
        break;

      case 'lastLoginAt':
        result =
          timestampValue(first.lastLoginAt) -
          timestampValue(second.lastLoginAt);
        break;

      case 'roles':
        result = first.roleIds.length - second.roleIds.length;
        break;
    }

    if (result === 0) {
      result = getUserDisplayName(first).localeCompare(
        getUserDisplayName(second),
        'pl'
      );
    }

    if (result === 0) {
      result = first.id.localeCompare(second.id);
    }

    return direction === 'asc' ? result : -result;
  });
}

export function filterUsers(
  users: readonly User[],
  options: UserSearchOptions = {}
): User[] {
  const search = normalizeSearch(options.search || '');

  return users.filter((user) => {
    if (
      options.status &&
      options.status !== 'all' &&
      user.status !== options.status
    ) {
      return false;
    }

    if (
      options.accountType &&
      options.accountType !== 'all' &&
      user.accountType !== options.accountType
    ) {
      return false;
    }

    if (
      options.roleId &&
      options.roleId !== 'all' &&
      !user.roleIds.includes(options.roleId)
    ) {
      return false;
    }

    if (
      typeof options.protected === 'boolean' &&
      isProtectedUser(user) !== options.protected
    ) {
      return false;
    }

    if (search) {
      const searchable = normalizeSearch(
        [
          user.firstName,
          user.lastName,
          user.displayName,
          user.email,
          user.phoneNumber || '',
          `${user.lastName} ${user.firstName}`,
        ].join(' ')
      );

      if (!searchable.includes(search)) {
        return false;
      }
    }

    return true;
  });
}

export function getUsersStatistics(users: readonly User[]): UserStatistics {
  const statistics: UserStatistics = {
    total: users.length,
    active: 0,
    inactive: 0,
    blocked: 0,
    pending: 0,
    archived: 0,
    protected: 0,
    mdp: 0,
    osp: 0,
    external: 0,
    withoutRoles: 0,
    osp_management: 0,
    administrator: 0,
  };

  for (const user of users) {
    statistics[user.status] += 1;
    if (isMainAdministrator(user)) statistics.administrator += 1;
    else statistics[user.accountType] += 1;

    if (isProtectedUser(user)) {
      statistics.protected += 1;
    }

    if (user.roleIds.length === 0) {
      statistics.withoutRoles += 1;
    }
  }

  return statistics;
}

export function getUserRoles(user: User, roles: readonly Role[]): Role[] {
  const rolesById = new Map(roles.map((role) => [role.id, role]));

  return user.roleIds
    .map((roleId) => rolesById.get(roleId))
    .filter((role): role is Role => Boolean(role))
    .sort(
      (first, second) =>
        second.priority - first.priority ||
        first.name.localeCompare(second.name, 'pl')
    );
}

export function getUserRolePermissions(
  user: User,
  roles: readonly Role[]
): Permission[] {
  return normalizePermissions(
    getUserRoles(user, roles)
      .filter((role) => role.status === 'active')
      .flatMap((role) => role.permissions)
  );
}

export function getUserEffectivePermissions(
  user: User,
  roles: readonly Role[]
): Permission[] {
  if (!isActiveUser(user)) {
    return [];
  }

  const inherited = getUserRolePermissions(user, roles);

  if (isMainAdministrator(user) && inherited.includes('*')) {
    return ['*'];
  }

  return normalizePermissions([
    ...inherited.filter((permission) => permission !== '*'),
    ...user.individualPermissions.filter((permission) => permission !== '*'),
  ]);
}

export async function getUsers(): Promise<User[]> {
  try {
    requireSession();

    const database = requireDatabase();

    const snapshot = await getDocsFromServer(
      collection(database, USERS_COLLECTION)
    );

    return sortUsers(
      snapshot.docs.map((item) => parseUser(item.id, item.data()))
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getUserById(userId: string): Promise<User | null> {
  try {
    requireSession();

    const database = requireDatabase();

    validateId(userId, 'Identyfikator użytkownika');

    const snapshot = await getDocFromServer(
      doc(database, USERS_COLLECTION, userId)
    );

    return snapshot.exists() ? parseUser(snapshot.id, snapshot.data()) : null;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getUserBirthDate(userId: string): Promise<string | null> {
  try {
    await requireAdministrator();
    validateId(userId, 'Identyfikator użytkownika');
    const snapshot = await getDocFromServer(
      doc(requireDatabase(), 'userPrivateData', userId)
    );
    const birthDate = snapshot.data()?.birthDate;
    return typeof birthDate === 'string' && isValidBirthDate(birthDate)
      ? birthDate
      : null;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getUsersByIds(
  userIds: readonly string[]
): Promise<User[]> {
  const ids = Array.from(new Set(userIds));

  const users = await Promise.all(ids.map((userId) => getUserById(userId)));

  return sortUsers(users.filter((user): user is User => user !== null));
}

export async function getActiveUsers(): Promise<User[]> {
  const users = await getUsers();

  return users.filter((user) => user.status === 'active');
}

export async function getUsersByRole(roleId: string): Promise<User[]> {
  validateId(roleId, 'Identyfikator roli');

  const users = await getUsers();

  return users.filter((user) => user.roleIds.includes(roleId));
}

export async function getUserByEmail(email: string): Promise<User | null> {
  await requireAdministrator();
  const normalized = validateEmail(email);
  const users = await getUsers();

  return users.find((user) => user.email.toLowerCase() === normalized) ?? null;
}

export function subscribeToUsers(
  onChange: UserListener,
  onError: UserErrorListener
): Unsubscribe {
  try {
    requireSession();

    const database = requireDatabase();

    return onSnapshot(
      collection(database, USERS_COLLECTION),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
          return;
        }

        try {
          const users = snapshot.docs.map((item) =>
            parseUser(item.id, item.data())
          );

          onChange(sortUsers(users));
        } catch (error) {
          onError(normalizeError(error));
        }
      },
      (error) => {
        onError(normalizeError(error));
      }
    );
  } catch (error) {
    onError(normalizeError(error));

    return () => undefined;
  }
}

export function subscribeToUser(
  userId: string,
  onChange: (user: User | null) => void,
  onError: UserErrorListener
): Unsubscribe {
  try {
    requireSession();

    const database = requireDatabase();

    validateId(userId, 'Identyfikator użytkownika');

    return onSnapshot(
      doc(database, USERS_COLLECTION, userId),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
          return;
        }

        try {
          onChange(
            snapshot.exists() ? parseUser(snapshot.id, snapshot.data()) : null
          );
        } catch (error) {
          onError(normalizeError(error));
        }
      },
      (error) => {
        onError(normalizeError(error));
      }
    );
  } catch (error) {
    onError(normalizeError(error));

    return () => undefined;
  }
}

function validatePrivateData(
  accountType: UserAccountType,
  input: {
    birthDate?: string | null;
    guardianFirstName?: string | null;
    guardianLastName?: string | null;
    guardianPhoneNumber?: string | null;
  }
) {
  const raw = input.birthDate?.trim() ?? '';
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(raw);
  const iso = match ? `${match[3]}-${match[2]}-${match[1]}` : raw;
  const date = new Date(`${iso}T00:00:00Z`);
  if (
    !isValidBirthDate(iso) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== iso ||
    date > new Date()
  ) {
    throw new Error('Podaj prawidłową datę urodzenia.');
  }
  const today = new Date();
  let age = today.getFullYear() - date.getUTCFullYear();
  if (
    today.getMonth() < date.getUTCMonth() ||
    (today.getMonth() === date.getUTCMonth() &&
      today.getDate() < date.getUTCDate())
  )
    age--;
  const hasGuardian = Boolean(
    input.guardianFirstName?.trim() ||
      input.guardianLastName?.trim() ||
      input.guardianPhoneNumber?.trim()
  );
  if (accountType !== 'mdp' || age >= 18 || !hasGuardian)
    return { birthDate: iso, guardian: null };
  const phone = (input.guardianPhoneNumber ?? '').replace(/\s/g, '');
  if (!/^\+48\d{9}$/.test(phone))
    throw new Error(
      'Podaj numer telefonu opiekuna w formacie +48 XXX XXX XXX.'
    );
  return {
    birthDate: iso,
    guardian: {
      firstName: validateName(input.guardianFirstName ?? '', 'Imię opiekuna'),
      lastName: validateName(input.guardianLastName ?? '', 'Nazwisko opiekuna'),
      phoneNumber: phone,
    },
  };
}

export async function resendUserInvitation(userId: string): Promise<void> {
  try {
    const actor = await requireAdministrator();
    const target = await getUserById(userId);
    if (!target) throw new Error('Nie znaleziono użytkownika.');
    assertManageableUser(actor, target);
    if (target.status !== 'pending' || target.emailVerified === true) {
      throw new Error('Zaproszenie można wysłać tylko dla oczekującego konta.');
    }
    throw new Error(
      'Ponowne wysłanie standardowej weryfikacji wymaga sesji użytkownika lub zaufanego backendu.'
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function createUser(
  input: CreateUserInput
): Promise<CreateUserResult> {
  try {
    const database = requireDatabase();
    const actor = await requireAdministrator();

    if (!app) {
      throw new Error('Firebase jest niedostępny.');
    }

    const email = validateEmail(input.email);
    const firstName = validateName(input.firstName, 'Imię');
    const lastName = validateName(input.lastName, 'Nazwisko');

    const accountType = validateAccountType(input.accountType);

    if (
      String(accountType) === 'administrator' ||
      String(accountType) === 'external'
    ) {
      throw new Error('Nie można utworzyć konta tego typu.');
    }
    const phoneNumber = validatePhone(input.phoneNumber);
    if (accountType !== 'mdp' && !phoneNumber) {
      throw new Error('Podaj numer telefonu druha OSP.');
    }
    const privateInput = input as CreateUserInput & {
      birthDate?: string | null;
      guardianFirstName?: string | null;
      guardianLastName?: string | null;
      guardianPhoneNumber?: string | null;
    };
    const privateData = validatePrivateData(accountType, {
      ...privateInput,
      guardianFirstName:
        privateInput.guardianFirstName ?? input.guardian?.firstName,
      guardianLastName:
        privateInput.guardianLastName ?? input.guardian?.lastName,
      guardianPhoneNumber:
        privateInput.guardianPhoneNumber ?? input.guardian?.phoneNumber,
    });
    const memberId = validateMemberId(input.memberId);

    const roleIds = await validateAssignableRoles(input.roleIds || []);

    const individualPermissions = validatePermissions(
      input.individualPermissions || []
    );

    const existingUser = await getUserByEmail(email);

    if (existingUser) {
      throw new Error('Użytkownik z tym adresem e-mail już istnieje.');
    }

    const secondaryApp = initializeApp(
      app.options,
      `user-creation-${crypto.randomUUID()}`
    );

    const secondaryAuth = getAuth(secondaryApp);

    let createdUserId: string | null = null;
    let profileCreated = false;

    try {
      secondaryAuth.languageCode = 'pl';
      await setPersistence(secondaryAuth, inMemoryPersistence);
      const credential = await createUserWithEmailAndPassword(
        secondaryAuth,
        email,
        generateTemporaryPassword()
      );

      createdUserId = credential.user.uid;

      if (requireSession().uid !== actor.id) {
        throw new Error('Sesja administratora została zmieniona.');
      }

      await runTransaction(database, async (transaction) => {
        const auditLogId = writeUserAudit(
          transaction,
          actor,
          createdUserId!,
          'create',
          'Utworzono użytkownika'
        );

        transaction.set(doc(database, USERS_COLLECTION, createdUserId!), {
          email,
          firstName,
          lastName,
          displayName: `${firstName} ${lastName}`,
          photoURL: null,
          phoneNumber,
          accountType,
          status: 'pending',
          roleIds,
          individualPermissions,
          memberId,
          protected: false,
          mustChangePassword: false,
          createdAt: serverTimestamp(),
          createdBy: actor.id,
          updatedAt: null,
          updatedBy: null,
          lastLoginAt: null,
          activatedAt: null,
          activatedBy: null,
          deactivatedAt: null,
          deactivatedBy: null,
          archivedAt: null,
          archivedBy: null,
          auditLogId,
        });

        {
          transaction.set(doc(database, 'userPrivateData', createdUserId!), {
            birthDate: privateData.birthDate,
            updatedAt: serverTimestamp(),
            updatedBy: actor.id,
          });
        }
        if (privateData.guardian) {
          transaction.set(doc(database, 'userGuardianData', createdUserId!), {
            ...privateData.guardian,
            updatedAt: serverTimestamp(),
            updatedBy: actor.id,
          });
        }
      });
      profileCreated = true;
      let verificationEmailSent = false;
      let invitationError: string | undefined;
      try {
        await sendEmailVerification(credential.user);
        verificationEmailSent = true;
      } catch (error) {
        console.error(
          'Nie udało się wysłać wiadomości weryfikacyjnej:',
          error instanceof FirebaseError ? error.code : 'unknown'
        );
        invitationError = normalizeError(error).message;
        verificationEmailSent = false;
      }

      return {
        userId: createdUserId,
        email,
        resetEmailSent: false,
        verificationEmailSent,
        invitationError,
      };
    } catch (error) {
      if (createdUserId && !profileCreated) {
        let removed = false;

        try {
          if (secondaryAuth.currentUser?.uid === createdUserId) {
            await secondaryAuth.currentUser.delete();
            removed = true;
          }
        } catch {
          removed = false;
        }

        if (!removed) {
          throw new Error(
            `Nie udało się utworzyć profilu ani wycofać konta Authentication. Sprawdź konto ${email} w konsoli Firebase.`
          );
        }
      }

      throw error;
    } finally {
      try {
        await signOut(secondaryAuth);
      } catch {
        undefined;
      }

      try {
        await deleteApp(secondaryApp);
      } catch {
        undefined;
      }
    }
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateUser(
  userId: string,
  input: UpdateUserInput
): Promise<void> {
  try {
    const database = requireDatabase();
    const actor = await requireAdministrator();

    validateId(userId, 'Identyfikator użytkownika');

    const reference = doc(database, USERS_COLLECTION, userId);

    await runTransaction(database, async (transaction) => {
      const snapshot = await transaction.get(reference);

      if (!snapshot.exists()) {
        throw new Error('Użytkownik nie istnieje.');
      }

      const previousData = snapshot.data();
      const target = parseUser(snapshot.id, previousData);

      assertManageableUser(actor, target);

      const changes: Record<string, unknown> = {};

      if (input.firstName !== undefined) {
        changes.firstName = validateName(input.firstName, 'Imię');
      }

      if (input.lastName !== undefined) {
        changes.lastName = validateName(input.lastName, 'Nazwisko');
      }

      if (input.displayName !== undefined) {
        changes.displayName = validateDisplayName(input.displayName);
      } else if (
        input.firstName !== undefined ||
        input.lastName !== undefined
      ) {
        changes.displayName = `${changes.firstName ?? target.firstName} ${
          changes.lastName ?? target.lastName
        }`;
      }

      if (input.phoneNumber !== undefined) {
        const phone = validatePhone(input.phoneNumber);
        if (['osp', 'osp_management'].includes(target.accountType) && !phone) {
          throw new Error('Numer telefonu druha OSP jest wymagany.');
        }
        changes.phoneNumber = phone;
      }

      if (input.photoURL !== undefined) {
        changes.photoURL = validatePhotoURL(input.photoURL);
      }

      if (input.accountType !== undefined) {
        if (input.accountType !== target.accountType)
          throw new Error(
            'Zmiana grupy wymaga osobnej procedury aktualizacji danych prywatnych.'
          );
      }

      if (input.memberId !== undefined) {
        changes.memberId = validateMemberId(input.memberId);
      }

      const privateReference = doc(database, 'userPrivateData', userId);
      let birthDateChanged = false;

      if (input.birthDate !== undefined) {
        if (!isValidBirthDate(input.birthDate)) {
          throw new Error('Podaj prawidłową datę urodzenia.');
        }

        const privateSnapshot = await transaction.get(privateReference);
        birthDateChanged =
          !privateSnapshot.exists() ||
          privateSnapshot.data()?.birthDate !== input.birthDate;
      }

      for (const [key, value] of Object.entries(changes)) {
        if (previousData[key] === value) {
          delete changes[key];
        }
      }

      const profileChanged = Object.keys(changes).length > 0;

      if (!profileChanged && !birthDateChanged) {
        return;
      }

      const auditLogId = writeUserAudit(
        transaction,
        actor,
        userId,
        'update',
        'Edytowano dane użytkownika'
      );

      if (birthDateChanged) {
        transaction.set(
          privateReference,
          {
            birthDate: input.birthDate,
            updatedAt: serverTimestamp(),
            updatedBy: actor.id,
            auditLogId,
          },
          { merge: true }
        );
      }

      if (profileChanged) {
        transaction.update(reference, {
          ...changes,
          updatedAt: serverTimestamp(),
          updatedBy: actor.id,
          auditLogId,
        });
      }
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateUserGroup(
  input: UpdateUserGroupInput
): Promise<void> {
  try {
    const database = requireDatabase();
    const actor = await requireAdministrator();
    validateId(input.userId, 'Identyfikator użytkownika');
    const reference = doc(database, USERS_COLLECTION, input.userId);
    const privateReference = doc(database, 'userPrivateData', input.userId);
    await runTransaction(database, async (transaction) => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists()) throw new Error('Użytkownik nie istnieje.');
      const target = parseUser(snapshot.id, snapshot.data());
      assertManageableUser(actor, target);
      const errors = validateUserGroupChange(target, input);
      if (errors.length) throw new Error(errors[0]);
      const privateSnapshot = await transaction.get(privateReference);
      const birthDate = privateSnapshot.data()?.birthDate;
      if (typeof birthDate !== 'string' || !isValidBirthDate(birthDate)) {
        throw new Error(
          'Uzupełnij datę urodzenia w edycji użytkownika przed zmianą grupy.'
        );
      }
      if (target.accountType === input.accountType) return;

      const auditLogId = writeUserAudit(
        transaction,
        actor,
        input.userId,
        'update',
        'Zmieniono grupę użytkownika'
      );

      transaction.update(reference, {
        accountType: input.accountType,
        updatedAt: serverTimestamp(),
        updatedBy: actor.id,
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateUserRoles(
  input: UpdateUserRolesInput
): Promise<void> {
  try {
    const database = requireDatabase();
    const actor = await requireAdministrator();

    validateId(input.userId, 'Identyfikator użytkownika');

    const roleIds = await validateAssignableRoles(input.roleIds);

    const reference = doc(database, USERS_COLLECTION, input.userId);

    await runTransaction(database, async (transaction) => {
      const snapshot = await transaction.get(reference);

      if (!snapshot.exists()) {
        throw new Error('Użytkownik nie istnieje.');
      }

      const target = parseUser(snapshot.id, snapshot.data());

      assertManageableUser(actor, target);

      if (sameValues(target.roleIds, roleIds)) {
        return;
      }

      const auditLogId = writeUserAudit(
        transaction,
        actor,
        input.userId,
        'update',
        'Zmieniono role użytkownika'
      );

      transaction.update(reference, {
        roleIds,
        updatedAt: serverTimestamp(),
        updatedBy: actor.id,
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateUserPermissions(
  input: UpdateUserPermissionsInput
): Promise<void> {
  try {
    const database = requireDatabase();
    const actor = await requireAdministrator();

    validateId(input.userId, 'Identyfikator użytkownika');

    const individualPermissions = validatePermissions(
      input.individualPermissions
    );

    const reference = doc(database, USERS_COLLECTION, input.userId);

    await runTransaction(database, async (transaction) => {
      const snapshot = await transaction.get(reference);

      if (!snapshot.exists()) {
        throw new Error('Użytkownik nie istnieje.');
      }

      const target = parseUser(snapshot.id, snapshot.data());

      assertManageableUser(actor, target);

      if (sameValues(target.individualPermissions, individualPermissions)) {
        return;
      }

      const auditLogId = writeUserAudit(
        transaction,
        actor,
        input.userId,
        'update',
        'Zmieniono uprawnienia użytkownika'
      );

      transaction.update(reference, {
        individualPermissions,
        updatedAt: serverTimestamp(),
        updatedBy: actor.id,
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateUserStatus(
  input: UpdateUserStatusInput
): Promise<void> {
  try {
    const database = requireDatabase();
    const actor = await requireAdministrator();

    validateId(input.userId, 'Identyfikator użytkownika');

    const status = validateStatus(input.status);

    const reference = doc(database, USERS_COLLECTION, input.userId);

    await runTransaction(database, async (transaction) => {
      const snapshot = await transaction.get(reference);

      if (!snapshot.exists()) {
        throw new Error('Użytkownik nie istnieje.');
      }

      const target = parseUser(snapshot.id, snapshot.data());

      assertManageableUser(actor, target, true);

      if (target.status === status) {
        return;
      }

      const transitions: Record<UserStatus, UserStatus[]> = {
        active: ['inactive', 'blocked', 'archived'],
        inactive: ['active', 'blocked', 'archived'],
        blocked: ['inactive', 'archived'],
        pending: ['active', 'inactive', 'blocked', 'archived'],
        archived: ['inactive'],
      };

      if (!transitions[target.status].includes(status)) {
        throw new Error('Nie można zmienić statusu konta w ten sposób.');
      }

      const changes: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
        updatedBy: actor.id,
      };

      if (status === 'active' && target.emailVerified !== true) {
        throw new Error(
          'Najpierw potwierdź weryfikację adresu e-mail użytkownika.'
        );
      }

      if (status === 'active') {
        changes.activatedAt = serverTimestamp();
        changes.activatedBy = actor.id;
        changes.deactivatedAt = null;
        changes.deactivatedBy = null;
        changes.archivedAt = null;
        changes.archivedBy = null;
      }

      if (status === 'inactive' || status === 'blocked') {
        changes.deactivatedAt = serverTimestamp();
        changes.deactivatedBy = actor.id;
        changes.archivedAt = null;
        changes.archivedBy = null;
      }

      if (status === 'archived') {
        changes.archivedAt = serverTimestamp();
        changes.archivedBy = actor.id;
        changes.deactivatedAt = serverTimestamp();
        changes.deactivatedBy = actor.id;
      }

      const audit = userStatusAudit(target.status, status);
      const auditLogId = writeUserAudit(
        transaction,
        actor,
        input.userId,
        audit.action,
        audit.description
      );

      transaction.update(reference, {
        ...changes,
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function activateUser(userId: string): Promise<void> {
  return updateUserStatus({
    userId,
    status: 'active',
  });
}

export async function deactivateUser(userId: string): Promise<void> {
  return updateUserStatus({
    userId,
    status: 'inactive',
  });
}

export async function blockUser(userId: string): Promise<void> {
  return updateUserStatus({
    userId,
    status: 'blocked',
  });
}

export async function unblockUser(userId: string): Promise<void> {
  const user = await getUserById(userId);

  if (!user || user.status !== 'blocked') {
    throw new Error('Konto nie jest zablokowane.');
  }

  return updateUserStatus({
    userId,
    status: 'inactive',
  });
}

export async function archiveUser(userId: string): Promise<void> {
  return updateUserStatus({
    userId,
    status: 'archived',
  });
}

export async function restoreUser(userId: string): Promise<void> {
  const user = await getUserById(userId);

  if (!user || user.status !== 'archived') {
    throw new Error('Konto nie jest zarchiwizowane.');
  }

  return updateUserStatus({
    userId,
    status: 'inactive',
  });
}

export async function resetUserPassword(userId: string): Promise<void> {
  try {
    const actor = await requireAdministrator();
    const authentication = requireAuth();

    const target = await getUserById(userId);

    if (!target) {
      throw new Error('Użytkownik nie istnieje.');
    }

    assertManageableUser(actor, target);

    if (target.status !== 'active' || target.emailVerified !== true) {
      throw new Error(
        'Link do ustawienia hasła można wysłać tylko dla aktywnego konta ze zweryfikowanym adresem e-mail.'
      );
    }

    authentication.languageCode = 'pl';
    await sendPasswordResetEmail(authentication, validateEmail(target.email));
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function deleteUser(userId: string): Promise<void> {
  validateId(userId, 'Identyfikator użytkownika');

  await requireAdministrator();

  throw new Error(
    'Trwałe usuwanie kont jest niedostępne w tym module. Zarchiwizuj użytkownika lub skorzystaj z konsoli Firebase.'
  );
}

export const usersService = {
  getUsers,
  getUserById,
  getUserBirthDate,
  getUsersByIds,
  getActiveUsers,
  getUsersByRole,
  getUserByEmail,
  subscribeToUsers,
  subscribeToUser,
  createUser,
  resendUserInvitation,
  updateUser,
  updateUserGroup,
  updateUserRoles,
  updateUserPermissions,
  updateUserStatus,
  activateUser,
  deactivateUser,
  blockUser,
  unblockUser,
  archiveUser,
  restoreUser,
  resetUserPassword,
  deleteUser,
  sortUsers,
  filterUsers,
  getUsersStatistics,
  getUserDisplayName,
  getUserInitials,
  getUserRoles,
  getUserRolePermissions,
  getUserEffectivePermissions,
  isProtectedUser,
  isActiveUser,
  isMainAdministrator,
  canManageUser,
};

export default usersService;

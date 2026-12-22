import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  query,
  where,
  runTransaction,
  serverTimestamp,
  type DocumentData,
  type Transaction,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';

import { FirebaseError } from 'firebase/app';

import { auth, db, configured } from '../lib/firebase';
import { AUDIT_COLLECTION } from '../types/audit';

import { normalizePermissions, isValidPermission } from '../config/permissions';

import type {
  Role,
  RoleDocument,
  RoleStatus,
  RoleSummary,
  CreateRoleInput,
  UpdateRoleInput,
  AssignRolesInput,
} from '../types/role';

import type { PermissionList } from '../types/permission';

const ROLES_COLLECTION = 'roles';
const USERS_COLLECTION = 'users';
const ADMINISTRATOR_ROLE_ID = 'administrator';
const ADMINISTRATOR_USER_ID = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';
const MAX_ROLES_PER_USER = 5;

type RoleListener = (roles: Role[]) => void;

type RoleErrorListener = (error: Error) => void;

type RoleSearchOptions = {
  search?: string;
  status?: RoleStatus | 'all';
  type?: 'system' | 'custom' | 'all';
};

type RoleUsage = {
  roleId: string;
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
};

function requireDatabase() {
  if (!configured || !db) {
    throw new Error('Baza danych Firebase nie została skonfigurowana.');
  }

  return db;
}

function requireAuthenticatedUser() {
  if (!configured || !auth?.currentUser) {
    throw new Error('Musisz być zalogowany, aby wykonać tę operację.');
  }

  return auth.currentUser;
}

function requireAdministrator() {
  const user = requireAuthenticatedUser();

  if (user.uid !== ADMINISTRATOR_USER_ID) {
    throw new Error(
      'Operacja jest dostępna wyłącznie dla głównego administratora.'
    );
  }

  return user.uid;
}

type RoleAuditAction = 'create' | 'update' | 'activate' | 'archive';

async function readAuditActorName(
  transaction: Transaction,
  uid: string
): Promise<string> {
  const session = requireAuthenticatedUser();

  if (session.uid !== uid || !session.emailVerified) {
    throw new Error('Sesja administratora została zmieniona.');
  }

  const snapshot = await transaction.get(
    doc(requireDatabase(), USERS_COLLECTION, uid)
  );

  if (!snapshot.exists()) {
    throw new Error('Nie znaleziono profilu administratora.');
  }

  const actor = snapshot.data();

  if (
    actor.status !== 'active' ||
    actor.mustChangePassword !== false ||
    actor.protected !== true ||
    !Array.isArray(actor.roleIds) ||
    !actor.roleIds.includes(ADMINISTRATOR_ROLE_ID) ||
    typeof actor.displayName !== 'string' ||
    !actor.displayName.trim() ||
    actor.displayName.length > 160
  ) {
    throw new Error('Profil administratora nie jest gotowy do pracy.');
  }

  return actor.displayName;
}

function writeRoleAudit(
  transaction: Transaction,
  uid: string,
  actorName: string,
  module: 'permissions' | 'users',
  action: RoleAuditAction,
  targetId: string,
  targetName: string | null,
  description: string
): string {
  const session = requireAuthenticatedUser();

  if (session.uid !== uid || !session.emailVerified) {
    throw new Error('Sesja administratora została zmieniona.');
  }

  const reference = doc(collection(requireDatabase(), AUDIT_COLLECTION));

  transaction.set(reference, {
    module,
    action,
    actorId: uid,
    actorName,
    targetId,
    targetName,
    description,
    createdAt: serverTimestamp(),
  });

  return reference.id;
}

function roleValueEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;

  return (
    Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((value, index) => value === b[index])
  );
}

function roleStatusAudit(
  previous: RoleStatus,
  next: RoleStatus
): {
  action: RoleAuditAction;
  description: string;
} {
  if (next === 'active') {
    return { action: 'activate', description: 'Aktywowano rolę' };
  }

  if (next === 'archived') {
    return { action: 'archive', description: 'Zarchiwizowano rolę' };
  }

  return {
    action: 'update',
    description:
      previous === 'archived'
        ? 'Przywrócono rolę z archiwum'
        : 'Dezaktywowano rolę',
  };
}

function getRolesCollection() {
  return collection(requireDatabase(), ROLES_COLLECTION);
}

function getRoleReference(roleId: string) {
  validateRoleId(roleId);

  return doc(requireDatabase(), ROLES_COLLECTION, roleId);
}

function validateRoleId(roleId: string) {
  if (typeof roleId !== 'string' || !roleId.trim() || roleId.includes('/')) {
    throw new Error('Nieprawidłowy identyfikator roli.');
  }
}

function validateUserId(userId: string) {
  if (typeof userId !== 'string' || !userId.trim() || userId.includes('/')) {
    throw new Error('Nieprawidłowy identyfikator użytkownika.');
  }
}

function validateRoleName(name: string) {
  const value = name.trim();

  if (value.length < 2) {
    throw new Error('Nazwa roli musi zawierać co najmniej 2 znaki.');
  }

  if (value.length > 60) {
    throw new Error('Nazwa roli nie może przekraczać 60 znaków.');
  }

  return value;
}

function validateDescription(description: string) {
  const value = description.trim();

  if (value.length > 500) {
    throw new Error('Opis roli nie może przekraczać 500 znaków.');
  }

  return value;
}

function validateColor(color: string) {
  const value = color.trim();

  if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new Error('Nieprawidłowy kolor roli.');
  }

  return value.toLowerCase();
}

function validatePriority(priority: number) {
  if (!Number.isInteger(priority) || priority < 0 || priority > 999) {
    throw new Error('Priorytet roli musi być liczbą całkowitą od 0 do 999.');
  }

  return priority;
}

function validatePermissions(permissions: readonly string[]): PermissionList {
  if (!Array.isArray(permissions)) {
    throw new Error('Nieprawidłowa lista uprawnień.');
  }

  if (permissions.some((permission) => !isValidPermission(permission))) {
    throw new Error('Lista zawiera nieznane uprawnienia.');
  }

  const normalized = normalizePermissions(permissions);

  if (normalized.includes('*')) {
    throw new Error(
      'Pełne uprawnienia są zarezerwowane dla chronionej roli administratora.'
    );
  }

  return normalized;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'permission-denied':
        return 'Nie posiadasz uprawnień do wykonania tej operacji.';

      case 'unauthenticated':
        return 'Twoja sesja wygasła. Zaloguj się ponownie.';

      case 'not-found':
        return 'Nie znaleziono wskazanego zasobu.';

      case 'already-exists':
        return 'Rola o podanej nazwie już istnieje.';

      case 'invalid-argument':
        return 'Przekazano nieprawidłowe dane.';

      case 'failed-precondition':
        return 'Nie można wykonać operacji w aktualnym stanie zasobu.';

      case 'resource-exhausted':
        return 'Przekroczono dostępny limit operacji.';

      case 'unavailable':
        return 'Usługa jest chwilowo niedostępna.';

      case 'deadline-exceeded':
        return 'Przekroczono czas oczekiwania na odpowiedź.';

      default:
        return 'Wystąpił błąd podczas komunikacji z Firebase.';
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Wystąpił nieoczekiwany błąd.';
}

function normalizeError(error: unknown): Error {
  return new Error(getErrorMessage(error));
}

function parseRole(id: string, data: DocumentData): Role {
  if (
    typeof data.name !== 'string' ||
    typeof data.description !== 'string' ||
    typeof data.color !== 'string' ||
    !['system', 'custom'].includes(data.type) ||
    !['active', 'inactive', 'archived'].includes(data.status) ||
    !Array.isArray(data.permissions) ||
    data.permissions.some(
      (permission: unknown) => !isValidPermission(permission)
    ) ||
    !Number.isInteger(data.priority) ||
    typeof data.protected !== 'boolean'
  ) {
    throw new Error(`Rola ${id} posiada nieprawidłową strukturę danych.`);
  }

  const roleData = data as RoleDocument;

  return {
    ...roleData,
    id,
    permissions: normalizePermissions(roleData.permissions),
  };
}

function mapRoleDocument(snapshot: QueryDocumentSnapshot<DocumentData>): Role {
  return parseRole(snapshot.id, snapshot.data());
}

export function sortRoles(roles: readonly Role[]): Role[] {
  return [...roles].sort((first, second) => {
    if (first.id === ADMINISTRATOR_ROLE_ID) {
      return second.id === ADMINISTRATOR_ROLE_ID ? 0 : -1;
    }

    if (second.id === ADMINISTRATOR_ROLE_ID) {
      return 1;
    }

    if (first.protected !== second.protected) {
      return first.protected ? -1 : 1;
    }

    if (first.priority !== second.priority) {
      return second.priority - first.priority;
    }

    return first.name.localeCompare(second.name, 'pl', {
      sensitivity: 'base',
    });
  });
}

export function filterRoles(
  roles: readonly Role[],
  options: RoleSearchOptions = {}
): Role[] {
  const search = options.search?.trim().toLocaleLowerCase('pl');

  return sortRoles(
    roles.filter((role) => {
      if (
        options.status &&
        options.status !== 'all' &&
        role.status !== options.status
      ) {
        return false;
      }

      if (
        options.type &&
        options.type !== 'all' &&
        role.type !== options.type
      ) {
        return false;
      }

      if (!search) {
        return true;
      }

      const searchableText = [
        role.id,
        role.name,
        role.description,
        ...role.permissions,
      ]
        .join(' ')
        .toLocaleLowerCase('pl');

      return searchableText.includes(search);
    })
  );
}

export function isProtectedRole(role: Role): boolean {
  return (
    role.protected ||
    role.type === 'system' ||
    role.id === ADMINISTRATOR_ROLE_ID ||
    role.permissions.includes('*')
  );
}

export function isAdministratorRole(role: Role): boolean {
  return role.id === ADMINISTRATOR_ROLE_ID;
}

export function toRoleSummary(role: Role): RoleSummary {
  return {
    id: role.id,
    name: role.name,
    color: role.color,
    status: role.status,
    priority: role.priority,
  };
}

export async function getRoles(): Promise<Role[]> {
  try {
    requireAuthenticatedUser();

    const snapshot = await getDocsFromServer(getRolesCollection());

    return sortRoles(snapshot.docs.map(mapRoleDocument));
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getRoleById(roleId: string): Promise<Role | null> {
  try {
    requireAuthenticatedUser();

    const snapshot = await getDocFromServer(getRoleReference(roleId));

    if (!snapshot.exists()) {
      return null;
    }

    return parseRole(snapshot.id, snapshot.data());
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getRolesByIds(
  roleIds: readonly string[]
): Promise<Role[]> {
  try {
    requireAuthenticatedUser();

    const uniqueRoleIds = [...new Set(roleIds)];

    if (uniqueRoleIds.length > MAX_ROLES_PER_USER) {
      throw new Error('Użytkownik może posiadać maksymalnie 5 ról.');
    }

    const roles = await Promise.all(
      uniqueRoleIds.map((roleId) => getRoleById(roleId))
    );

    if (roles.some((role) => role === null)) {
      throw new Error('Nie znaleziono jednej z przypisanych ról.');
    }

    return sortRoles(roles.filter((role): role is Role => role !== null));
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getActiveRoles(): Promise<Role[]> {
  try {
    requireAuthenticatedUser();

    const rolesQuery = query(
      getRolesCollection(),
      where('status', '==', 'active')
    );

    const snapshot = await getDocsFromServer(rolesQuery);

    return sortRoles(snapshot.docs.map(mapRoleDocument));
  } catch (error) {
    throw normalizeError(error);
  }
}

export function subscribeToRoles(
  onChange: RoleListener,
  onError: RoleErrorListener
): Unsubscribe {
  try {
    requireAuthenticatedUser();

    return onSnapshot(
      getRolesCollection(),
      {
        includeMetadataChanges: true,
      },
      (snapshot) => {
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
          return;
        }

        try {
          const roles = sortRoles(snapshot.docs.map(mapRoleDocument));

          onChange(roles);
        } catch (error) {
          onChange([]);
          onError(normalizeError(error));
        }
      },
      (error) => {
        onChange([]);
        onError(normalizeError(error));
      }
    );
  } catch (error) {
    onChange([]);
    onError(normalizeError(error));

    return () => {};
  }
}

export function subscribeToRole(
  roleId: string,
  onChange: (role: Role | null) => void,
  onError: RoleErrorListener
): Unsubscribe {
  try {
    requireAuthenticatedUser();

    return onSnapshot(
      getRoleReference(roleId),
      {
        includeMetadataChanges: true,
      },
      (snapshot) => {
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
          return;
        }

        if (!snapshot.exists()) {
          onChange(null);

          return;
        }

        try {
          onChange(parseRole(snapshot.id, snapshot.data()));
        } catch (error) {
          onChange(null);
          onError(normalizeError(error));
        }
      },
      (error) => {
        onChange(null);
        onError(normalizeError(error));
      }
    );
  } catch (error) {
    onChange(null);
    onError(normalizeError(error));

    return () => {};
  }
}

export async function getRoleUsage(roleId: string): Promise<RoleUsage> {
  try {
    requireAuthenticatedUser();
    validateRoleId(roleId);

    const usersQuery = query(
      collection(requireDatabase(), USERS_COLLECTION),
      where('roleIds', 'array-contains', roleId)
    );

    const snapshot = await getDocsFromServer(usersQuery);

    const activeUsers = snapshot.docs.filter(
      (userDocument) => userDocument.data().status === 'active'
    ).length;

    return {
      roleId,
      totalUsers: snapshot.size,
      activeUsers,
      inactiveUsers: snapshot.size - activeUsers,
    };
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getAllRolesUsage(): Promise<Record<string, RoleUsage>> {
  try {
    requireAuthenticatedUser();

    const roles = await getRoles();

    const usersSnapshot = await getDocsFromServer(
      collection(requireDatabase(), USERS_COLLECTION)
    );

    const usage: Record<string, RoleUsage> = Object.create(null);

    for (const role of roles) {
      usage[role.id] = {
        roleId: role.id,
        totalUsers: 0,
        activeUsers: 0,
        inactiveUsers: 0,
      };
    }

    for (const userDocument of usersSnapshot.docs) {
      const user = userDocument.data();

      if (!Array.isArray(user.roleIds)) {
        continue;
      }

      const roleIds = [
        ...new Set(
          user.roleIds.filter(
            (roleId: unknown): roleId is string => typeof roleId === 'string'
          )
        ),
      ];

      for (const roleId of roleIds) {
        if (!usage[roleId]) {
          continue;
        }

        usage[roleId].totalUsers += 1;

        if (user.status === 'active') {
          usage[roleId].activeUsers += 1;
        } else {
          usage[roleId].inactiveUsers += 1;
        }
      }
    }

    return usage;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function createRole(input: CreateRoleInput): Promise<string> {
  try {
    const uid = requireAdministrator();
    const reference = doc(getRolesCollection());
    const data = {
      name: validateRoleName(input.name),
      description: validateDescription(input.description),
      color: validateColor(input.color),
      permissions: validatePermissions(input.permissions),
      priority: validatePriority(input.priority),
      type: 'custom',
      status: 'active',
      protected: false,
      createdAt: serverTimestamp(),
      createdBy: uid,
      updatedAt: null,
      updatedBy: null,
      archivedAt: null,
      archivedBy: null,
    };

    await runTransaction(requireDatabase(), async (transaction) => {
      const actorName = await readAuditActorName(transaction, uid);
      const auditLogId = writeRoleAudit(
        transaction,
        uid,
        actorName,
        'permissions',
        'create',
        reference.id,
        data.name,
        'Utworzono rolę'
      );

      transaction.set(reference, {
        ...data,
        auditLogId,
      });
    });

    return reference.id;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateRole(
  roleId: string,
  input: UpdateRoleInput
): Promise<void> {
  validateRoleId(roleId);

  const role = await getRoleById(roleId);

  if (!role) {
    throw new Error('Nie znaleziono wskazanej roli.');
  }

  if (isProtectedRole(role)) {
    throw new Error('Nie można modyfikować chronionej roli systemowej.');
  }

  const changes: UpdateRoleInput = {};

  if (input.name !== undefined) {
    changes.name = validateRoleName(input.name);
  }

  if (input.description !== undefined) {
    changes.description = validateDescription(input.description);
  }

  if (input.color !== undefined) {
    changes.color = validateColor(input.color);
  }

  if (input.permissions !== undefined) {
    changes.permissions = validatePermissions(input.permissions);
  }

  if (input.priority !== undefined) {
    changes.priority = validatePriority(input.priority);
  }

  if (input.status !== undefined) {
    throw new Error(
      'Status roli należy zmieniać za pomocą dedykowanej operacji.'
    );
  }

  if (Object.keys(changes).length === 0) {
    return;
  }

  try {
    const uid = requireAdministrator();
    const reference = getRoleReference(roleId);

    await runTransaction(requireDatabase(), async (transaction) => {
      const snapshot = await transaction.get(reference);
      if (
        !snapshot.exists() ||
        isProtectedRole(parseRole(snapshot.id, snapshot.data()))
      ) {
        throw new Error('Nie można edytować tej roli.');
      }
      const previous = snapshot.data();
      const next: DocumentData = {};

      for (const [key, value] of Object.entries(changes)) {
        if (!roleValueEqual(previous[key], value)) {
          next[key] = value;
        }
      }

      if (!Object.keys(next).length) return;

      const actorName = await readAuditActorName(transaction, uid);
      const auditLogId = writeRoleAudit(
        transaction,
        uid,
        actorName,
        'permissions',
        'update',
        reference.id,
        typeof next.name === 'string' ? next.name : previous.name,
        'permissions' in next ? 'Zmieniono uprawnienia roli' : 'Edytowano rolę'
      );

      transaction.update(reference, {
        ...next,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateRolePermissions(
  roleId: string,
  permissions: PermissionList
): Promise<void> {
  await updateRole(roleId, {
    permissions,
  });
}

export async function setRoleStatus(
  roleId: string,
  status: RoleStatus
): Promise<void> {
  validateRoleId(roleId);

  if (!['active', 'inactive', 'archived'].includes(status)) {
    throw new Error('Nieprawidłowy status roli.');
  }

  const role = await getRoleById(roleId);

  if (!role) {
    throw new Error('Nie znaleziono wskazanej roli.');
  }

  if (isProtectedRole(role)) {
    throw new Error('Nie można zmienić statusu chronionej roli systemowej.');
  }

  if (role.status === status) {
    return;
  }

  try {
    const uid = requireAdministrator();
    const reference = getRoleReference(roleId);

    await runTransaction(requireDatabase(), async (transaction) => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists()) throw new Error('Nie znaleziono roli.');
      const current = parseRole(snapshot.id, snapshot.data());
      if (isProtectedRole(current)) throw new Error('Rola jest chroniona.');
      if (current.status === status) return;
      if (current.status === 'archived' && status !== 'inactive') {
        throw new Error('Najpierw przywróć rolę z archiwum.');
      }
      const actorName = await readAuditActorName(transaction, uid);
      const audit = roleStatusAudit(current.status, status);
      const auditLogId = writeRoleAudit(
        transaction,
        uid,
        actorName,
        'permissions',
        audit.action,
        reference.id,
        current.name,
        audit.description
      );

      transaction.update(reference, {
        status,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
        archivedAt: status === 'archived' ? serverTimestamp() : null,
        archivedBy: status === 'archived' ? uid : null,
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function activateRole(roleId: string): Promise<void> {
  await setRoleStatus(roleId, 'active');
}

export async function deactivateRole(roleId: string): Promise<void> {
  await setRoleStatus(roleId, 'inactive');
}

export async function archiveRole(roleId: string): Promise<void> {
  await setRoleStatus(roleId, 'archived');
}

export async function restoreRole(roleId: string): Promise<void> {
  await setRoleStatus(roleId, 'inactive');
}

export async function deleteRole(roleId: string): Promise<void> {
  validateRoleId(roleId);
  throw new Error('Trwałe usuwanie ról jest wyłączone. Zarchiwizuj rolę.');
}

export async function duplicateRole(
  roleId: string,
  name: string
): Promise<string> {
  const role = await getRoleById(roleId);

  if (!role) {
    throw new Error('Nie znaleziono roli do skopiowania.');
  }

  if (isProtectedRole(role) || role.permissions.includes('*')) {
    throw new Error('Nie można kopiować chronionej roli systemowej.');
  }

  return createRole({
    name,
    description: role.description,
    color: role.color,
    permissions: [...role.permissions],
    priority: Math.min(role.priority, 999),
  });
}

export async function assignRoles(input: AssignRolesInput): Promise<void> {
  validateUserId(input.userId);

  if (!Array.isArray(input.roleIds)) {
    throw new Error('Nieprawidłowa lista ról.');
  }

  const roleIds = [...new Set(input.roleIds)];

  if (roleIds.length > MAX_ROLES_PER_USER) {
    throw new Error('Użytkownik może posiadać maksymalnie 5 ról.');
  }

  roleIds.forEach(validateRoleId);

  try {
    const uid = requireAdministrator();
    if (input.userId === uid)
      throw new Error('Nie można zmieniać własnych ról.');
    const database = requireDatabase();
    const reference = doc(database, USERS_COLLECTION, input.userId);

    await runTransaction(database, async (transaction) => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists()) throw new Error('Nie znaleziono użytkownika.');
      const user = snapshot.data();
      if (
        user.protected !== false ||
        user.status === 'archived' ||
        !Array.isArray(user.roleIds) ||
        user.roleIds.includes(ADMINISTRATOR_ROLE_ID) ||
        !Array.isArray(user.individualPermissions) ||
        user.individualPermissions.includes('*')
      ) {
        throw new Error('Nie można zmieniać ról tego konta.');
      }
      for (const roleId of roleIds) {
        const roleSnapshot = await transaction.get(getRoleReference(roleId));
        if (!roleSnapshot.exists()) throw new Error('Nie znaleziono roli.');
        const role = parseRole(roleSnapshot.id, roleSnapshot.data());
        if (isProtectedRole(role) || role.status !== 'active') {
          throw new Error('Można przypisywać wyłącznie aktywne role własne.');
        }
      }
      if (
        user.roleIds.length === roleIds.length &&
        roleIds.every((roleId) => user.roleIds.includes(roleId))
      ) {
        return;
      }

      const actorName = await readAuditActorName(transaction, uid);
      const auditLogId = writeRoleAudit(
        transaction,
        uid,
        actorName,
        'users',
        'update',
        input.userId,
        null,
        'Zmieniono role użytkownika'
      );

      transaction.update(reference, {
        roleIds,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export const ROLE_STATUS_LABELS: Record<RoleStatus, string> = {
  active: 'Aktywna',
  inactive: 'Nieaktywna',
  archived: 'Zarchiwizowana',
};

export const ROLE_TYPE_LABELS = {
  system: 'Systemowa',
  custom: 'Własna',
} as const;

export const ROLE_STATUS_COLORS: Record<RoleStatus, string> = {
  active: '#22c55e',
  inactive: '#f59e0b',
  archived: '#6b7280',
};

export const ROLE_COLORS = [
  '#ff3028',
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#0ea5e9',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#d946ef',
  '#ec4899',
  '#64748b',
  '#9ca3af',
  '#ffffff',
] as const;

export const rolesService = {
  getRoles,
  getRoleById,
  getRolesByIds,
  getActiveRoles,
  subscribeToRoles,
  subscribeToRole,
  getRoleUsage,
  getAllRolesUsage,
  createRole,
  updateRole,
  updateRolePermissions,
  setRoleStatus,
  activateRole,
  deactivateRole,
  archiveRole,
  restoreRole,
  deleteRole,
  duplicateRole,
  assignRoles,
  sortRoles,
  filterRoles,
  isProtectedRole,
  isAdministratorRole,
  toRoleSummary,
};

export default rolesService;

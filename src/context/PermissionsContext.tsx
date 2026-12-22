import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  doc,
  getDocFromServer,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { FirebaseError } from 'firebase/app';
import { AuthContext } from './AuthContext';
import {
  PERMISSIONS,
  normalizePermissions,
  mergePermissions,
  hasPermission as checkPermission,
  hasAnyPermission as checkAnyPermission,
  hasAllPermissions as checkAllPermissions,
} from '../config/permissions';
import type {
  Permission,
  PermissionList,
  PermissionRequirement,
  PermissionCheckResult,
  PermissionsContextValue,
} from '../types/permission';
import type { Role, RoleDocument } from '../types/role';

export const PermissionsContext = createContext<
  PermissionsContextValue | undefined
>(undefined);

type RolePermissionsState = {
  key: string;
  roles: Role[];
  loading: boolean;
  error: string | null;
};

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const authContext = useContext(AuthContext);
  if (!authContext)
    throw new Error(
      'PermissionsProvider musi znajdować się wewnątrz AuthProvider.'
    );
  const {
    user,
    firebaseUser,
    initialized,
    isAuthenticated,
    isActive,
    isEmailVerified,
    requiresEmailVerification,
    requiresOnboarding,
    loading: authLoading,
    refreshUser,
  } = authContext;
  const ready = Boolean(
    initialized &&
      !authLoading &&
      isAuthenticated &&
      isActive &&
      user &&
      firebaseUser &&
      user.id === firebaseUser.uid &&
      user.status === 'active' &&
      user.mustChangePassword === false &&
      isEmailVerified === true &&
      !requiresEmailVerification &&
      !requiresOnboarding
  );
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [roleState, setRoleState] = useState<RolePermissionsState>({
    key: '',
    roles: [],
    loading: false,
    error: null,
  });
  const roleIds = useMemo<string[]>(() => {
    if (!ready || !user || !Array.isArray(user.roleIds)) return [];
    return [
      ...new Set(
        user.roleIds.filter(
          (id) =>
            typeof id === 'string' &&
            id.length > 0 &&
            !id.includes('/') &&
            id !== '.' &&
            id !== '..'
        )
      ),
    ].sort();
  }, [ready, user]);
  const validRoles = Boolean(
    user &&
      Array.isArray(user.roleIds) &&
      user.roleIds.length <= 5 &&
      user.roleIds.length === roleIds.length
  );
  const sessionKey = ready
    ? JSON.stringify([user?.id, roleIds, refreshVersion])
    : '';
  const individualPermissions = useMemo<PermissionList>(
    () =>
      ready && user && Array.isArray(user.individualPermissions)
        ? normalizePermissions(user.individualPermissions).filter(
            (p) => p !== PERMISSIONS.ALL
          )
        : [],
    [ready, user]
  );
  useEffect(() => {
    if (!ready) {
      setRoleState({ key: '', roles: [], loading: false, error: null });
      return;
    }
    if (!validRoles || !db) {
      setRoleState({
        key: sessionKey,
        roles: [],
        loading: false,
        error: !db
          ? 'Firestore nie został skonfigurowany.'
          : 'Nieprawidłowa konfiguracja ról użytkownika.',
      });
      return;
    }
    const ids: string[] = JSON.parse(sessionKey)[1];
    const firestore = db;
    let active = true;
    const subscriptions: Unsubscribe[] = [];
    const loaded = new Map<string, Role>();
    const resolved = new Set<string>();
    const errors = new Map<string, string>();
    const updateState = () => {
      if (!active) return;
      const error = errors.size ? [...errors.values()].join(' ') : null;
      const loading = !error && resolved.size < ids.length;
      setRoleState({
        key: sessionKey,
        roles: loading || error ? [] : [...loaded.values()],
        loading,
        error,
      });
    };
    setRoleState({ key: sessionKey, roles: [], loading: true, error: null });
    const start = async () => {
      try {
        const current = auth?.currentUser;
        if (!current || current.uid !== firebaseUser?.uid) {
          throw new Error('Sesja użytkownika została zmieniona.');
        }
        const result = await current.getIdTokenResult(true);
        if (!active || auth?.currentUser !== current) return;
        if (result.claims.email_verified !== true) {
          throw new Error('Token Firebase nie potwierdza adresu e-mail.');
        }
        if (auth?.app.options.projectId !== firestore.app.options.projectId) {
          throw new Error(
            'Firebase Auth i Firestore korzystają z różnych projektów.'
          );
        }
        const actorSnapshot = await getDocFromServer(
          doc(firestore, 'users', current.uid)
        );
        if (!active || auth?.currentUser !== current) return;
        if (!actorSnapshot.exists()) {
          throw new Error('Nie znaleziono dokumentu użytkownika w Firestore.');
        }
        const actor = actorSnapshot.data();
        const checks = {
          emailMatches:
            typeof result.claims.email === 'string' &&
            result.claims.email === actor.email,
          active: actor.status === 'active',
          passwordReady: actor.mustChangePassword === false,
          rolesValid:
            Array.isArray(actor.roleIds) &&
            actor.roleIds.length <= 5 &&
            actor.roleIds.length === ids.length &&
            ids.every((id) => actor.roleIds.includes(id)),
          permissionsValid: Array.isArray(actor.individualPermissions),
        };
        console.info(
          'Diagnostyka Firebase',
          JSON.stringify({
            ...checks,
            tokenEmailVerified: result.claims.email_verified,
            authProject: auth?.app.options.projectId,
            firestoreProject: firestore.app.options.projectId,
            protectedAccount: actor.protected === true,
            roleIds: ids,
          })
        );
        if (!Object.values(checks).every(Boolean)) {
          throw new Error(
            'Sesja Firebase nie spełnia warunków reguł bezpieczeństwa: ' +
              Object.entries(checks)
                .filter(([, valid]) => !valid)
                .map(([key]) => key)
                .join(', ')
          );
        }
        updateState();
        for (const id of ids) {
          subscriptions.push(
            onSnapshot(
              doc(firestore, 'roles', id),
              { includeMetadataChanges: true },
              (snapshot) => {
                if (!active) return;
                if (
                  snapshot.metadata.fromCache ||
                  snapshot.metadata.hasPendingWrites
                ) {
                  loaded.delete(id);
                  resolved.delete(id);
                  updateState();
                  return;
                }
                resolved.add(id);
                const role = snapshot.exists()
                  ? { ...(snapshot.data() as RoleDocument), id: snapshot.id }
                  : null;
                if (
                  !role ||
                  !Array.isArray(role.permissions) ||
                  !['active', 'inactive', 'archived'].includes(role.status)
                ) {
                  loaded.delete(id);
                  errors.set(
                    id,
                    'Nie znaleziono przypisanej roli lub jej konfiguracja jest nieprawidłowa.'
                  );
                } else {
                  errors.delete(id);
                  loaded.set(id, {
                    ...role,
                    permissions: normalizePermissions(role.permissions),
                  });
                }
                updateState();
              },
              (cause) => {
                if (!active) return;
                loaded.delete(id);
                resolved.add(id);
                console.error('Błąd odczytu roli Firebase', {
                  roleId: id,
                  code: cause.code,
                  message: cause.message,
                });
                errors.set(
                  id,
                  `Nie udało się pobrać roli ${id}. Kod Firebase: ${cause.code}.`
                );
                updateState();
              }
            )
          );
        }
      } catch (cause) {
        if (!active) return;
        const message =
          cause instanceof FirebaseError
            ? `${cause.code}: ${cause.message}`
            : cause instanceof Error
            ? cause.message
            : 'Nieznany błąd sesji.';
        console.error('Błąd przygotowania sesji Firebase', message);
        setRoleState({
          key: sessionKey,
          roles: [],
          loading: false,
          error: message,
        });
      }
    };
    void start();
    return () => {
      active = false;
      subscriptions.forEach((unsubscribe) => unsubscribe());
    };
  }, [ready, validRoles, sessionKey, firebaseUser]);
  const loading =
    !initialized ||
    authLoading ||
    (ready && (roleState.key !== sessionKey || roleState.loading));
  const error = ready && roleState.key === sessionKey ? roleState.error : null;
  const canAccess = ready && !loading && !error;
  const permissions = useMemo<PermissionList>(() => {
    if (!canAccess || !user) return [];
    const roles = roleState.roles.filter((role) => role.status === 'active');
    const admin =
      user.id === 'Fb8d9qxINzZM5nyDlzIbeySR6jE3' &&
      user.protected === true &&
      roles.some(
        (role) =>
          role.id === 'administrator' &&
          role.type === 'system' &&
          role.protected === true &&
          role.permissions.includes(PERMISSIONS.ALL)
      );
    if (admin) return [PERMISSIONS.ALL];
    return mergePermissions(
      ...roles
        .filter((role) => role.id !== 'administrator')
        .map((role) => role.permissions.filter((p) => p !== PERMISSIONS.ALL)),
      individualPermissions
    );
  }, [canAccess, user, roleState.roles, individualPermissions]);
  const isAdministrator = canAccess && permissions.includes(PERMISSIONS.ALL);
  const hasPermission = useCallback(
    (permission: Permission) =>
      canAccess && checkPermission(permissions, permission),
    [canAccess, permissions]
  );
  const hasAnyPermission = useCallback(
    (required: readonly Permission[]) =>
      canAccess &&
      required.length > 0 &&
      checkAnyPermission(permissions, required),
    [canAccess, permissions]
  );
  const hasAllPermissions = useCallback(
    (required: readonly Permission[]) =>
      canAccess &&
      required.length > 0 &&
      checkAllPermissions(permissions, required),
    [canAccess, permissions]
  );
  const checkPermissions = useCallback(
    (requirement: PermissionRequirement): PermissionCheckResult => {
      const requiredPermissions = [...requirement.permissions];
      return {
        requiredPermissions,
        missingPermissions: requiredPermissions.filter(
          (p) => !hasPermission(p)
        ),
        granted:
          requirement.mode === 'any'
            ? hasAnyPermission(requiredPermissions)
            : hasAllPermissions(requiredPermissions),
      };
    },
    [hasPermission, hasAnyPermission, hasAllPermissions]
  );
  const refreshPermissions = useCallback(async () => {
    if (!firebaseUser) return;
    setRoleState({ key: '', roles: [], loading: true, error: null });
    try {
      await refreshUser();
    } finally {
      setRefreshVersion((previous) => previous + 1);
    }
  }, [firebaseUser, refreshUser]);
  const value = useMemo<PermissionsContextValue>(
    () => ({
      permissions,
      roleIds,
      loading,
      error,
      isAdministrator,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      checkPermissions,
      refreshPermissions,
    }),
    [
      permissions,
      roleIds,
      loading,
      error,
      isAdministrator,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      checkPermissions,
      refreshPermissions,
    ]
  );
  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

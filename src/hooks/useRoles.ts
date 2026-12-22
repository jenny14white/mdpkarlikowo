import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';

import { rolesService, isProtectedRole } from '../services/rolesService';

import type {
  Role,
  RoleStatus,
  CreateRoleInput,
  UpdateRoleInput,
} from '../types/role';

import type { Permission, PermissionList } from '../types/permission';

type RoleStatusFilter = RoleStatus | 'all';

type RoleTypeFilter = 'all' | 'system' | 'custom';

type RoleSortField = 'priority' | 'name' | 'status' | 'permissions' | 'users';

type SortDirection = 'asc' | 'desc';

type RoleOperation =
  | 'create'
  | 'update'
  | 'permissions'
  | 'activate'
  | 'deactivate'
  | 'archive'
  | 'restore'
  | 'delete'
  | 'duplicate'
  | 'assign';

type RoleUsageMap = Awaited<ReturnType<typeof rolesService.getAllRolesUsage>>;

type RoleFilters = {
  search: string;
  status: RoleStatusFilter;
  type: RoleTypeFilter;
};

type RoleSort = {
  field: RoleSortField;
  direction: SortDirection;
};

type RoleOperationState = {
  type: RoleOperation;
  roleId: string | null;
};

type RoleStatistics = {
  total: number;
  active: number;
  inactive: number;
  archived: number;
  system: number;
  custom: number;
  protected: number;
};

const DEFAULT_FILTERS: RoleFilters = {
  search: '',
  status: 'all',
  type: 'all',
};

const DEFAULT_SORT: RoleSort = {
  field: 'priority',
  direction: 'desc',
};

const STATUS_ORDER: Record<RoleStatus, number> = {
  active: 0,
  inactive: 1,
  archived: 2,
};

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Wystąpił nieoczekiwany błąd.';
}

export function useRoles() {
  const {
    user,
    isAuthenticated,
    isActive,
    loading: authLoading,
    initialized,
  } = useAuth();

  const {
    loading: permissionsLoading,
    error: permissionsError,
    hasPermission,
    hasAllPermissions,
    isAdministrator,
  } = usePermissions();

  const [roles, setRoles] = useState<Role[]>([]);

  const [usage, setUsage] = useState<RoleUsageMap>({});

  const [filters, setFilters] = useState<RoleFilters>(DEFAULT_FILTERS);

  const [sort, setSort] = useState<RoleSort>(DEFAULT_SORT);

  const [loading, setLoading] = useState(true);

  const [usageLoading, setUsageLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [usageError, setUsageError] = useState<string | null>(null);

  const [operationError, setOperationError] = useState<string | null>(null);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [operation, setOperation] = useState<RoleOperationState | null>(null);

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);

  const [refreshVersion, setRefreshVersion] = useState(0);

  const mountedRef = useRef(false);

  const operationRef = useRef(false);

  const usageRequestRef = useRef(0);

  const sessionVersionRef = useRef(0);

  const sessionLoading = !initialized || authLoading || permissionsLoading;

  const hasValidSession =
    initialized &&
    !authLoading &&
    !permissionsLoading &&
    !permissionsError &&
    isAuthenticated &&
    isActive &&
    !!user &&
    !user.mustChangePassword;

  const canView = hasValidSession && hasPermission('permissions.view');

  const canAdminister =
    canView && isAdministrator && user?.id === 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';

  const canCreate =
    canAdminister &&
    hasPermission('permissions.create') &&
    hasPermission('permissions.assign');

  const canEdit = canAdminister && hasPermission('permissions.edit');

  const canDelete: boolean = false;

  const canAssign =
    canAdminister &&
    hasPermission('permissions.assign') &&
    hasPermission('users.assignRoles');

  const canViewUsage = canView && hasPermission('users.view');

  const userId = user?.id ?? null;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      usageRequestRef.current += 1;
      sessionVersionRef.current += 1;
    };
  }, []);

  useEffect(() => {
    sessionVersionRef.current += 1;
    usageRequestRef.current += 1;

    setRoles([]);
    setUsage({});
    setSelectedRoleId(null);
    setError(null);
    setUsageError(null);
    setOperationError(null);
    setSuccessMessage(null);
    setUsageLoading(false);

    if (sessionLoading) {
      setLoading(true);

      return;
    }

    if (!canView || !userId) {
      setLoading(false);

      setError('Nie posiadasz uprawnień do zarządzania rolami.');

      return;
    }

    setLoading(true);

    let active = true;

    const unsubscribe = rolesService.subscribeToRoles(
      (nextRoles) => {
        if (!active) return;

        setRoles(nextRoles);
        setLoading(false);
        setError(null);
      },
      (subscriptionError) => {
        if (!active) return;

        setRoles([]);
        setLoading(false);

        setError(getErrorMessage(subscriptionError));
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId, sessionLoading, canView, refreshVersion]);

  const refreshUsage = useCallback(async () => {
    const requestId = ++usageRequestRef.current;

    if (!canViewUsage || !userId) {
      setUsage({});
      setUsageLoading(false);
      setUsageError(null);

      return;
    }

    setUsageLoading(true);
    setUsageError(null);

    try {
      const result = await rolesService.getAllRolesUsage();

      if (!mountedRef.current || requestId !== usageRequestRef.current) {
        return;
      }

      setUsage(result);
    } catch (requestError) {
      if (!mountedRef.current || requestId !== usageRequestRef.current) {
        return;
      }

      setUsage({});

      setUsageError(getErrorMessage(requestError));
    } finally {
      if (mountedRef.current && requestId === usageRequestRef.current) {
        setUsageLoading(false);
      }
    }
  }, [canViewUsage, userId]);

  const roleIdsKey = useMemo(
    () => JSON.stringify(roles.map((role) => role.id).sort()),
    [roles]
  );

  useEffect(() => {
    if (sessionLoading || loading || !canViewUsage || error) {
      usageRequestRef.current += 1;

      setUsage({});
      setUsageLoading(false);

      return;
    }

    void refreshUsage();

    return () => {
      usageRequestRef.current += 1;
    };
  }, [
    sessionLoading,
    loading,
    canViewUsage,
    error,
    roleIdsKey,
    refreshVersion,
    refreshUsage,
  ]);

  const availableRoles = useMemo(
    () => (canView ? roles : []),
    [canView, roles]
  );

  const availableUsage = useMemo(
    () => (canViewUsage ? usage : {}),
    [canViewUsage, usage]
  );

  const activeRoles = useMemo(
    () => availableRoles.filter((role) => role.status === 'active'),
    [availableRoles]
  );

  const inactiveRoles = useMemo(
    () => availableRoles.filter((role) => role.status === 'inactive'),
    [availableRoles]
  );

  const archivedRoles = useMemo(
    () => availableRoles.filter((role) => role.status === 'archived'),
    [availableRoles]
  );

  const selectedRole = useMemo(
    () => availableRoles.find((role) => role.id === selectedRoleId) ?? null,
    [availableRoles, selectedRoleId]
  );

  const statistics = useMemo<RoleStatistics>(
    () => ({
      total: availableRoles.length,

      active: activeRoles.length,

      inactive: inactiveRoles.length,

      archived: archivedRoles.length,

      system: availableRoles.filter((role) => role.type === 'system').length,

      custom: availableRoles.filter((role) => role.type === 'custom').length,

      protected: availableRoles.filter(isProtectedRole).length,
    }),
    [availableRoles, activeRoles, inactiveRoles, archivedRoles]
  );

  const filteredRoles = useMemo(() => {
    const result = rolesService.filterRoles(availableRoles, filters);

    const direction = sort.direction === 'asc' ? 1 : -1;

    return [...result].sort((first, second) => {
      if (first.id === 'administrator') {
        return second.id === 'administrator' ? 0 : -1;
      }

      if (second.id === 'administrator') {
        return 1;
      }

      let comparison = 0;

      switch (sort.field) {
        case 'name':
          comparison = first.name.localeCompare(second.name, 'pl', {
            sensitivity: 'base',
          });

          break;

        case 'status':
          comparison = STATUS_ORDER[first.status] - STATUS_ORDER[second.status];

          break;

        case 'permissions':
          comparison = first.permissions.length - second.permissions.length;

          break;

        case 'users': {
          const firstCount = availableUsage[first.id]?.totalUsers;

          const secondCount = availableUsage[second.id]?.totalUsers;

          if (firstCount === undefined && secondCount !== undefined) {
            return 1;
          }

          if (secondCount === undefined && firstCount !== undefined) {
            return -1;
          }

          comparison = (firstCount ?? 0) - (secondCount ?? 0);

          break;
        }

        case 'priority':
        default:
          comparison = first.priority - second.priority;

          break;
      }

      if (comparison === 0) {
        return first.name.localeCompare(second.name, 'pl', {
          sensitivity: 'base',
        });
      }

      return comparison * direction;
    });
  }, [availableRoles, availableUsage, filters, sort]);

  const hasActiveFilters = useMemo(
    () =>
      filters.search.trim() !== '' ||
      filters.status !== 'all' ||
      filters.type !== 'all',
    [filters]
  );

  const setSearch = useCallback((search: string) => {
    setFilters((previous) => ({
      ...previous,
      search,
    }));
  }, []);

  const setStatusFilter = useCallback((status: RoleStatusFilter) => {
    setFilters((previous) => ({
      ...previous,
      status,
    }));
  }, []);

  const setTypeFilter = useCallback((type: RoleTypeFilter) => {
    setFilters((previous) => ({
      ...previous,
      type,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
  }, []);

  const changeSort = useCallback((field: RoleSortField) => {
    setSort((previous) => ({
      field,

      direction:
        previous.field === field
          ? previous.direction === 'asc'
            ? 'desc'
            : 'asc'
          : field === 'priority' || field === 'permissions' || field === 'users'
          ? 'desc'
          : 'asc',
    }));
  }, []);

  const resetSort = useCallback(() => {
    setSort({ ...DEFAULT_SORT });
  }, []);

  const selectRole = useCallback((roleId: string | null) => {
    setSelectedRoleId(roleId);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedRoleId(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    setOperationError(null);
    setUsageError(null);
  }, []);

  const clearOperationError = useCallback(() => {
    setOperationError(null);
  }, []);

  const clearSuccess = useCallback(() => {
    setSuccessMessage(null);
  }, []);

  const clearMessages = useCallback(() => {
    setOperationError(null);
    setSuccessMessage(null);
  }, []);

  const refreshRoles = useCallback(() => {
    setError(null);
    setUsageError(null);

    setRefreshVersion((previous) => previous + 1);
  }, []);

  const getRole = useCallback(
    (roleId: string): Role | null =>
      availableRoles.find((role) => role.id === roleId) ?? null,
    [availableRoles]
  );

  const getRoleUsage = useCallback(
    (roleId: string) => availableUsage[roleId] ?? null,
    [availableUsage]
  );

  const canManageRole = useCallback(
    (role: Role): boolean =>
      canEdit &&
      !isProtectedRole(role) &&
      (isAdministrator ||
        (!role.permissions.includes('*') &&
          (role.permissions.length === 0 ||
            hasAllPermissions(role.permissions)))),
    [canEdit, isAdministrator, hasAllPermissions]
  );

  const canDeleteRole = useCallback((_role: Role): boolean => false, []);

  const canGrantPermission = useCallback(
    (permission: Permission): boolean => {
      if (
        !canAdminister ||
        !hasPermission('permissions.assign') ||
        permission === '*'
      ) {
        return false;
      }

      return isAdministrator || hasPermission(permission);
    },
    [canAdminister, isAdministrator, hasPermission]
  );

  const canGrantPermissions = useCallback(
    (permissions: readonly Permission[]): boolean =>
      canAdminister && permissions.every(canGrantPermission),
    [canAdminister, canGrantPermission]
  );

  const executeOperation = useCallback(
    async <T>(
      type: RoleOperation,
      roleId: string | null,
      requiredPermissions: readonly Permission[],
      action: () => Promise<T>,
      message: string
    ): Promise<T> => {
      if (!canAdminister || !hasAllPermissions(requiredPermissions)) {
        const permissionError = new Error(
          'Nie posiadasz uprawnień do wykonania tej operacji.'
        );

        setOperationError(permissionError.message);

        throw permissionError;
      }

      if (operationRef.current) {
        throw new Error('Inna operacja jest obecnie wykonywana.');
      }

      const sessionVersion = sessionVersionRef.current;

      operationRef.current = true;

      setOperation({
        type,
        roleId,
      });

      setOperationError(null);
      setSuccessMessage(null);

      try {
        const result = await action();

        if (
          mountedRef.current &&
          sessionVersion === sessionVersionRef.current
        ) {
          setSuccessMessage(message);

          void refreshUsage();
        }

        return result;
      } catch (requestError) {
        const message = getErrorMessage(requestError);

        if (
          mountedRef.current &&
          sessionVersion === sessionVersionRef.current
        ) {
          setOperationError(message);
        }

        throw new Error(message);
      } finally {
        operationRef.current = false;

        if (mountedRef.current) {
          setOperation(null);
        }
      }
    },
    [canAdminister, hasAllPermissions, refreshUsage]
  );

  const createRole = useCallback(
    async (input: CreateRoleInput): Promise<string> => {
      return executeOperation(
        'create',
        null,
        ['permissions.create', 'permissions.assign'],
        async () => {
          if (!canGrantPermissions(input.permissions)) {
            throw new Error('Nie możesz nadać wybranych uprawnień.');
          }

          return rolesService.createRole(input);
        },
        'Rola została utworzona.'
      );
    },
    [executeOperation, canGrantPermissions]
  );

  const updateRole = useCallback(
    async (roleId: string, input: UpdateRoleInput): Promise<void> => {
      const requiredPermissions: Permission[] = ['permissions.edit'];

      if (input.permissions !== undefined) {
        requiredPermissions.push('permissions.assign');
      }

      await executeOperation(
        'update',
        roleId,
        requiredPermissions,
        async () => {
          const role = getRole(roleId);

          if (!role || !canManageRole(role)) {
            throw new Error('Nie możesz edytować tej roli.');
          }

          if (
            input.permissions !== undefined &&
            !canGrantPermissions(input.permissions)
          ) {
            throw new Error('Nie możesz nadać wybranych uprawnień.');
          }

          await rolesService.updateRole(roleId, input);
        },
        'Zmiany roli zostały zapisane.'
      );
    },
    [executeOperation, getRole, canManageRole, canGrantPermissions]
  );

  const updateRolePermissions = useCallback(
    async (roleId: string, permissions: PermissionList): Promise<void> => {
      await executeOperation(
        'permissions',
        roleId,
        ['permissions.edit', 'permissions.assign'],
        async () => {
          const role = getRole(roleId);

          if (!role || !canManageRole(role)) {
            throw new Error('Nie możesz edytować uprawnień tej roli.');
          }

          if (!canGrantPermissions(permissions)) {
            throw new Error('Nie możesz nadać wybranych uprawnień.');
          }

          await rolesService.updateRolePermissions(roleId, permissions);
        },
        'Uprawnienia zostały zapisane.'
      );
    },
    [executeOperation, getRole, canManageRole, canGrantPermissions]
  );

  const changeRoleStatus = useCallback(
    async (roleId: string, status: RoleStatus): Promise<void> => {
      const type: RoleOperation =
        status === 'active'
          ? 'activate'
          : status === 'archived'
          ? 'archive'
          : 'deactivate';

      const message =
        status === 'active'
          ? 'Rola została aktywowana.'
          : status === 'archived'
          ? 'Rola została zarchiwizowana.'
          : 'Rola została dezaktywowana.';

      const requiredPermissions: Permission[] = ['permissions.edit'];

      if (status === 'active') {
        requiredPermissions.push('permissions.assign');
      }

      await executeOperation(
        type,
        roleId,
        requiredPermissions,
        async () => {
          const role = getRole(roleId);

          if (!role || !canManageRole(role)) {
            throw new Error('Nie możesz zmienić statusu tej roli.');
          }

          if (status === 'active' && !canGrantPermissions(role.permissions)) {
            throw new Error('Nie możesz aktywować roli z tymi uprawnieniami.');
          }

          await rolesService.setRoleStatus(roleId, status);
        },
        message
      );
    },
    [executeOperation, getRole, canManageRole, canGrantPermissions]
  );

  const activateRole = useCallback(
    async (roleId: string) => {
      await changeRoleStatus(roleId, 'active');
    },
    [changeRoleStatus]
  );

  const deactivateRole = useCallback(
    async (roleId: string) => {
      await changeRoleStatus(roleId, 'inactive');
    },
    [changeRoleStatus]
  );

  const archiveRole = useCallback(
    async (roleId: string) => {
      await changeRoleStatus(roleId, 'archived');
    },
    [changeRoleStatus]
  );

  const restoreRole = useCallback(
    async (roleId: string): Promise<void> => {
      await executeOperation(
        'restore',
        roleId,
        ['permissions.edit'],
        async () => {
          const role = getRole(roleId);

          if (!role || !canManageRole(role) || role.status !== 'archived') {
            throw new Error('Nie można przywrócić tej roli.');
          }

          await rolesService.restoreRole(roleId);
        },
        'Rola została przywrócona jako nieaktywna.'
      );
    },
    [executeOperation, getRole, canManageRole]
  );

  const deleteRole = useCallback(async (_roleId: string): Promise<void> => {
    const message = 'Trwałe usuwanie ról jest wyłączone. Zarchiwizuj rolę.';
    setSuccessMessage(null);
    setOperationError(message);
    throw new Error(message);
  }, []);

  const duplicateRole = useCallback(
    async (roleId: string, name: string): Promise<string> => {
      return executeOperation(
        'duplicate',
        roleId,
        ['permissions.create', 'permissions.assign'],
        async () => {
          const role = getRole(roleId);

          if (
            !role ||
            isProtectedRole(role) ||
            !canGrantPermissions(role.permissions)
          ) {
            throw new Error('Nie możesz skopiować tej roli.');
          }

          return rolesService.duplicateRole(roleId, name);
        },
        'Kopia roli została utworzona.'
      );
    },
    [executeOperation, getRole, canGrantPermissions]
  );

  const assignRoles = useCallback(
    async (targetUserId: string, roleIds: string[]): Promise<void> => {
      await executeOperation(
        'assign',
        null,
        ['permissions.assign', 'users.assignRoles'],
        async () => {
          if (targetUserId === userId) {
            throw new Error('Nie możesz samodzielnie zmieniać swoich ról.');
          }

          const uniqueRoleIds = [...new Set(roleIds)];

          if (uniqueRoleIds.length > 5) {
            throw new Error('Użytkownik może posiadać maksymalnie 5 ról.');
          }

          for (const roleId of uniqueRoleIds) {
            const role = getRole(roleId);

            if (!role) {
              throw new Error('Nie znaleziono jednej z wybranych ról.');
            }

            if (role.status !== 'active') {
              throw new Error(`Rola „${role.name}” nie jest aktywna.`);
            }

            if (isProtectedRole(role)) {
              throw new Error(
                'Nie można przypisywać chronionych ról systemowych.'
              );
            }

            if (!canGrantPermissions(role.permissions)) {
              throw new Error(`Nie możesz przypisać roli „${role.name}”.`);
            }
          }

          await rolesService.assignRoles({
            userId: targetUserId,
            roleIds: uniqueRoleIds,
          });
        },
        'Role użytkownika zostały zapisane.'
      );
    },
    [executeOperation, userId, getRole, canGrantPermissions]
  );

  const isOperatingOnRole = useCallback(
    (roleId: string): boolean => operation?.roleId === roleId,
    [operation]
  );

  return {
    roles: availableRoles,
    filteredRoles,
    activeRoles,
    inactiveRoles,
    archivedRoles,

    usage: availableUsage,
    statistics,

    selectedRole,
    selectedRoleId,

    filters,
    sort,
    hasActiveFilters,

    loading: sessionLoading || loading,
    usageLoading,
    submitting: operation !== null,

    error,
    usageError,
    operationError,
    successMessage,

    operation,

    canView,
    canCreate,
    canEdit,
    canDelete,
    canAssign,
    canViewUsage,
    isAdministrator,
    canAdminister,

    setFilters,
    setSearch,
    setStatusFilter,
    setTypeFilter,
    resetFilters,

    setSort,
    changeSort,
    resetSort,

    selectRole,
    clearSelection,

    clearError,
    clearOperationError,
    clearSuccess,
    clearMessages,

    refreshRoles,
    refreshUsage,

    getRole,
    getRoleUsage,

    canManageRole,
    canDeleteRole,
    canGrantPermission,
    canGrantPermissions,

    createRole,
    updateRole,
    updateRolePermissions,

    changeRoleStatus,
    activateRole,
    deactivateRole,
    archiveRole,
    restoreRole,
    deleteRole,
    duplicateRole,
    assignRoles,

    isOperatingOnRole,
  };
}

export type UseRolesReturn = ReturnType<typeof useRoles>;

export default useRoles;

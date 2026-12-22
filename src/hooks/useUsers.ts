import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS, type Permission } from '../config/permissions';
import {
  usersService,
  type UserSortField,
  type UserSortDirection,
  type UserSearchOptions,
} from '../services/usersService';
import {
  USER_GROUPS,
  getUserGroup,
  getUserRegistrationStage,
  canChangeUserGroup as isGroupChangeAllowed,
  validateUserGroupChange,
} from '../types/user';
import type {
  User,
  UserGroup,
  UserStatus,
  CreateUserInput,
  UpdateUserInput,
  UpdateUserGroupInput,
  UpdateUserRolesInput,
  UpdateUserPermissionsInput,
  UpdateUserStatusInput,
  UserOperation,
} from '../types/user';

export type UsersFilters = UserSearchOptions & { group: UserGroup | 'all' };
export type UsersSort = { field: UserSortField; direction: UserSortDirection };
const defaultFilters: UsersFilters = {
  search: '',
  status: 'all',
  accountType: 'all',
  roleId: 'all',
  group: 'all',
};
const defaultSort: UsersSort = { field: 'name', direction: 'asc' };
const groups = [
  ...USER_GROUPS,
  {
    id: 'external' as const,
    label: 'Użytkownicy zewnętrzni',
    singularLabel: 'Użytkownik zewnętrzny',
    description: 'Konta starszego typu.',
    color: '#9299a3',
    order: 5,
    protected: false,
    creatable: false,
  },
];

export function useUsers() {
  const {
    user,
    initialized,
    loading: authLoading,
    isAuthenticated,
    isActive,
  } = useAuth();
  const permissions = usePermissions();
  const sessionLoading = !initialized || authLoading || permissions.loading;
  const ready =
    !sessionLoading &&
    isAuthenticated &&
    isActive &&
    !!user &&
    !user.mustChangePassword &&
    !permissions.error;
  const canView = ready && permissions.hasPermission(PERMISSIONS.USERS_VIEW);
  const isMainAdministrator =
    ready &&
    !!user &&
    usersService.isMainAdministrator(user) &&
    permissions.isAdministrator;
  const allowed = (permission: Permission) =>
    canView && isMainAdministrator && permissions.hasPermission(permission);
  const canCreate = allowed(PERMISSIONS.USERS_CREATE);
  const canEdit = allowed(PERMISSIONS.USERS_EDIT);
  const canViewBirthDate = allowed(PERMISSIONS.USERS_VIEW_PRIVATE_DATA);
  const canEditBirthDate =
    canEdit && allowed(PERMISSIONS.USERS_EDIT_PRIVATE_DATA);
  const canChangeGroup = allowed(PERMISSIONS.USERS_MANAGE_ACCOUNT_TYPE);
  const canAssignRoles =
    allowed(PERMISSIONS.USERS_ASSIGN_ROLES) &&
    allowed(PERMISSIONS.PERMISSIONS_ASSIGN);
  const canManagePermissions =
    allowed(PERMISSIONS.USERS_MANAGE_PERMISSIONS) &&
    allowed(PERMISSIONS.PERMISSIONS_ASSIGN);
  const canResetPassword = allowed(PERMISSIONS.USERS_RESET_PASSWORD);
  const canResendInvitation = false;
  const canActivate = allowed(PERMISSIONS.USERS_ACTIVATE);
  const canDeactivate = allowed(PERMISSIONS.USERS_DEACTIVATE);
  const canBlock = allowed(PERMISSIONS.USERS_BLOCK);
  const canUnblock = allowed(PERMISSIONS.USERS_UNBLOCK);
  const canArchive = allowed(PERMISSIONS.USERS_ARCHIVE);
  const canRestore = allowed(PERMISSIONS.USERS_RESTORE);
  const sessionKey = canView ? user?.id ?? '' : '';
  const [data, setData] = useState<{
    key: string;
    users: User[];
    loading: boolean;
    error: string | null;
  }>({ key: '', users: [], loading: true, error: null });
  const [filters, setFilters] = useState<UsersFilters>(defaultFilters);
  const [sort, setSort] = useState<UsersSort>(defaultSort);
  const [expandedGroups, setExpandedGroups] = useState<UserGroup[]>([]);
  const [expandedUsers, setExpandedUsers] = useState<string[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [operation, setOperation] = useState<{
    type: UserOperation;
    userId: string | null;
  } | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const operationLock = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    generation.current += 1;
    setOperationError(null);
    setSuccessMessage(null);
    setSelectedUserId(null);
    setExpandedUsers([]);
    return () => {
      generation.current += 1;
    };
  }, [sessionKey]);

  useEffect(() => {
    let active = true;
    setData({ key: sessionKey, users: [], loading: !!sessionKey, error: null });
    if (!sessionKey) return;
    const unsubscribe = usersService.subscribeToUsers(
      (users) => {
        if (active)
          setData({ key: sessionKey, users, loading: false, error: null });
      },
      (error) => {
        if (active)
          setData({
            key: sessionKey,
            users: [],
            loading: false,
            error: error.message,
          });
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [sessionKey, refreshVersion]);

  const users = useMemo(
    () => (canView && data.key === sessionKey ? data.users : []),
    [canView, data, sessionKey]
  );
  const filteredUsers = useMemo(() => {
    const { group, accountType, ...rest } = filters;
    const matching = usersService
      .filterUsers(users, rest)
      .filter(
        (item) =>
          (group === 'all' || getUserGroup(item) === group) &&
          (!accountType ||
            accountType === 'all' ||
            getUserGroup(item) === accountType)
      );
    return usersService.sortUsers(matching, sort.field, sort.direction);
  }, [users, filters, sort]);
  const groupedUsers = useMemo(
    () =>
      groups
        .filter(
          (group) =>
            (filters.group === 'all' || filters.group === group.id) &&
            (!filters.accountType ||
              filters.accountType === 'all' ||
              filters.accountType === group.id) &&
            (group.id !== 'external' ||
              users.some((item) => getUserGroup(item) === 'external'))
        )
        .map((group) => {
          const items = filteredUsers.filter(
            (item) => getUserGroup(item) === group.id
          );
          return {
            group,
            users: items,
            total: items.length,
            active: items.filter((item) => item.status === 'active').length,
            pending: items.filter((item) => item.status === 'pending').length,
            blocked: items.filter((item) => item.status === 'blocked').length,
            archived: items.filter((item) => item.status === 'archived').length,
          };
        }),
    [filteredUsers, filters.group, filters.accountType, users]
  );
  const statistics = useMemo(
    () => usersService.getUsersStatistics(users),
    [users]
  );
  const selectedUser = users.find((item) => item.id === selectedUserId) ?? null;
  const getUser = (id: string) => users.find((item) => item.id === id) ?? null;
  const canManageUser = (target: User) =>
    !!user && isMainAdministrator && usersService.canManageUser(user, target);
  const assertTarget = (id: string, allowArchived = false) => {
    const target = getUser(id);
    if (
      !target ||
      !canManageUser(target) ||
      (!allowArchived && target.status === 'archived')
    )
      throw new Error('Nie można modyfikować tego konta.');
    return target;
  };
  const clearError = useCallback(() => setOperationError(null), []);
  const clearSuccess = useCallback(() => setSuccessMessage(null), []);
  const clearMessages = useCallback(() => {
    setOperationError(null);
    setSuccessMessage(null);
  }, []);
  const refreshUsers = useCallback(
    () => setRefreshVersion((value) => value + 1),
    []
  );
  const resetFilters = useCallback(() => setFilters(defaultFilters), []);
  const setSearch = (search: string) =>
    setFilters((value) => ({ ...value, search }));
  const setStatusFilter = (status: UserStatus | 'all') =>
    setFilters((value) => ({ ...value, status }));
  const setGroupFilter = (group: UserGroup | 'all') =>
    setFilters((value) => ({ ...value, group, accountType: 'all' }));
  const setAccountTypeFilter = (accountType: UserGroup | 'all') =>
    setFilters((value) => ({ ...value, accountType, group: 'all' }));
  const setRoleFilter = (roleId: string) =>
    setFilters((value) => ({ ...value, roleId }));
  const changeSort = (field: UserSortField, direction?: UserSortDirection) =>
    setSort((value) => ({
      field,
      direction:
        direction ??
        (value.field === field && value.direction === 'asc' ? 'desc' : 'asc'),
    }));
  const toggleGroup = (group: UserGroup) =>
    setExpandedGroups((value) =>
      value.includes(group)
        ? value.filter((id) => id !== group)
        : [...value, group]
    );
  const toggleUser = (id: string) =>
    setExpandedUsers((value) =>
      value.includes(id) ? value.filter((item) => item !== id) : [...value, id]
    );
  const expandAllGroups = () =>
    setExpandedGroups(groups.map((group) => group.id));
  const collapseAllGroups = () => setExpandedGroups([]);

  async function execute<T>(
    type: UserOperation,
    id: string | null,
    permitted: boolean,
    action: () => Promise<T>,
    message: string | ((result: T) => string)
  ): Promise<T> {
    if (operationLock.current)
      throw new Error('Inna operacja jest już wykonywana.');
    if (!permitted || !isMainAdministrator) {
      const error = new Error('Nie masz uprawnień do tej operacji.');
      setOperationError(error.message);
      throw error;
    }
    operationLock.current = true;
    const currentGeneration = generation.current;
    setOperation({ type, userId: id });
    clearMessages();
    try {
      const result = await action();
      if (generation.current === currentGeneration)
        setSuccessMessage(
          typeof message === 'function' ? message(result) : message
        );
      return result;
    } catch (error) {
      const normalized =
        error instanceof Error
          ? error
          : new Error('Nie udało się wykonać operacji.');
      if (generation.current === currentGeneration)
        setOperationError(normalized.message);
      throw normalized;
    } finally {
      operationLock.current = false;
      setOperation(null);
    }
  }

  const createUser = (input: CreateUserInput) =>
    execute(
      'create',
      null,
      canCreate &&
        (!input.roleIds.length || canAssignRoles) &&
        (!input.individualPermissions?.length || canManagePermissions),
      () => {
        const adapted = {
          ...input,
          ...(input.accountType === 'mdp' && input.guardian
            ? {
                guardianFirstName: input.guardian.firstName,
                guardianLastName: input.guardian.lastName,
                guardianPhoneNumber: input.guardian.phoneNumber,
              }
            : {}),
        };
        return usersService.createUser(adapted);
      },
      (result) =>
        result.verificationEmailSent
          ? 'Utworzono konto i zlecono wysłanie wiadomości z prośbą o potwierdzenie adresu e-mail.'
          : `Utworzono konto, ale nie udało się wysłać wiadomości weryfikacyjnej. ${
              result.invitationError ?? 'Sprawdź konfigurację Firebase.'
            } Ponowna wysyłka wymaga sesji użytkownika lub backendu.`
    );
  const getUserBirthDate = async (id: string) => {
    if (!canViewBirthDate || !getUser(id))
      throw new Error('Nie masz uprawnień do odczytu daty urodzenia.');
    return usersService.getUserBirthDate(id);
  };
  const updateUser = (id: string, input: UpdateUserInput) =>
    execute(
      'update',
      id,
      canEdit && (input.birthDate === undefined || canEditBirthDate),
      async () => {
        assertTarget(id);
        await usersService.updateUser(id, input);
      },
      'Zapisano dane użytkownika.'
    );
  const canChangeUserGroup = (target: User) =>
    canChangeGroup && canManageUser(target) && isGroupChangeAllowed(target);
  const updateUserGroup = (input: UpdateUserGroupInput) =>
    execute(
      'updateGroup',
      input.userId,
      canChangeGroup,
      async () => {
        const target = assertTarget(input.userId);
        if (!canChangeUserGroup(target))
          throw new Error('Nie można zmienić grupy tego użytkownika.');
        const errors = validateUserGroupChange(target, input);
        if (errors.length) throw new Error(errors.join(' '));
        await usersService.updateUserGroup({
          userId: input.userId,
          accountType: input.accountType,
        });
        setExpandedGroups((value) =>
          value.includes(input.accountType)
            ? value
            : [...value, input.accountType]
        );
      },
      'Zmieniono grupę użytkownika. Dane osobowe i uprawnienia pozostały bez zmian.'
    );
  const updateUserRoles = (input: UpdateUserRolesInput) =>
    execute(
      'updateRoles',
      input.userId,
      canAssignRoles,
      async () => {
        assertTarget(input.userId);
        await usersService.updateUserRoles(input);
      },
      'Zapisano role użytkownika.'
    );
  const updateUserPermissions = (input: UpdateUserPermissionsInput) =>
    execute(
      'updatePermissions',
      input.userId,
      canManagePermissions,
      async () => {
        assertTarget(input.userId);
        await usersService.updateUserPermissions(input);
      },
      'Zapisano uprawnienia użytkownika.'
    );
  const statusOperation = (
    id: string,
    type: UserOperation,
    permitted: boolean,
    action: (id: string) => Promise<void>,
    message: string
  ) =>
    execute(
      type,
      id,
      permitted,
      async () => {
        assertTarget(id, type === 'restore');
        await action(id);
      },
      message
    );
  const canResendUserInvitation = (target: User) =>
    canResendInvitation &&
    canManageUser(target) &&
    target.status === 'pending' &&
    target.emailVerified !== true;
  const resendUserInvitation = (id: string) =>
    execute(
      'resendInvitation',
      id,
      canResendInvitation,
      async () => {
        const target = assertTarget(id);
        if (!canResendUserInvitation(target))
          throw new Error(
            'Zaproszenie można ponowić tylko dla konta oczekującego na weryfikację.'
          );
        await usersService.resendUserInvitation(id);
      },
      'Zlecono ponowne wysłanie wiadomości weryfikacyjnej.'
    );
  const canActivateUser = (target: User) =>
    canActivate &&
    canManageUser(target) &&
    ['pending', 'inactive'].includes(target.status) &&
    target.emailVerified === true;
  const canResetUserPassword = (target: User) =>
    canResetPassword &&
    canManageUser(target) &&
    target.status === 'active' &&
    target.emailVerified === true;
  const activateUser = (id: string) =>
    execute(
      'activate',
      id,
      canActivate,
      async () => {
        const target = assertTarget(id);
        if (!canActivateUser(target))
          throw new Error(
            'Konto musi oczekiwać na aktywację lub być nieaktywne oraz posiadać potwierdzony adres e-mail.'
          );
        await usersService.activateUser(id);
      },
      'Aktywowano konto. Użytkownik może uzyskać dostęp do systemu zgodnie z nadanymi uprawnieniami.'
    );
  const deactivateUser = (id: string) =>
    statusOperation(
      id,
      'deactivate',
      canDeactivate,
      usersService.deactivateUser,
      'Dezaktywowano konto.'
    );
  const blockUser = (id: string) =>
    statusOperation(
      id,
      'block',
      canBlock,
      usersService.blockUser,
      'Zablokowano konto.'
    );
  const unblockUser = (id: string) =>
    statusOperation(
      id,
      'unblock',
      canUnblock,
      usersService.unblockUser,
      'Odblokowano konto.'
    );
  const archiveUser = (id: string) =>
    statusOperation(
      id,
      'archive',
      canArchive,
      usersService.archiveUser,
      'Zarchiwizowano konto.'
    );
  const restoreUser = (id: string) =>
    statusOperation(
      id,
      'restore',
      canRestore,
      usersService.restoreUser,
      'Przywrócono konto jako nieaktywne.'
    );
  const resetUserPassword = (id: string) =>
    execute(
      'resetPassword',
      id,
      canResetPassword,
      async () => {
        const target = assertTarget(id);
        if (!canResetUserPassword(target))
          throw new Error(
            'Link do ustawienia hasła można wysłać tylko dla aktywnego konta z potwierdzonym adresem e-mail.'
          );
        await usersService.resetUserPassword(id);
      },
      'Zlecono wysłanie wiadomości z linkiem do resetowania hasła.'
    );
  const updateUserStatus = async (input: UpdateUserStatusInput) => {
    const target = getUser(input.userId);
    if (!target) throw new Error('Nie znaleziono użytkownika.');
    if (target.status === input.status) return;
    if (target.status === 'archived' && input.status === 'inactive')
      return restoreUser(input.userId);
    if (target.status === 'blocked' && input.status === 'inactive')
      return unblockUser(input.userId);
    switch (input.status) {
      case 'active':
        if (target.status === 'blocked')
          throw new Error('Najpierw odblokuj konto.');
        return activateUser(input.userId);
      case 'inactive':
        return deactivateUser(input.userId);
      case 'blocked':
        return blockUser(input.userId);
      case 'archived':
        return archiveUser(input.userId);
      default:
        throw new Error('Niedozwolona zmiana statusu.');
    }
  };

  return {
    users,
    filteredUsers,
    groupedUsers,
    statistics,
    selectedUser,
    selectedUserId,
    filters,
    sort,
    expandedGroups,
    expandedUsers,
    loading:
      sessionLoading || (canView && (data.key !== sessionKey || data.loading)),
    error: permissions.error || (data.key === sessionKey ? data.error : null),
    operation,
    operationError,
    successMessage,
    submitting: operation !== null,
    canView,
    canCreate,
    canEdit,
    canViewBirthDate,
    canEditBirthDate,
    getUserBirthDate,
    canChangeGroup,
    canChangeUserGroup,
    canAssignRoles,
    canManagePermissions,
    canResetPassword,
    canActivate,
    canDeactivate,
    canBlock,
    canUnblock,
    canArchive,
    canRestore,
    canDelete: false,
    isMainAdministrator,
    hasActiveFilters: Boolean(
      filters.search?.trim() ||
        filters.status !== 'all' ||
        filters.group !== 'all' ||
        filters.accountType !== 'all' ||
        filters.roleId !== 'all' ||
        filters.protected !== undefined
    ),
    activeUsers: users.filter((item) => item.status === 'active'),
    pendingUsers: users.filter((item) => item.status === 'pending'),
    archivedUsers: users.filter((item) => item.status === 'archived'),
    setFilters,
    setSearch,
    setStatusFilter,
    setGroupFilter,
    setAccountTypeFilter,
    setRoleFilter,
    resetFilters,
    setSort,
    changeSort,
    resetSort: () => setSort(defaultSort),
    toggleGroup,
    toggleUser,
    expandAllGroups,
    collapseAllGroups,
    isGroupExpanded: (group: UserGroup) => expandedGroups.includes(group),
    isUserExpanded: (id: string) => expandedUsers.includes(id),
    selectUser: setSelectedUserId,
    clearSelection: () => setSelectedUserId(null),
    getUser,
    canManageUser,
    clearError,
    clearOperationError: clearError,
    clearSuccess,
    clearMessages,
    refreshUsers,
    canResendInvitation,
    canResendUserInvitation,
    resendUserInvitation,
    getUserRegistrationStage,
    verificationPendingUsers: users.filter(
      (item) =>
        item.status === 'pending' &&
        getUserRegistrationStage(item) === 'verification_pending'
    ),
    activationPendingUsers: users.filter(
      (item) =>
        item.status === 'pending' &&
        getUserRegistrationStage(item) === 'activation_pending'
    ),
    canActivateUser,
    canResetUserPassword,
    createUser,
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
    isOperatingOnUser: (id: string) => operation?.userId === id,
  };
}

export type UseUsersReturn = ReturnType<typeof useUsers>;
export default useUsers;

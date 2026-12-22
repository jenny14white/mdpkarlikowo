import type {
  Permission,
  PermissionDefinition,
  PermissionGroup,
} from '../config/permissions';

export type { Permission, PermissionDefinition, PermissionGroup };

export type PermissionId = Permission;

export type PermissionList = Permission[];

export type PermissionSource = 'role' | 'individual';

export type PermissionAssignment = {
  permission: Permission;
  source: PermissionSource;
  roleId?: string;
};

export type PermissionRequirement = {
  permissions: readonly Permission[];
  mode: 'all' | 'any';
};

export type UserPermissions = {
  userId: string;
  roleIds: string[];
  rolePermissions: PermissionList;
  individualPermissions: PermissionList;
  effectivePermissions: PermissionList;
};

export type PermissionCheckResult = {
  granted: boolean;
  requiredPermissions: PermissionList;
  missingPermissions: PermissionList;
};

export type PermissionsState = {
  permissions: PermissionList;
  roleIds: string[];
  loading: boolean;
  error: string | null;
};

export type PermissionsContextValue = PermissionsState & {
  isAdministrator: boolean;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: readonly Permission[]) => boolean;
  hasAllPermissions: (permissions: readonly Permission[]) => boolean;
  checkPermissions: (
    requirement: PermissionRequirement
  ) => PermissionCheckResult;
  refreshPermissions: () => Promise<void>;
};

export type PermissionGuardProps = {
  permission?: Permission;
  permissions?: readonly Permission[];
  mode?: 'all' | 'any';
  children: React.ReactNode;
  fallback?: React.ReactNode;
};

export type PermissionChange = {
  previousPermissions: PermissionList;
  newPermissions: PermissionList;
  addedPermissions: PermissionList;
  removedPermissions: PermissionList;
};

export type PermissionUpdateInput = {
  userId: string;
  permissions: PermissionList;
};

export type RolePermissionUpdateInput = {
  roleId: string;
  permissions: PermissionList;
};

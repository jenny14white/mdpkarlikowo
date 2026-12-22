import type { Timestamp } from 'firebase/firestore';
import type { PermissionList } from './permission';

export type RoleStatus = 'active' | 'inactive' | 'archived';

export type RoleType = 'system' | 'custom';

export type Role = {
  id: string;
  name: string;
  description: string;
  color: string;
  type: RoleType;
  status: RoleStatus;
  permissions: PermissionList;
  priority: number;
  protected: boolean;
  createdAt: Timestamp;
  createdBy: string;
  updatedAt: Timestamp | null;
  updatedBy: string | null;
  archivedAt: Timestamp | null;
  archivedBy: string | null;
};

export type RoleDocument = Omit<Role, 'id'>;

export type RoleSummary = Pick<
  Role,
  'id' | 'name' | 'color' | 'status' | 'priority'
>;

export type RoleAssignment = {
  roleId: string;
  assignedAt: Timestamp;
  assignedBy: string;
};

export type CreateRoleInput = {
  name: string;
  description: string;
  color: string;
  permissions: PermissionList;
  priority: number;
};

export type UpdateRoleInput = {
  name?: string;
  description?: string;
  color?: string;
  permissions?: PermissionList;
  priority?: number;
  status?: RoleStatus;
};

export type AssignRolesInput = {
  userId: string;
  roleIds: string[];
};

export type RoleChange = {
  roleId: string;
  previousRole: Role;
  updatedRole: Role;
  changedFields: (keyof RoleDocument)[];
  changedAt: Timestamp;
  changedBy: string;
};

export type RoleFilters = {
  search?: string;
  status?: RoleStatus | 'all';
  type?: RoleType | 'all';
};

export type RoleSortField = 'name' | 'priority' | 'createdAt' | 'updatedAt';

export type RoleSortDirection = 'asc' | 'desc';

export type RoleSort = {
  field: RoleSortField;
  direction: RoleSortDirection;
};

export type RoleStatistics = {
  total: number;
  active: number;
  inactive: number;
  archived: number;
  system: number;
  custom: number;
};

export type RoleWithStatistics = Role & {
  usersCount: number;
  permissionsCount: number;
};

export type RolesState = {
  roles: Role[];
  loading: boolean;
  error: string | null;
};

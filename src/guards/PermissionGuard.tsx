import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';

import type { Permission, PermissionGuardProps } from '../types/permission';

export function PermissionGuard({
  permission,
  permissions = [],
  mode = 'all',
  children,
  fallback = null,
}: PermissionGuardProps) {
  const {
    user,
    isAuthenticated,
    isActive,
    initialized,
    loading: authLoading,
    error: authError,
  } = useAuth();

  const {
    loading: permissionsLoading,
    error: permissionsError,
    hasAnyPermission,
    hasAllPermissions,
  } = usePermissions();

  if (!initialized || authLoading || permissionsLoading) {
    return null;
  }

  if (
    !user ||
    !isAuthenticated ||
    !isActive ||
    authError ||
    permissionsError ||
    user.mustChangePassword
  ) {
    return <>{fallback}</>;
  }

  const requiredPermissions: Permission[] = [
    ...new Set([...(permission ? [permission] : []), ...permissions]),
  ];

  if (requiredPermissions.length === 0) {
    return <>{fallback}</>;
  }

  const granted =
    mode === 'any'
      ? hasAnyPermission(requiredPermissions)
      : hasAllPermissions(requiredPermissions);

  if (!granted) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

export default PermissionGuard;

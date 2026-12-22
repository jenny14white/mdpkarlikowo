import { useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';

import { appRoutes, getRoutePermission } from '../config/navigation';
import { isValidPermission } from '../config/permissions';

import type { Permission } from '../types/permission';

type ProtectedRouteProps = {
  children?: ReactNode;
  permission?: Permission;
  permissions?: readonly Permission[];
  mode?: 'all' | 'any';
};

function LoadingScreen() {
  return (
    <section
      className="panel placeholder"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <h1>Ładowanie</h1>
      <p className="muted">Trwa weryfikacja sesji i uprawnień użytkownika.</p>
    </section>
  );
}

function VerificationError({ message }: { message: string }) {
  const { refreshPermissions } = usePermissions();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const handleRefresh = async () => {
    if (refreshing) return;

    setRefreshing(true);
    setRefreshError(null);

    try {
      await refreshPermissions();
    } catch (error) {
      setRefreshError(
        error instanceof Error
          ? error.message
          : 'Nie udało się odświeżyć uprawnień.'
      );
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section className="panel placeholder" role="alert">
      <h1>Nie udało się zweryfikować dostępu</h1>

      <p className="muted">{refreshError ?? message}</p>

      <button
        type="button"
        className="btn btn-primary"
        disabled={refreshing}
        onClick={handleRefresh}
      >
        {refreshing ? 'Odświeżanie uprawnień...' : 'Odśwież uprawnienia'}
      </button>
    </section>
  );
}

export function ProtectedRoute({
  children,
  permission,
  permissions = [],
  mode = 'all',
}: ProtectedRouteProps) {
  const location = useLocation();

  const {
    firebaseUser,
    user,
    loading: authLoading,
    initialized,
    isAuthenticated,
    isActive,
    isEmailVerified,
    requiresEmailVerification,
    requiresOnboarding,
    error: authError,
  } = useAuth();

  const {
    loading: permissionsLoading,
    error: permissionsError,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
  } = usePermissions();

  const from = {
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
  };

  if (!initialized || authLoading) {
    return <LoadingScreen />;
  }

  if (!firebaseUser) {
    return <Navigate to={appRoutes.login} replace state={{ from }} />;
  }

  if (!user || user.id !== firebaseUser.uid) {
    return (
      <Navigate
        to={appRoutes.accessDenied}
        replace
        state={{
          from,
          reason: authError ?? 'Nie udało się potwierdzić danych konta.',
        }}
      />
    );
  }

  if (
    ['active', 'pending'].includes(user.status) &&
    (requiresEmailVerification ||
      requiresOnboarding ||
      isEmailVerified !== true ||
      !firebaseUser.emailVerified ||
      user.status === 'pending' ||
      user.mustChangePassword)
  ) {
    return <Navigate to={appRoutes.login} replace state={{ from }} />;
  }

  if (!isAuthenticated || !isActive || user.status !== 'active' || authError) {
    return (
      <Navigate
        to={appRoutes.accessDenied}
        replace
        state={{
          from,
          reason: authError ?? 'Twoje konto nie posiada dostępu do systemu.',
        }}
      />
    );
  }

  if (permissionsLoading) {
    return <LoadingScreen />;
  }

  if (permissionsError) {
    return <VerificationError message={permissionsError} />;
  }

  const routePermission = getRoutePermission(location.pathname);

  const requiredRoutePermission =
    location.pathname === appRoutes.profile ? 'profile.view' : routePermission;

  if (
    requiredRoutePermission &&
    (!isValidPermission(requiredRoutePermission) ||
      !hasPermission(requiredRoutePermission))
  ) {
    return (
      <Navigate
        to={appRoutes.accessDenied}
        replace
        state={{
          from,
          reason: 'Nie posiadasz uprawnień do wyświetlenia tej strony.',
        }}
      />
    );
  }

  const requiredPermissions: Permission[] = [
    ...new Set([...(permission ? [permission] : []), ...permissions]),
  ];

  if (requiredPermissions.some((required) => !isValidPermission(required))) {
    return (
      <Navigate
        to={appRoutes.accessDenied}
        replace
        state={{
          from,
          reason: 'Nieprawidłowa konfiguracja uprawnień modułu.',
        }}
      />
    );
  }

  if (requiredPermissions.length > 0) {
    const granted =
      mode === 'any'
        ? hasAnyPermission(requiredPermissions)
        : hasAllPermissions(requiredPermissions);

    if (!granted) {
      return (
        <Navigate
          to={appRoutes.accessDenied}
          replace
          state={{
            from,
            reason: 'Nie posiadasz wymaganych uprawnień.',
          }}
        />
      );
    }
  }

  return children === undefined ? <Outlet /> : <>{children}</>;
}

export default ProtectedRoute;

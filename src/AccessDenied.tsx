import { useEffect, useState } from 'react';

import { Link, useLocation, useNavigate } from 'react-router-dom';

import {
  ShieldAlert,
  ArrowLeft,
  LogOut,
  LogIn,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  LockKeyhole,
  MailCheck,
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';

import { appRoutes, getFirstAvailableRoute } from '../config/navigation';

import '../styles/AccessDenied.css';

type AccessDeniedLocationState = {
  reason?: string;
  from?:
    | string
    | {
        pathname: string;
        search?: string;
        hash?: string;
      };
};

export function AccessDenied() {
  const location = useLocation();
  const navigate = useNavigate();

  const {
    firebaseUser,
    user,
    initialized,
    loading: authLoading,
    isAuthenticated,
    isActive,
    isEmailVerified,
    requiresEmailVerification,
    requiresOnboarding,
    logout,
    error: authError,
  } = useAuth();

  const {
    permissions,
    loading: permissionsLoading,
    error: permissionsError,
    isAdministrator,
    refreshPermissions,
  } = usePermissions();

  const [loggingOut, setLoggingOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [returnAfterRefresh, setReturnAfterRefresh] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state = location.state as AccessDeniedLocationState | null;

  const hasSession = Boolean(
    firebaseUser && user && firebaseUser.uid === user.id
  );

  const needsVerification = Boolean(
    hasSession &&
      user &&
      ['active', 'pending'].includes(user.status) &&
      (requiresEmailVerification ||
        isEmailVerified !== true ||
        !firebaseUser?.emailVerified)
  );

  const needsOnboarding = Boolean(
    hasSession &&
      user &&
      ['active', 'pending'].includes(user.status) &&
      (requiresOnboarding ||
        needsVerification ||
        user.status === 'pending' ||
        user.mustChangePassword)
  );

  const loading =
    !initialized || authLoading || (isAuthenticated && permissionsLoading);

  const firstRoute = getFirstAvailableRoute(permissions);

  const canReturn = Boolean(
    hasSession &&
      isAuthenticated &&
      isActive &&
      isEmailVerified === true &&
      user?.status === 'active' &&
      !needsOnboarding &&
      !user.mustChangePassword &&
      !loading &&
      !authError &&
      !permissionsError &&
      firstRoute !== appRoutes.accessDenied &&
      firstRoute !== appRoutes.login
  );

  const isMainAdministrator = Boolean(
    canReturn &&
      isAdministrator &&
      user?.id === 'Fb8d9qxINzZM5nyDlzIbeySR6jE3' &&
      user.protected === true &&
      user.roleIds.includes('administrator')
  );

  useEffect(() => {
    if (!initialized || loading || loggingOut || refreshing) {
      return;
    }

    if (needsOnboarding) {
      navigate(appRoutes.login, {
        replace: true,
      });

      return;
    }

    if (canReturn && (isMainAdministrator || returnAfterRefresh)) {
      navigate(firstRoute, {
        replace: true,
      });
    }
  }, [
    initialized,
    loading,
    loggingOut,
    refreshing,
    needsOnboarding,
    canReturn,
    isMainAdministrator,
    returnAfterRefresh,
    firstRoute,
    navigate,
  ]);

  const reason =
    authError ??
    permissionsError ??
    (needsVerification
      ? 'Twój adres e-mail wymaga potwierdzenia.'
      : needsOnboarding
      ? 'Musisz zakończyć konfigurację konta.'
      : canReturn
      ? 'Nie posiadasz uprawnień do wyświetlenia wybranej strony.'
      : state?.reason ??
        'Nie posiadasz wymaganych uprawnień do wyświetlenia tej strony.');

  const handleLogout = async () => {
    if (loggingOut || refreshing) return;

    setLoggingOut(true);
    setReturnAfterRefresh(false);
    setError(null);

    try {
      await logout();

      navigate(appRoutes.login, {
        replace: true,
      });
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : 'Nie udało się wylogować. Spróbuj ponownie.'
      );
    } finally {
      setLoggingOut(false);
    }
  };

  const handleRefresh = async () => {
    if (refreshing || loggingOut || !firebaseUser) {
      return;
    }

    setRefreshing(true);
    setReturnAfterRefresh(false);
    setError(null);

    try {
      await refreshPermissions();

      setReturnAfterRefresh(true);
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : 'Nie udało się odświeżyć uprawnień.'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const showLoading =
    loading ||
    refreshing ||
    (!loggingOut &&
      (needsOnboarding ||
        (canReturn && (isMainAdministrator || returnAfterRefresh))));

  return (
    <main className="access-denied-page">
      <div className="access-denied-background" aria-hidden="true" />

      <div className="access-denied-container">
        <header className="access-denied-brand">
          <img
            src="/images/logo-mdp.png"
            alt="Logo MDP Karlikowo"
            className="access-denied-logo"
          />

          <h1>
            MDP <span>KARLIKOWO</span>
          </h1>

          <p>Młodzieżowa Drużyna Pożarnicza</p>
        </header>

        <section className="access-denied-card">
          {showLoading ? (
            <div
              className="access-denied-loading"
              role="status"
              aria-live="polite"
              aria-busy="true"
            >
              <LoaderCircle size={36} className="access-denied-spinner" />

              <h2>Weryfikacja dostępu</h2>

              <p>
                {refreshing
                  ? 'Trwa odświeżanie uprawnień użytkownika.'
                  : canReturn
                  ? 'Trwa przekierowanie do panelu.'
                  : 'Trwa sprawdzanie sesji i uprawnień użytkownika.'}
              </p>
            </div>
          ) : (
            <>
              <div className="access-denied-icon">
                <ShieldAlert size={42} />
              </div>

              <div className="access-denied-code">
                <LockKeyhole size={14} />

                <span>403 — ODMOWA DOSTĘPU</span>
              </div>

              <div className="access-denied-header">
                <h2>Brak dostępu</h2>

                <p>{reason}</p>
              </div>

              {user && (
                <div className="access-denied-account">
                  <div className="access-denied-account-label">
                    Aktualnie zalogowane konto
                  </div>

                  <div className="access-denied-account-name">
                    {user.displayName ||
                      `${user.firstName} ${user.lastName}`.trim() ||
                      user.email}
                  </div>

                  <div className="access-denied-account-email">
                    {user.email}
                  </div>
                </div>
              )}

              {!user && firebaseUser?.email && (
                <div className="access-denied-account">
                  <div className="access-denied-account-label">
                    Aktualna sesja
                  </div>

                  <div className="access-denied-account-email">
                    {firebaseUser.email}
                  </div>
                </div>
              )}

              {error && (
                <div className="access-denied-error" role="alert">
                  <AlertCircle size={18} />

                  <span>{error}</span>
                </div>
              )}

              <div className="access-denied-actions">
                {canReturn && (
                  <Link
                    className="access-denied-button access-denied-button-primary"
                    to={firstRoute}
                    replace
                  >
                    <ArrowLeft size={18} />

                    <span>Wróć do panelu</span>
                  </Link>
                )}

                {needsOnboarding && (
                  <Link
                    className="access-denied-button access-denied-button-primary"
                    to={appRoutes.login}
                    replace
                  >
                    {needsVerification ? (
                      <MailCheck size={18} />
                    ) : (
                      <LockKeyhole size={18} />
                    )}

                    <span>
                      {needsVerification
                        ? 'Potwierdź adres e-mail'
                        : 'Dokończ konfigurację konta'}
                    </span>
                  </Link>
                )}

                {firebaseUser && !needsOnboarding && (
                  <button
                    type="button"
                    className="access-denied-button access-denied-button-secondary"
                    disabled={refreshing || loggingOut}
                    onClick={handleRefresh}
                  >
                    <RefreshCw
                      size={18}
                      className={
                        refreshing ? 'access-denied-spinner' : undefined
                      }
                    />

                    <span>
                      {refreshing
                        ? 'Odświeżanie uprawnień...'
                        : 'Odśwież uprawnienia'}
                    </span>
                  </button>
                )}

                {firebaseUser ? (
                  <button
                    type="button"
                    className="access-denied-button access-denied-button-secondary"
                    disabled={loggingOut || refreshing}
                    onClick={handleLogout}
                  >
                    {loggingOut ? (
                      <LoaderCircle
                        size={18}
                        className="access-denied-spinner"
                      />
                    ) : (
                      <LogOut size={18} />
                    )}

                    <span>
                      {loggingOut ? 'Wylogowywanie...' : 'Wyloguj się'}
                    </span>
                  </button>
                ) : (
                  <Link
                    className="access-denied-button access-denied-button-primary"
                    to={appRoutes.login}
                    replace
                  >
                    <LogIn size={18} />

                    <span>Przejdź do logowania</span>
                  </Link>
                )}
              </div>

              <div className="access-denied-help">
                <AlertCircle size={17} />

                <p>
                  Jeżeli uważasz, że powinieneś posiadać dostęp do tej strony,
                  skontaktuj się z administratorem systemu.
                </p>
              </div>
            </>
          )}
        </section>

        <footer className="access-denied-footer">
          <p>© {new Date().getFullYear()} MDP Karlikowo</p>

          <span>System zarządzania drużyną</span>
        </footer>
      </div>
    </main>
  );
}

export default AccessDenied;

import { useEffect, useLayoutEffect, useState, useCallback } from 'react';
import {
  Routes,
  Route,
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  appRoutes,
  navigationItems,
  getPageTitle,
  getFirstAvailableRoute,
} from './config/navigation';
import { PERMISSIONS, isValidPermission } from './config/permissions';
import { useAuth } from './hooks/useAuth';
import { usePermissions } from './hooks/usePermissions';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { Sidebar } from './components/Sidebar';
import { Dialog } from './components/Dialog';
import { DatePicker } from './components/DatePicker';
import { Dropdown } from './components/Dropdown';
import { Toast } from './components/Toast';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { AccessDenied } from './pages/AccessDenied';
import { Permissions } from './components/Permissions';
import { Users } from './components/Users';
import { Members } from './pages/Members/Members';
import { Attendance } from './pages/Attendance/Attendance';
import { Events } from './pages/Events/Events';
import { Calendar } from './pages/Calendar/Calendar';
import Equipment from './pages/equipment/Equipment';
import { Audit } from './pages/Audit/Audit';
import { Files } from './pages/Files/Files';
import { Youth } from './pages/Youth/Youth';
import { YouthCalendar } from './pages/Youth/Calendar/YouthCalendar';
import { YouthAnnouncements } from './pages/Youth/Announcements/YouthAnnouncements';
import { YouthForum } from './pages/Youth/Forum/YouthForum';
import { YouthFiles } from './pages/Youth/Files/YouthFiles';
import { SurveyResults } from './pages/Youth/SurveyResults/SurveyResults';
import { YOUTH_BASE_PATH, useYouth } from './hooks/useYouth';
import './styles/Login.css';

function scrollApplicationToTop() {
  const main = document.querySelector<HTMLElement>('.main');

  if (main) {
    main.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
  }

  window.scrollTo({
    top: 0,
    left: 0,
    behavior: 'instant',
  });
}

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useLayoutEffect(() => {
    scrollApplicationToTop();
  }, [pathname, search]);

  useEffect(() => {
    let frame: number | null = null;

    const handleScrollToTop = () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }

      frame = requestAnimationFrame(() => {
        scrollApplicationToTop();
        frame = null;
      });
    };

    window.addEventListener('mdp:scroll-to-top', handleScrollToTop);

    return () => {
      window.removeEventListener('mdp:scroll-to-top', handleScrollToTop);

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, []);

  return null;
}

function AttendanceRouteRedirect() {
  const location = useLocation();
  const { listId } = useParams<{ listId: string }>();

  const searchParams = new URLSearchParams(location.search);

  if (listId) {
    searchParams.set('listId', listId);
  }

  const search = searchParams.toString();

  return (
    <Navigate
      to={{
        pathname: appRoutes.attendance,
        search: search ? `?${search}` : '',
        hash: location.hash,
      }}
      state={location.state}
      replace
    />
  );
}

function EventsRouteRedirect() {
  const location = useLocation();
  const { eventId } = useParams<{ eventId: string }>();

  const searchParams = new URLSearchParams(location.search);

  if (eventId) {
    searchParams.set('eventId', eventId);
  }

  const search = searchParams.toString();

  return (
    <Navigate
      to={{
        pathname: appRoutes.events,
        search: search ? `?${search}` : '',
        hash: location.hash,
      }}
      state={location.state}
      replace
    />
  );
}

function SettingsDemo() {
  const [date, setDate] = useState<Date | null>(null);
  const [value, setValue] = useState('');
  const [dialog, setDialog] = useState(false);
  const [toast, setToast] = useState(false);

  const closeToast = useCallback(() => setToast(false), []);

  return (
    <section className="panel placeholder">
      <h1>Ustawienia</h1>

      <p>Podgląd wspólnych komponentów — bez zapisu danych.</p>

      <div style={{ display: 'grid', gap: 15, maxWidth: 320 }}>
        <DatePicker value={date} onChange={setDate} />

        <Dropdown
          label="Przykład wyboru"
          value={value}
          onChange={setValue}
          options={[
            { value: '', label: 'Wybierz opcję' },
            { value: 'a', label: 'Opcja A' },
            { value: 'b', label: 'Opcja B' },
          ]}
        />

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setDialog(true)}
        >
          Pokaż okno dialogowe
        </button>
      </div>

      {dialog && (
        <Dialog
          title="Zapisać zmiany?"
          tone="edit"
          confirmLabel="Zapisz zmiany"
          onClose={() => setDialog(false)}
          onConfirm={() => {
            setDialog(false);
            setToast(true);

            window.dispatchEvent(new Event('mdp:scroll-to-top'));
          }}
        >
          To wyłącznie podgląd komponentu.
        </Dialog>
      )}

      {toast && <Toast message="Podgląd powiadomienia" onClose={closeToast} />}
    </section>
  );
}

function ModulePlaceholder({ title }: { title: string }) {
  const { permissions } = usePermissions();

  const firstRoute = getFirstAvailableRoute(permissions);

  return (
    <section className="panel placeholder">
      <h1>{title}</h1>

      <p className="muted">
        Moduł zostanie uruchomiony w kolejnym etapie. Nie zapisuje jeszcze
        danych.
      </p>

      {firstRoute !== appRoutes.accessDenied && (
        <Link className="btn btn-secondary" to={firstRoute}>
          Wróć do panelu
        </Link>
      )}
    </section>
  );
}

function NotFound() {
  const { isAuthenticated } = useAuth();
  const { permissions } = usePermissions();

  return (
    <section className="panel placeholder">
      <h1>Nie znaleziono strony</h1>

      <p className="muted">
        Wybrana strona nie istnieje lub została przeniesiona.
      </p>

      <Link
        className="btn btn-primary"
        to={
          isAuthenticated
            ? getFirstAvailableRoute(permissions)
            : appRoutes.login
        }
        replace
      >
        {isAuthenticated ? 'Wróć do panelu' : 'Przejdź do logowania'}
      </Link>
    </section>
  );
}

function SessionLoading() {
  return (
    <main className="login-page">
      <div className="login-background" aria-hidden="true" />

      <div className="login-container">
        <section
          className="login-card"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="login-loading">
            <div className="login-logo-wrapper">
              <img
                src="/images/logo-mdp.png"
                alt="Logo MDP Karlikowo"
                className="login-logo"
              />
            </div>

            <h2>Ładowanie systemu</h2>

            <p>Trwa weryfikacja sesji i uprawnień użytkownika.</p>
          </div>
        </section>
      </div>
    </main>
  );
}

function VerificationGate() {
  const {
    firebaseUser,
    user,
    initialized,
    loading,
    isEmailVerified,
    requiresEmailVerification,
    sendEmailVerification,
    refreshEmailVerification,
    logout,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const run = async (action: () => Promise<void>) => {
    if (busy) return;

    setBusy(true);
    setMessage('');
    setFailed(false);

    try {
      await action();
    } catch (cause) {
      setFailed(true);

      setMessage(
        cause instanceof Error
          ? cause.message
          : 'Nie udało się wykonać operacji.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (!initialized || loading) {
    return <SessionLoading />;
  }

  const needsVerification =
    firebaseUser &&
    user &&
    firebaseUser.uid === user.id &&
    (user.status === 'active' || user.status === 'pending') &&
    (isEmailVerified !== true ||
      requiresEmailVerification ||
      !firebaseUser.emailVerified);

  if (!needsVerification) {
    return <Outlet />;
  }

  return (
    <main className="login-page">
      <div className="login-background" aria-hidden="true" />

      <div className="login-container">
        <section className="login-card">
          <div className="login-card-header">
            <div className="login-logo-wrapper">
              <img
                src="/images/logo-mdp.png"
                alt="Logo MDP Karlikowo"
                className="login-logo"
              />
            </div>

            <h2>Potwierdź adres e-mail</h2>

            <p>{firebaseUser.email}</p>

            <p>
              Wyślij wiadomość, otwórz link w skrzynce pocztowej, a następnie
              sprawdź weryfikację.
            </p>
          </div>

          {message && (
            <div
              className={
                failed
                  ? 'login-message login-message-error'
                  : 'login-message login-message-success'
              }
              role={failed ? 'alert' : 'status'}
            >
              {message}
            </div>
          )}

          <div className="login-form">
            <button
              type="button"
              className="login-submit"
              disabled={busy || !sendEmailVerification}
              onClick={() =>
                void run(async () => {
                  if (!sendEmailVerification) return;

                  await sendEmailVerification();

                  setMessage('Sprawdź skrzynkę pocztową i folder spam.');
                })
              }
            >
              Wyślij wiadomość weryfikacyjną
            </button>

            <button
              type="button"
              className="login-back-button"
              disabled={busy || !refreshEmailVerification}
              onClick={() =>
                void run(async () => {
                  if (!refreshEmailVerification) return;

                  if (!(await refreshEmailVerification())) {
                    setFailed(true);

                    setMessage('Adres e-mail nie został jeszcze potwierdzony.');
                  }
                })
              }
            >
              Potwierdziłem adres e-mail
            </button>

            <button
              type="button"
              className="login-back-button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await logout();
                })
              }
            >
              Wyloguj się
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

function SessionGate() {
  const location = useLocation();

  const {
    firebaseUser,
    user,
    initialized,
    loading,
    isAuthenticated,
    isActive,
    requiresOnboarding,
    requiresEmailVerification,
    error,
  } = useAuth();

  const { loading: permissionsLoading, error: permissionsError } =
    usePermissions();

  const from = {
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
  };

  if (!initialized || loading) {
    return <SessionLoading />;
  }

  if (!firebaseUser) {
    return <Navigate to={appRoutes.login} replace state={{ from }} />;
  }

  if (
    user &&
    user.id === firebaseUser.uid &&
    (user.status === 'active' || user.status === 'pending') &&
    (requiresOnboarding ||
      requiresEmailVerification ||
      !firebaseUser.emailVerified ||
      user.status === 'pending' ||
      user.mustChangePassword)
  ) {
    return <Navigate to={appRoutes.login} replace state={{ from }} />;
  }

  if (
    !isAuthenticated ||
    !isActive ||
    !user ||
    user.id !== firebaseUser.uid ||
    error
  ) {
    return (
      <Navigate
        to={appRoutes.accessDenied}
        replace
        state={{
          from,
          reason: error ?? 'Twoje konto nie posiada dostępu do systemu.',
        }}
      />
    );
  }

  if (permissionsLoading) {
    return <SessionLoading />;
  }

  if (permissionsError) {
    return (
      <Navigate
        to={appRoutes.accessDenied}
        replace
        state={{
          from,
          reason: permissionsError,
        }}
      />
    );
  }

  return <Outlet />;
}

function DashboardLayout() {
  const navigate = useNavigate();

  const { user, logout } = useAuth();

  const { permissions, isAdministrator, loading, error } = usePermissions();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('mdp-sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [logoutError, setLogoutError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const closeToast = useCallback(() => setLogoutError(false), []);

  useEffect(() => {
    try {
      localStorage.setItem('mdp-sidebar-collapsed', String(collapsed));
    } catch {
      return;
    }
  }, [collapsed]);

  const handleLogout = async () => {
    if (loggingOut) return;

    setLogoutError(false);
    setLoggingOut(true);

    try {
      await logout();

      navigate(appRoutes.login, {
        replace: true,
      });
    } catch {
      setLogoutError(true);
    } finally {
      setLoggingOut(false);
    }
  };

  const accountType =
    user?.accountType === 'mdp'
      ? 'Druh MDP'
      : user?.accountType === 'osp'
      ? 'Druh OSP'
      : user?.accountType === 'osp_management'
      ? 'Druh OSP Zarządzający'
      : 'Użytkownik';

  const isMainAdministrator =
    user?.id === 'Fb8d9qxINzZM5nyDlzIbeySR6jE3' &&
    user.protected === true &&
    user.roleIds.includes('administrator') &&
    isAdministrator;

  const roleLabel =
    !loading && !error && isMainAdministrator ? 'Administrator' : accountType;

  return (
    <div className="layout">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((previous) => !previous)}
        user={user?.displayName || user?.email || null}
        role={roleLabel}
        permissions={
          loading || error
            ? []
            : permissions.filter(
                (id) =>
                  id !== 'youth.view' ||
                  isAdministrator ||
                  user?.accountType === 'mdp' ||
                  user?.accountType === 'osp_management'
              )
        }
        onLogout={handleLogout}
      />

      <main className="main" id="app-main">
        <Outlet />
      </main>

      {logoutError && (
        <Toast
          message="Nie udało się wylogować. Spróbuj ponownie."
          tone="danger"
          onClose={closeToast}
        />
      )}
    </div>
  );
}

function HomePage() {
  const { user, isAuthenticated, loading, error } = useAuth();

  const status = loading
    ? 'ŁĄCZENIE...'
    : error
    ? 'BŁĄD POŁĄCZENIA'
    : isAuthenticated
    ? 'SESJA AKTYWNA'
    : 'BRAK SESJI';

  return (
    <Home
      name={user?.firstName || user?.displayName?.split(' ')[0] || null}
      status={status}
    />
  );
}

function normalizeRoutePath(path: string): string {
  return path.replace(/\/+$/, '').toLowerCase() || '/';
}

function createRouteAliases(
  mainPath: string,
  aliases: readonly string[]
): string[] {
  const normalizedMainPath = normalizeRoutePath(mainPath);

  return Array.from(new Set(aliases.map(normalizeRoutePath))).filter(
    (path) => path !== normalizedMainPath
  );
}

function createDetailsRoute(path: string, parameter: string): string {
  return `${path.replace(/\/+$/, '')}/:${parameter}`;
}

const attendanceRoutePath: string = appRoutes.attendance;

const eventsRoutePath: string = appRoutes.events;

const attendanceRouteAliases = createRouteAliases(attendanceRoutePath, [
  '/attendance',
]);

const eventsRouteAliases = createRouteAliases(eventsRoutePath, ['/events']);

const attendanceDetailsRoutes = Array.from(
  new Set(
    [attendanceRoutePath, ...attendanceRouteAliases].map((path) =>
      createDetailsRoute(path, 'listId')
    )
  )
);

const eventDetailsRoutes = Array.from(
  new Set(
    [eventsRoutePath, ...eventsRouteAliases].map((path) =>
      createDetailsRoute(path, 'eventId')
    )
  )
);

const auditRoutePath =
  navigationItems.find(
    ({ permission }) => permission === PERMISSIONS.AUDIT_LOGS_VIEW
  )?.path ?? '/dziennik';

const filesRoutePath =
  navigationItems.find(
    ({ permission }) => permission === PERMISSIONS.FILES_VIEW
  )?.path ?? '/pliki';

function YouthRouteGate() {
  const youth = useYouth();
  if (!youth.ready) return <SessionLoading />;
  if (youth.error || !youth.canView) {
    return <Navigate to={appRoutes.accessDenied} replace />;
  }
  return <Outlet />;
}

const youthRoutes = [
  { path: YOUTH_BASE_PATH, Component: Youth },
  { path: `${YOUTH_BASE_PATH}/kalendarz`, Component: YouthCalendar },
  { path: `${YOUTH_BASE_PATH}/ogloszenia`, Component: YouthAnnouncements },
  { path: `${YOUTH_BASE_PATH}/forum`, Component: YouthForum },
  { path: `${YOUTH_BASE_PATH}/pliki`, Component: YouthFiles },
  { path: `${YOUTH_BASE_PATH}/wyniki-ankiet`, Component: SurveyResults },
];

const implementedRoutes: readonly string[] = [
  ...youthRoutes.map(({ path }) => path),
  appRoutes.home,
  appRoutes.calendar,
  appRoutes.events,
  appRoutes.attendance,
  appRoutes.members,
  appRoutes.equipment,
  filesRoutePath,
  auditRoutePath,
  appRoutes.settings,
  appRoutes.permissions,
  appRoutes.users,
  ...attendanceRouteAliases,
  ...eventsRouteAliases,
  ...attendanceDetailsRoutes,
  ...eventDetailsRoutes,
];

const moduleRoutes = navigationItems.filter(
  ({ path }) =>
    !implementedRoutes.some(
      (implementedPath) =>
        normalizeRoutePath(implementedPath) === normalizeRoutePath(path)
    )
);

export default function App() {
  return (
    <>
      <ScrollToTop />

      <Routes>
        <Route element={<VerificationGate />}>
          <Route path={appRoutes.login} element={<Login />} />

          <Route path={appRoutes.accessDenied} element={<AccessDenied />} />

          <Route element={<SessionGate />}>
            <Route element={<DashboardLayout />}>
              <Route
                path={appRoutes.home}
                element={
                  <ProtectedRoute permission={PERMISSIONS.HOME_VIEW}>
                    <HomePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path={appRoutes.calendar}
                element={
                  <ProtectedRoute permission={PERMISSIONS.CALENDAR_VIEW}>
                    <Calendar />
                  </ProtectedRoute>
                }
              />

              <Route
                path={appRoutes.events}
                element={
                  <ProtectedRoute permission={PERMISSIONS.EVENTS_VIEW}>
                    <Events />
                  </ProtectedRoute>
                }
              />

              {eventsRouteAliases.map((path) => (
                <Route
                  key={`events-alias-${path}`}
                  path={path}
                  element={
                    <ProtectedRoute permission={PERMISSIONS.EVENTS_VIEW}>
                      <EventsRouteRedirect />
                    </ProtectedRoute>
                  }
                />
              ))}

              {eventDetailsRoutes.map((path) => (
                <Route
                  key={`event-details-${path}`}
                  path={path}
                  element={
                    <ProtectedRoute permission={PERMISSIONS.EVENTS_VIEW}>
                      <EventsRouteRedirect />
                    </ProtectedRoute>
                  }
                />
              ))}

              <Route
                path={appRoutes.attendance}
                element={
                  <ProtectedRoute permission={PERMISSIONS.ATTENDANCE_VIEW}>
                    <Attendance />
                  </ProtectedRoute>
                }
              />

              {attendanceRouteAliases.map((path) => (
                <Route
                  key={`attendance-alias-${path}`}
                  path={path}
                  element={
                    <ProtectedRoute permission={PERMISSIONS.ATTENDANCE_VIEW}>
                      <AttendanceRouteRedirect />
                    </ProtectedRoute>
                  }
                />
              ))}

              {attendanceDetailsRoutes.map((path) => (
                <Route
                  key={`attendance-details-${path}`}
                  path={path}
                  element={
                    <ProtectedRoute permission={PERMISSIONS.ATTENDANCE_VIEW}>
                      <AttendanceRouteRedirect />
                    </ProtectedRoute>
                  }
                />
              ))}

              <Route
                path={appRoutes.members}
                element={
                  <ProtectedRoute permission={PERMISSIONS.MEMBERS_VIEW}>
                    <Members />
                  </ProtectedRoute>
                }
              />

              <Route
                path={appRoutes.equipment}
                element={
                  <ProtectedRoute permission={PERMISSIONS.EQUIPMENT_VIEW}>
                    <Equipment />
                  </ProtectedRoute>
                }
              />

              <Route
                path={filesRoutePath}
                element={
                  <ProtectedRoute permission={PERMISSIONS.FILES_VIEW}>
                    <Files />
                  </ProtectedRoute>
                }
              />

              <Route
                path={auditRoutePath}
                element={
                  <ProtectedRoute permission={PERMISSIONS.AUDIT_LOGS_VIEW}>
                    <Audit />
                  </ProtectedRoute>
                }
              />

              <Route
                path={appRoutes.settings}
                element={
                  <ProtectedRoute permission={PERMISSIONS.SETTINGS_VIEW}>
                    <SettingsDemo />
                  </ProtectedRoute>
                }
              />

              <Route
                path={appRoutes.permissions}
                element={
                  <ProtectedRoute permission={PERMISSIONS.PERMISSIONS_VIEW}>
                    <Permissions />
                  </ProtectedRoute>
                }
              />

              <Route
                path={appRoutes.users}
                element={
                  <ProtectedRoute permission={PERMISSIONS.USERS_VIEW}>
                    <Users />
                  </ProtectedRoute>
                }
              />

              <Route element={<YouthRouteGate />}>
                {youthRoutes.map(({ path, Component }) => (
                  <Route key={path} path={path} element={<Component />} />
                ))}
              </Route>

              {moduleRoutes.map(({ id, path, label, permission }) => (
                <Route
                  key={id}
                  path={path}
                  element={
                    isValidPermission(permission) ? (
                      <ProtectedRoute permission={permission}>
                        <ModulePlaceholder title={label} />
                      </ProtectedRoute>
                    ) : (
                      <Navigate
                        to={appRoutes.accessDenied}
                        replace
                        state={{
                          reason:
                            'Nieprawidłowa konfiguracja uprawnień modułu.',
                        }}
                      />
                    )
                  }
                />
              ))}

              <Route
                path={appRoutes.profile}
                element={
                  <ProtectedRoute permission={PERMISSIONS.PROFILE_VIEW}>
                    <ModulePlaceholder
                      title={getPageTitle(appRoutes.profile)}
                    />
                  </ProtectedRoute>
                }
              />

              <Route path={appRoutes.notFound} element={<NotFound />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </>
  );
}

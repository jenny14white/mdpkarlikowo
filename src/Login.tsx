import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  LogIn,
  ArrowLeft,
  ArrowRight,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';
import {
  appRoutes,
  getFirstAvailableRoute,
  getRoutePermission,
} from '../config/navigation';
import { isValidPermission } from '../config/permissions';
import '../styles/Login.css';

type LoginMode = 'login' | 'reset' | 'first';
type LocationState = {
  from?: { pathname?: string; search?: string; hash?: string };
};

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    firebaseUser,
    user,
    login,
    logout,
    resetPassword,
    clearError,
    initialized,
    isAuthenticated,
    isActive,
    requiresEmailVerification,
    requiresOnboarding,
    requestFirstLogin,
    sendEmailVerification,
    refreshEmailVerification,
    refreshUser,
    loading: authLoading,
    error: authError,
  } = useAuth();
  const {
    permissions,
    hasPermission,
    loading: permissionsLoading,
    error: permissionsError,
  } = usePermissions();
  const [mode, setMode] = useState<LoginMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const sessionLoading =
    !initialized || authLoading || (isAuthenticated && permissionsLoading);
  const eligibleSession = Boolean(
    firebaseUser &&
      user &&
      firebaseUser.uid === user.id &&
      ['active', 'pending'].includes(user.status)
  );
  const verification = eligibleSession && Boolean(requiresEmailVerification);
  const pending = eligibleSession && user?.status === 'pending';
  const passwordRequired = eligibleSession && Boolean(user?.mustChangePassword);

  useEffect(() => {
    if (
      sessionLoading ||
      authError ||
      permissionsError ||
      !isAuthenticated ||
      !isActive ||
      !user ||
      requiresOnboarding ||
      requiresEmailVerification ||
      user.mustChangePassword
    )
      return;
    const state = location.state as LocationState | null;
    const path = state?.from?.pathname;
    if (
      path &&
      path.startsWith('/') &&
      !path.startsWith('//') &&
      !path.includes('\\') &&
      path !== appRoutes.login &&
      path !== appRoutes.accessDenied
    ) {
      const required =
        path === appRoutes.profile ? 'profile.view' : getRoutePermission(path);
      if (required && isValidPermission(required) && hasPermission(required)) {
        navigate(
          {
            pathname: path,
            search: state?.from?.search ?? '',
            hash: state?.from?.hash ?? '',
          },
          { replace: true }
        );
        return;
      }
    }
    navigate(getFirstAvailableRoute(permissions), { replace: true });
  }, [
    sessionLoading,
    authError,
    permissionsError,
    isAuthenticated,
    isActive,
    user,
    requiresOnboarding,
    requiresEmailVerification,
    permissions,
    hasPermission,
    location.state,
    navigate,
  ]);

  const clearMessages = () => {
    setError(null);
    setSuccess(null);
    clearError();
  };
  const changeMode = (next: LoginMode) => {
    if (submitting) return;
    clearMessages();
    setPassword('');
    setShowPassword(false);
    setMode(next);
  };
  const perform = async (action: () => Promise<void>) => {
    if (submitting) return;
    clearMessages();
    setSubmitting(true);
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Nie udało się wykonać operacji.'
      );
    } finally {
      setSubmitting(false);
    }
  };
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sessionLoading || submitting) return;
    void perform(async () => {
      const normalized = email.trim().toLowerCase();
      if (
        normalized.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
      )
        throw new Error('Wprowadź prawidłowy adres e-mail.');
      if (mode === 'login') {
        if (!password) throw new Error('Wprowadź hasło.');
        await login({ email: normalized, password });
        setPassword('');
        setShowPassword(false);
      } else {
        if (mode === 'first') {
          if (!requestFirstLogin)
            throw new Error('Pierwsze logowanie jest chwilowo niedostępne.');
          const result = await requestFirstLogin({ email: normalized });
          setSuccess(`${result.message} Sprawdź również folder spam.`);
        } else {
          await resetPassword(normalized);
          setSuccess(
            'Jeżeli konto istnieje, możesz otrzymać wiadomość z linkiem do zmiany hasła. Sprawdź również folder spam.'
          );
        }
      }
    });
  };
  const handleLogout = () =>
    void perform(async () => {
      await logout();
      setPassword('');
      setShowPassword(false);
      setMode('login');
    });
  const currentError =
    error ?? authError ?? (isAuthenticated ? permissionsError : null);
  const unavailable = Boolean(
    firebaseUser &&
      (!isAuthenticated || !isActive || authError || permissionsError)
  );
  const busyIcon = <LoaderCircle size={18} className="login-spinner" />;
  const title = verification
    ? 'Zweryfikuj adres e-mail'
    : pending
    ? 'Oczekiwanie na aktywację'
    : passwordRequired
    ? 'Ustaw nowe hasło'
    : unavailable
    ? 'Brak dostępu'
    : mode === 'first'
    ? 'Pierwsze logowanie'
    : mode === 'reset'
    ? 'Resetowanie hasła'
    : 'Zaloguj się';

  return (
    <main className="login-page">
      <div className="login-background" aria-hidden="true" />
      <div className="login-container">
        <div className="login-brand">
          <div className="login-logo-wrapper">
            <img
              src="/images/logo-mdp.png"
              alt="Logo MDP Karlikowo"
              className="login-logo"
            />
          </div>
          <h1 className="login-brand-title">
            MDP <span>KARLIKOWO</span>
          </h1>
          <p className="login-brand-description">
            Młodzieżowa Drużyna Pożarnicza
          </p>
        </div>
        <section className="login-card">
          {sessionLoading ? (
            <div className="login-loading" role="status">
              <LoaderCircle size={32} className="login-spinner" />
              <h2>Weryfikacja sesji</h2>
              <p>Trwa sprawdzanie danych konta.</p>
            </div>
          ) : (
            <>
              <div className="login-card-header">
                <div className="login-header-icon">
                  {verification ? (
                    <Mail size={24} />
                  ) : unavailable && !pending ? (
                    <AlertCircle size={24} />
                  ) : mode === 'login' ? (
                    <ShieldCheck size={24} />
                  ) : (
                    <KeyRound size={24} />
                  )}
                </div>
                <h2>{title}</h2>
                <p>
                  {verification
                    ? `Potwierdź adres ${
                        firebaseUser?.email ?? ''
                      }, korzystając z linku w wiadomości.`
                    : pending
                    ? 'Twój adres e-mail został potwierdzony. Poczekaj na aktywację konta przez administratora.'
                    : passwordRequired
                    ? 'Skorzystaj z linku do ustawienia nowego hasła.'
                    : unavailable
                    ? 'Nie można uzyskać dostępu do systemu z tego konta.'
                    : mode === 'login'
                    ? 'Wprowadź dane, aby uzyskać dostęp do panelu.'
                    : mode === 'first'
                    ? 'Potwierdź adres e-mail z otrzymanej wiadomości, następnie ustaw hasło i zaloguj się. Dostęp do panelu wymaga aktywacji przez administratora.'
                    : 'Podaj adres e-mail przypisany do Twojego konta.'}
                </p>
              </div>
              {currentError && (
                <div className="login-message login-message-error" role="alert">
                  <AlertCircle size={18} />
                  <span>{currentError}</span>
                </div>
              )}
              {success && (
                <div
                  className="login-message login-message-success"
                  role="status"
                >
                  <CheckCircle2 size={18} />
                  <span>{success}</span>
                </div>
              )}
              {verification || pending || passwordRequired || unavailable ? (
                <div className="login-form">
                  {verification && (
                    <>
                      <button
                        type="button"
                        className="login-submit"
                        disabled={submitting || !refreshEmailVerification}
                        onClick={() =>
                          void perform(async () => {
                            if (!(await refreshEmailVerification?.()))
                              setError(
                                'Adres e-mail nie został jeszcze zweryfikowany.'
                              );
                          })
                        }
                      >
                        {submitting ? busyIcon : <CheckCircle2 size={18} />}{' '}
                        Sprawdź weryfikację
                      </button>
                      <button
                        type="button"
                        className="login-back-button"
                        disabled={submitting || !sendEmailVerification}
                        onClick={() =>
                          void perform(async () => {
                            await sendEmailVerification?.();
                            setSuccess(
                              'Sprawdź skrzynkę pocztową i folder spam.'
                            );
                          })
                        }
                      >
                        <Mail size={16} /> Wyślij ponownie wiadomość
                      </button>
                    </>
                  )}
                  {!verification && pending && (
                    <button
                      type="button"
                      className="login-submit"
                      disabled={submitting}
                      onClick={() =>
                        void perform(async () => {
                          await refreshUser();
                        })
                      }
                    >
                      {submitting ? busyIcon : <CheckCircle2 size={18} />}{' '}
                      Sprawdź aktywację
                    </button>
                  )}
                  {!verification && !pending && passwordRequired && (
                    <button
                      type="button"
                      className="login-submit"
                      disabled={submitting}
                      onClick={() =>
                        void perform(async () => {
                          if (!firebaseUser?.email)
                            throw new Error('Brak adresu e-mail.');
                          await resetPassword(firebaseUser.email);
                          setSuccess('Sprawdź skrzynkę pocztową.');
                        })
                      }
                    >
                      <Mail size={18} /> Wyślij link do zmiany hasła
                    </button>
                  )}
                  <button
                    type="button"
                    className="login-back-button"
                    disabled={submitting}
                    onClick={handleLogout}
                  >
                    <LogOut size={18} /> Wyloguj się
                  </button>
                </div>
              ) : (
                <form className="login-form" onSubmit={handleSubmit} noValidate>
                  <div className="login-form-group">
                    <label htmlFor="login-email">Adres e-mail</label>
                    <div className="login-input-wrapper">
                      <Mail
                        size={18}
                        className="login-input-icon"
                        aria-hidden="true"
                      />
                      <input
                        id="login-email"
                        name="email"
                        type="email"
                        placeholder="Wprowadź adres e-mail"
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={email}
                        disabled={submitting}
                        required
                        onChange={(event) => {
                          setEmail(event.target.value);
                          clearMessages();
                        }}
                      />
                    </div>
                  </div>
                  {mode === 'login' && (
                    <>
                      <div className="login-form-group">
                        <label htmlFor="login-password">Hasło</label>
                        <div className="login-input-wrapper">
                          <LockKeyhole
                            size={18}
                            className="login-input-icon"
                            aria-hidden="true"
                          />
                          <input
                            id="login-password"
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Wprowadź hasło"
                            autoComplete="current-password"
                            value={password}
                            disabled={submitting}
                            required
                            onChange={(event) => {
                              setPassword(event.target.value);
                              clearMessages();
                            }}
                          />
                          <button
                            type="button"
                            className="login-password-toggle"
                            disabled={submitting}
                            aria-label={
                              showPassword ? 'Ukryj hasło' : 'Pokaż hasło'
                            }
                            aria-pressed={showPassword}
                            onClick={() => setShowPassword((value) => !value)}
                          >
                            {showPassword ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="login-form-options">
                        <button
                          type="button"
                          className="login-text-button"
                          disabled={submitting}
                          onClick={() => changeMode('reset')}
                        >
                          Nie pamiętasz hasła?
                        </button>
                      </div>
                    </>
                  )}
                  <button
                    type="submit"
                    className="login-submit"
                    disabled={submitting}
                    aria-busy={submitting}
                  >
                    {submitting ? (
                      busyIcon
                    ) : mode === 'login' ? (
                      <LogIn size={18} />
                    ) : mode === 'first' ? (
                      <ArrowRight size={18} />
                    ) : (
                      <Mail size={18} />
                    )}
                    <span>
                      {submitting
                        ? 'Proszę czekać...'
                        : mode === 'login'
                        ? 'Zaloguj się'
                        : mode === 'first'
                        ? 'Pierwsze logowanie'
                        : 'Wyślij link resetujący'}
                    </span>
                  </button>
                  {mode === 'login' ? (
                    <button
                      type="button"
                      className="login-back-button"
                      disabled={submitting}
                      onClick={() => changeMode('first')}
                    >
                      Pierwsze logowanie <ArrowRight size={16} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="login-back-button"
                      disabled={submitting}
                      onClick={() => changeMode('login')}
                    >
                      <ArrowLeft size={16} /> Wróć do logowania
                    </button>
                  )}
                </form>
              )}
              <div className="login-card-footer">
                <ShieldCheck size={15} />
                <span>Dostęp wyłącznie dla uprawnionych użytkowników</span>
              </div>
            </>
          )}
        </section>
        <div className="login-help">
          <p>Nie masz konta lub potrzebujesz pomocy?</p>
          <span>Skontaktuj się z administratorem systemu.</span>
        </div>
        <footer className="login-footer">
          <p>© {new Date().getFullYear()} MDP Karlikowo</p>
          <span>System zarządzania drużyną</span>
        </footer>
      </div>
    </main>
  );
}

export default Login;

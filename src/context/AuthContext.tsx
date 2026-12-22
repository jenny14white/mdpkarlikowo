import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
  sendEmailVerification as firebaseSendEmailVerification,
  reload,
  getIdToken,
  getIdTokenResult,
  type User as FirebaseUser,
} from 'firebase/auth';

import {
  doc,
  getDocFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';

import { FirebaseError } from 'firebase/app';

import { auth, db, configured } from '../lib/firebase';

import type {
  User,
  UserDocument,
  AuthContextValue,
  LoginInput,
  ChangePasswordInput,
  FirstLoginInput,
  FirstLoginResult,
} from '../types/user';

import { validatePassword } from '../types/user';

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined
);

type AuthProviderProps = {
  children: ReactNode;
};

function getAuthErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/expired-action-code':
      case 'auth/invalid-action-code':
        return 'Link jest nieprawidłowy, wygasł lub został już wykorzystany.';

      case 'auth/invalid-email':
        return 'Podany adres e-mail jest nieprawidłowy.';

      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
        return 'Nieprawidłowy adres e-mail lub hasło.';

      case 'auth/user-disabled':
        return 'To konto zostało zablokowane.';

      case 'auth/quota-exceeded':
        return 'Przekroczono limit wysyłania wiadomości Firebase.';

      case 'auth/too-many-requests':
        return 'Zbyt wiele prób. Spróbuj ponownie później.';

      case 'auth/network-request-failed':
        return 'Brak połączenia z internetem.';

      case 'auth/weak-password':
        return 'Podane hasło jest zbyt słabe.';

      case 'auth/requires-recent-login':
        return 'Zaloguj się ponownie, aby wykonać tę operację.';

      case 'auth/operation-not-allowed':
        return 'Ta metoda logowania nie jest dostępna.';

      case 'auth/email-already-in-use':
        return 'Podany adres e-mail jest już używany.';

      case 'auth/invalid-api-key':
        return 'Konfiguracja Firebase jest nieprawidłowa.';

      case 'permission-denied':
        return 'Brak uprawnień do odczytu danych konta.';

      case 'unavailable':
        return 'Usługa jest chwilowo niedostępna.';

      default:
        return 'Wystąpił błąd uwierzytelniania.';
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Wystąpił nieoczekiwany błąd.';
}

function getAccountStatusError(user: User): string | null {
  switch (user.status) {
    case 'active':
      return null;

    case 'inactive':
      return 'Twoje konto jest nieaktywne.';

    case 'blocked':
      return 'Twoje konto zostało zablokowane.';

    case 'pending':
      return null;

    case 'archived':
      return 'Twoje konto zostało zarchiwizowane.';

    default:
      return 'Nieprawidłowy status konta.';
  }
}

async function synchronizeVerifiedEmail(current: FirebaseUser) {
  if (!auth || !db || auth.currentUser !== current || !current.emailVerified)
    return;
  const token = await getIdTokenResult(current);
  if (token.claims.email_verified !== true || !current.email) return;
  const reference = doc(db, 'users', current.uid);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists() || auth?.currentUser !== current) return;
    const profile = snapshot.data();
    if (!['pending', 'active', 'inactive'].includes(profile.status)) return;
    if (profile.email !== current.email || token.claims.email !== profile.email)
      return;
    if (profile.emailVerified === true) return;
    transaction.update(reference, {
      emailVerified: true,
      emailVerifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: current.uid,
    });
  });
}

export function isInvitationLink(_link?: string): boolean {
  return false;
}

export async function completeInvitation(
  _email: string,
  _link?: string
): Promise<void> {
  throw new Error(
    'Logowanie linkiem zostało wyłączone. Skorzystaj ze standardowej weryfikacji adresu e-mail.'
  );
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);

  const [isEmailVerified, setIsEmailVerified] = useState(false);

  const [user, setUser] = useState<User | null>(null);

  const [loading, setLoading] = useState(true);

  const [initialized, setInitialized] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  useEffect(() => {
    if (!configured || !auth || !db) {
      setFirebaseUser(null);
      setIsEmailVerified(false);
      setUser(null);
      setLoading(false);
      setInitialized(true);
      setError('Firebase nie został skonfigurowany.');
      return;
    }

    const firebaseAuth = auth;
    const firestore = db;
    firebaseAuth.languageCode = 'pl';

    let unsubscribeUser: Unsubscribe | null = null;
    let active = true;
    let sessionVersion = 0;

    const unsubscribeAuth = onAuthStateChanged(
      firebaseAuth,
      async (currentUser) => {
        if (!active) return;

        sessionVersion += 1;

        const currentVersion = sessionVersion;

        unsubscribeUser?.();
        unsubscribeUser = null;

        setFirebaseUser(currentUser);
        setIsEmailVerified(false);
        setUser(null);

        if (!currentUser) {
          setLoading(false);
          setInitialized(true);
          return;
        }

        setLoading(true);
        setError(null);

        try {
          await reload(currentUser);
          const token = await getIdTokenResult(currentUser, true);
          if (
            !active ||
            currentVersion !== sessionVersion ||
            firebaseAuth.currentUser !== currentUser
          )
            return;
          setIsEmailVerified(
            currentUser.emailVerified && token.claims.email_verified === true
          );
        } catch (cause) {
          if (!active || currentVersion !== sessionVersion) return;
          setIsEmailVerified(false);
          setError(getAuthErrorMessage(cause));
          setLoading(false);
          setInitialized(true);
          return;
        }

        try {
          await synchronizeVerifiedEmail(currentUser);
        } catch (cause) {
          console.warn(
            'Synchronizacja weryfikacji e-mail:',
            cause instanceof FirebaseError ? cause.code : 'unknown'
          );
        }
        if (
          !active ||
          currentVersion !== sessionVersion ||
          firebaseAuth.currentUser !== currentUser
        )
          return;

        const userRef = doc(firestore, 'users', currentUser.uid);

        unsubscribeUser = onSnapshot(
          userRef,
          { includeMetadataChanges: true },
          (snapshot) => {
            if (!active || currentVersion !== sessionVersion) {
              return;
            }

            if (
              snapshot.metadata.fromCache ||
              snapshot.metadata.hasPendingWrites
            ) {
              setUser(null);
              setLoading(true);
              return;
            }

            if (!snapshot.exists()) {
              setUser(null);
              setError('Nie znaleziono konta użytkownika w systemie.');
              setLoading(false);
              setInitialized(true);
              return;
            }

            const userData: User = {
              ...(snapshot.data() as UserDocument),
              id: snapshot.id,
            };

            const statusError = getAccountStatusError(userData);

            if (statusError) {
              setUser(null);
              setError(statusError);
              setLoading(false);
              setInitialized(true);
              return;
            }

            setUser(userData);
            setError(null);
            setLoading(false);
            setInitialized(true);
          },
          (snapshotError) => {
            if (!active || currentVersion !== sessionVersion) {
              return;
            }

            setUser(null);
            setError(getAuthErrorMessage(snapshotError));
            setLoading(false);
            setInitialized(true);
          }
        );
      },
      (authError) => {
        if (!active) return;

        sessionVersion += 1;

        unsubscribeUser?.();
        unsubscribeUser = null;

        setFirebaseUser(null);
        setIsEmailVerified(false);
        setUser(null);
        setError(getAuthErrorMessage(authError));
        setLoading(false);
        setInitialized(true);
      }
    );

    return () => {
      active = false;
      sessionVersion += 1;

      unsubscribeAuth();
      unsubscribeUser?.();
    };
  }, []);

  const login = useCallback(async ({ email, password }: LoginInput) => {
    setError(null);

    try {
      if (!auth || !db || !configured) {
        throw new Error('Firebase nie został skonfigurowany.');
      }

      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedEmail || !password) {
        throw new Error('Wprowadź adres e-mail oraz hasło.');
      }

      const credential = await signInWithEmailAndPassword(
        auth,
        normalizedEmail,
        password
      );

      try {
        const userRef = doc(db, 'users', credential.user.uid);

        const snapshot = await getDocFromServer(userRef);

        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
          throw new Error(
            'Nie można potwierdzić statusu konta. Sprawdź połączenie z internetem.'
          );
        }

        if (!snapshot.exists()) {
          throw new Error('Nie znaleziono konta użytkownika w systemie.');
        }

        const userData: User = {
          ...(snapshot.data() as UserDocument),
          id: snapshot.id,
        };

        const statusError = getAccountStatusError(userData);

        if (statusError) {
          throw new Error(statusError);
        }
      } catch (profileError) {
        if (auth.currentUser?.uid === credential.user.uid) {
          await signOut(auth);
        }

        throw profileError;
      }
    } catch (loginError) {
      const message = getAuthErrorMessage(loginError);

      setError(message);

      throw new Error(message);
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);

    try {
      if (!auth) {
        throw new Error('Firebase nie został skonfigurowany.');
      }

      await signOut(auth);

      setFirebaseUser(null);
      setIsEmailVerified(false);
      setUser(null);
    } catch (logoutError) {
      const message = getAuthErrorMessage(logoutError);

      setError(message);

      throw new Error(message);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    setError(null);

    try {
      if (!auth) {
        throw new Error('Firebase nie został skonfigurowany.');
      }

      const normalizedEmail = email.trim().toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error('Wprowadź adres e-mail.');
      }

      auth.languageCode = 'pl';
      await sendPasswordResetEmail(auth, normalizedEmail);
    } catch (resetError) {
      if (
        resetError instanceof FirebaseError &&
        resetError.code === 'auth/user-not-found'
      ) {
        return;
      }

      const message = getAuthErrorMessage(resetError);

      setError(message);

      throw new Error(message);
    }
  }, []);

  const changePassword = useCallback(
    async ({
      currentPassword,
      newPassword,
      confirmPassword,
    }: ChangePasswordInput) => {
      setError(null);

      try {
        if (!auth?.currentUser || !user) {
          throw new Error('Musisz zalogować się ponownie.');
        }

        const currentUser = auth.currentUser;

        if (currentUser.uid !== user.id || user.status !== 'active') {
          throw new Error('Brak dostępu do tej operacji.');
        }

        if (!currentUser.email) {
          throw new Error('Konto nie posiada adresu e-mail.');
        }

        if (!currentPassword || !newPassword || !confirmPassword) {
          throw new Error('Uzupełnij wszystkie wymagane pola.');
        }

        const validation = validatePassword(newPassword);
        if (!validation.valid) {
          throw new Error(validation.errors.join(' '));
        }

        if (newPassword !== confirmPassword) {
          throw new Error('Podane hasła nie są identyczne.');
        }

        if (currentPassword === newPassword) {
          throw new Error('Nowe hasło musi różnić się od obecnego.');
        }

        const credential = EmailAuthProvider.credential(
          currentUser.email,
          currentPassword
        );

        await reauthenticateWithCredential(currentUser, credential);

        await updatePassword(currentUser, newPassword);
        await getIdToken(currentUser, true);
      } catch (passwordError) {
        const message = getAuthErrorMessage(passwordError);

        setError(message);

        throw new Error(message);
      }
    },
    [user]
  );

  const refreshUser = useCallback(async () => {
    if (!auth?.currentUser || !db) {
      setUser(null);
      return;
    }

    const currentUser = auth.currentUser;

    setLoading(true);
    setError(null);

    try {
      const userRef = doc(db, 'users', currentUser.uid);

      await reload(currentUser);
      const token = await getIdTokenResult(currentUser, true);
      try {
        await synchronizeVerifiedEmail(currentUser);
      } catch (cause) {
        console.warn(
          'Synchronizacja weryfikacji e-mail:',
          cause instanceof FirebaseError ? cause.code : 'unknown'
        );
      }
      const snapshot = await getDocFromServer(userRef);

      if (auth.currentUser !== currentUser) {
        return;
      }

      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
        throw new Error('Nie można potwierdzić aktualnych danych konta.');
      }

      if (!snapshot.exists()) {
        throw new Error('Nie znaleziono konta użytkownika.');
      }

      const userData: User = {
        ...(snapshot.data() as UserDocument),
        id: snapshot.id,
      };

      const statusError = getAccountStatusError(userData);

      if (statusError) {
        throw new Error(statusError);
      }

      setIsEmailVerified(
        currentUser.emailVerified && token.claims.email_verified === true
      );
      setUser(userData);
    } catch (refreshError) {
      if (auth.currentUser?.uid !== currentUser.uid) {
        return;
      }

      const message = getAuthErrorMessage(refreshError);

      setUser(null);
      setError(message);

      throw new Error(message);
    } finally {
      if (auth.currentUser?.uid === currentUser.uid) {
        setLoading(false);
      }
    }
  }, []);

  const requestFirstLogin = useCallback(
    async ({ email }: FirstLoginInput): Promise<FirstLoginResult> => {
      await resetPassword(email);
      return {
        accepted: true,
        message:
          'Jeżeli konto istnieje, możesz otrzymać link do ustawienia hasła. Dostęp do systemu wymaga potwierdzenia adresu e-mail i aktywacji przez administratora.',
      };
    },
    [resetPassword]
  );

  const sendEmailVerification = useCallback(async () => {
    setError(null);
    try {
      const current = auth?.currentUser;
      if (
        !auth ||
        !current ||
        !user ||
        current.uid !== user.id ||
        !['active', 'pending'].includes(user.status)
      ) {
        throw new Error('Zaloguj się, aby zweryfikować adres e-mail.');
      }
      auth.languageCode = 'pl';
      await reload(current);
      if (auth.currentUser !== current)
        throw new Error('Sesja została zmieniona.');
      if (!current.emailVerified) await firebaseSendEmailVerification(current);
      else {
        const token = await getIdTokenResult(current, true);
        if (auth.currentUser !== current)
          throw new Error('Sesja została zmieniona.');
        setIsEmailVerified(token.claims.email_verified === true);
        await refreshUser();
      }
    } catch (cause) {
      const message = getAuthErrorMessage(cause);
      setError(message);
      throw new Error(message);
    }
  }, [user, refreshUser]);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    const current = auth?.currentUser;
    if (!current) throw new Error('Musisz się zalogować.');
    await refreshUser();
    const token = await getIdTokenResult(current);
    return (
      auth?.currentUser === current &&
      current.emailVerified &&
      token.claims.email_verified === true
    );
  }, [refreshUser]);

  const hasSession =
    firebaseUser !== null && user !== null && firebaseUser.uid === user.id;
  const requiresEmailVerification = hasSession && !isEmailVerified;
  const requiresOnboarding =
    hasSession &&
    (user?.status === 'pending' ||
      !isEmailVerified ||
      user?.mustChangePassword === true);
  const isAuthenticated =
    hasSession && user?.status === 'active' && isEmailVerified;
  const isActive = isAuthenticated;

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      user,
      loading,
      error,
      initialized,
      isAuthenticated,
      isActive,
      isEmailVerified,
      requiresEmailVerification,
      requiresOnboarding,
      login,
      logout,
      resetPassword,
      changePassword,
      refreshUser,
      clearError,
      requestFirstLogin,
      sendEmailVerification,
      refreshEmailVerification,
    }),
    [
      firebaseUser,
      user,
      loading,
      error,
      initialized,
      isAuthenticated,
      isActive,
      isEmailVerified,
      requiresEmailVerification,
      requiresOnboarding,
      login,
      logout,
      resetPassword,
      changePassword,
      refreshUser,
      clearError,
      requestFirstLogin,
      sendEmailVerification,
      refreshEmailVerification,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

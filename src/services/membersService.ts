import { FirebaseError } from 'firebase/app';
import {
  collection,
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { AUDIT_COLLECTION } from '../types/audit';
import { usersService } from './usersService';
import {
  isMember,
  type Member,
  type MemberExtra,
  type MemberDetailsData,
} from '../types/member';

const MEMBERS_COLLECTION = 'memberDetails';
const USERS_COLLECTION = 'users';
const PRIVATE_COLLECTION = 'userPrivateData';
const GUARDIAN_COLLECTION = 'userGuardianData';

function validateId(id: string): string {
  const value = id.trim();

  if (
    !value ||
    value.length > 128 ||
    value.includes('/') ||
    value === '.' ||
    value === '..'
  ) {
    throw new Error('Nieprawidłowy identyfikator członka.');
  }

  return value;
}

function normalizeError(cause: unknown, operation: string): Error {
  if (cause instanceof FirebaseError) {
    switch (cause.code) {
      case 'permission-denied':
        return new Error(
          `Firebase odrzucił operację: ${operation}. Sprawdź reguły Firestore oraz uprawnienia użytkownika.`
        );

      case 'unauthenticated':
        return new Error('Sesja użytkownika wygasła. Zaloguj się ponownie.');

      case 'unavailable':
        return new Error('Brak połączenia z Firebase. Spróbuj ponownie.');

      case 'not-found':
        return new Error('Nie znaleziono wymaganych danych członka.');

      case 'resource-exhausted':
        return new Error('Przekroczono limit operacji Firebase.');

      default:
        return new Error(`Błąd Firebase (${cause.code}): ${operation}.`);
    }
  }

  if (cause instanceof Error) {
    return cause;
  }

  return new Error(`Nie udało się wykonać operacji: ${operation}.`);
}

function assertSession(uid: string): void {
  if (auth?.currentUser?.uid !== uid) {
    throw new Error('Sesja użytkownika została zmieniona.');
  }
}

export function subscribeMembers(
  next: (members: Member[]) => void,
  fail: (error: Error) => void
) {
  return usersService.subscribeToUsers(
    (users) => {
      const members = users.filter(isMember);

      next(members);
    },
    (cause) => {
      fail(normalizeError(cause, 'pobieranie listy członków'));
    }
  );
}

export async function getMemberDetails(id: string): Promise<MemberDetailsData> {
  const database = db;
  const currentUser = auth?.currentUser;
  const memberId = validateId(id);

  if (!database) {
    throw new Error('Brak połączenia z Firebase.');
  }

  if (!currentUser) {
    throw new Error('Brak aktywnej sesji.');
  }

  try {
    const [extra, birth, guardian] = await Promise.all([
      getDocFromServer(doc(database, MEMBERS_COLLECTION, memberId)).catch(
        (cause) => {
          throw normalizeError(cause, 'odczyt adresu zamieszkania i uwag');
        }
      ),

      getDocFromServer(doc(database, PRIVATE_COLLECTION, memberId)).catch(
        (cause) => {
          throw normalizeError(cause, 'odczyt daty urodzenia');
        }
      ),

      getDocFromServer(doc(database, GUARDIAN_COLLECTION, memberId)).catch(
        (cause) => {
          throw normalizeError(cause, 'odczyt danych opiekuna');
        }
      ),
    ]);

    assertSession(currentUser.uid);

    const extraData = extra.data();
    const birthData = birth.data();
    const guardianData = guardian.data();

    return {
      address: typeof extraData?.address === 'string' ? extraData.address : '',

      notes: typeof extraData?.notes === 'string' ? extraData.notes : '',

      birthDate:
        typeof birthData?.birthDate === 'string' ? birthData.birthDate : null,

      guardianPhone:
        typeof guardianData?.phoneNumber === 'string'
          ? guardianData.phoneNumber
          : null,
    };
  } catch (cause) {
    throw normalizeError(cause, 'pobieranie szczegółów członka');
  }
}

export async function saveMemberExtra(
  id: string,
  value: MemberExtra
): Promise<void> {
  const database = db;
  const currentUser = auth?.currentUser;
  const memberId = validateId(id);

  if (!database) {
    throw new Error('Brak połączenia z Firebase.');
  }

  if (!currentUser) {
    throw new Error('Brak aktywnej sesji.');
  }

  if (typeof value.address !== 'string' || typeof value.notes !== 'string') {
    throw new Error('Nieprawidłowy format dodatkowych informacji.');
  }

  const address = value.address.trim();
  const notes = value.notes.trim();

  if (address.length > 500) {
    throw new Error('Adres zamieszkania może zawierać maksymalnie 500 znaków.');
  }

  if (notes.length > 2000) {
    throw new Error('Uwagi mogą zawierać maksymalnie 2000 znaków.');
  }

  try {
    const token = await currentUser.getIdTokenResult(true);

    if (token.claims.email_verified !== true) {
      throw new Error(
        'Adres e-mail zalogowanego użytkownika nie został potwierdzony.'
      );
    }

    assertSession(currentUser.uid);

    const memberSnapshot = await getDocFromServer(
      doc(database, USERS_COLLECTION, memberId)
    );

    if (!memberSnapshot.exists()) {
      throw new Error('Wybrany członek nie istnieje w systemie.');
    }

    const member = memberSnapshot.data();

    if (
      memberId === 'Fb8d9qxINzZM5nyDlzIbeySR6jE3' ||
      member.protected !== false ||
      !Array.isArray(member.roleIds) ||
      !Array.isArray(member.individualPermissions) ||
      member.roleIds.includes('administrator') ||
      member.individualPermissions.includes('*')
    ) {
      throw new Error('Nie można edytować chronionego użytkownika.');
    }

    if (!['mdp', 'osp', 'osp_management'].includes(member.accountType)) {
      throw new Error('Użytkownik nie należy do obsługiwanej grupy członków.');
    }

    if (member.status === 'archived') {
      throw new Error('Nie można edytować zarchiwizowanego członka.');
    }

    if (!['active', 'inactive', 'pending', 'blocked'].includes(member.status)) {
      throw new Error('Nieprawidłowy status członka.');
    }

    const actorSnapshot = await getDocFromServer(
      doc(database, USERS_COLLECTION, currentUser.uid)
    );

    if (!actorSnapshot.exists()) {
      throw new Error('Nie znaleziono profilu autora operacji.');
    }

    const actor = actorSnapshot.data();

    if (
      actor.status !== 'active' ||
      actor.mustChangePassword !== false ||
      typeof actor.displayName !== 'string' ||
      !actor.displayName.trim() ||
      actor.displayName.length > 160
    ) {
      throw new Error('Konto autora operacji nie jest gotowe do pracy.');
    }

    assertSession(currentUser.uid);

    const memberReference = doc(database, MEMBERS_COLLECTION, memberId);

    await runTransaction(database, async (transaction) => {
      assertSession(currentUser.uid);

      const previousSnapshot = await transaction.get(memberReference);
      const previous = previousSnapshot.data();

      if (
        previousSnapshot.exists() &&
        previous?.address === address &&
        previous?.notes === notes
      ) {
        return;
      }

      assertSession(currentUser.uid);

      const auditReference = doc(collection(database, AUDIT_COLLECTION));

      transaction.set(auditReference, {
        module: 'members',
        action: 'update',
        actorId: currentUser.uid,
        actorName: actor.displayName,
        targetId: memberId,
        targetName: null,
        description: 'Zmieniono dodatkowe dane członka',
        createdAt: serverTimestamp(),
      });

      transaction.set(memberReference, {
        address,
        notes,
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.uid,
        auditLogId: auditReference.id,
      });
    });
  } catch (cause) {
    throw normalizeError(cause, 'zapis adresu zamieszkania i uwag');
  }
}

export const membersService = {
  subscribeMembers,
  getMemberDetails,
  saveMemberExtra,
};

export default membersService;

import { FirebaseError } from 'firebase/app';
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  getEventAudience,
  isEventAudience,
  isEventAudienceUser,
  isValidEventUserId,
  type EventRecord,
} from '../types/event';
import {
  isEventDeclarationStatus,
  isEventDeclarationGroup,
  calculateEventDeclarationStatistics,
  calculateEventDeclarationGroupStatistics,
  calculateEventDeclarationDetailedStatistics,
  sortEventDeclarationMembers,
  type EventDeclaration,
  type EventDeclarationInput,
  type EventDeclarationMember,
  type EventDeclarationGroup,
  type EventDeclarationStatistics,
  type EventDeclarationGroupStatistics,
  type EventDeclarationDetailedStatistics,
} from '../types/eventDeclaration';

const EVENTS_COLLECTION = 'events';
const USERS_COLLECTION = 'users';
const DECLARATIONS_COLLECTION = 'declarations';
const ADMIN_ID = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';

function requireDatabase() {
  if (!db) {
    throw new Error('Baza danych Firebase nie jest dostępna.');
  }

  return db;
}

function requireSession() {
  const currentUser = auth?.currentUser;

  if (!currentUser) {
    throw new Error('Musisz być zalogowany.');
  }

  if (!currentUser.emailVerified) {
    throw new Error('Adres e-mail nie został potwierdzony.');
  }

  return currentUser;
}

function assertSession(userId: string): void {
  if (auth?.currentUser?.uid !== userId) {
    throw new Error('Sesja użytkownika została zmieniona.');
  }
}

function validateId(id: string): string {
  if (!isValidEventUserId(id)) {
    throw new Error('Nieprawidłowy identyfikator.');
  }

  return id;
}

function normalizeError(error: unknown): Error {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'permission-denied':
        return new Error(
          'Nie masz uprawnień do wykonania tej operacji lub termin składania deklaracji został zakończony.'
        );

      case 'unauthenticated':
        return new Error('Sesja wygasła. Zaloguj się ponownie.');

      case 'unavailable':
        return new Error('Firebase jest chwilowo niedostępny.');

      case 'not-found':
        return new Error('Nie znaleziono wymaganych danych.');

      case 'resource-exhausted':
        return new Error('Przekroczono limit operacji Firebase.');

      case 'aborted':
        return new Error('Dane zostały zmienione. Spróbuj ponownie.');

      default:
        return new Error(`Wystąpił błąd Firebase: ${error.code}.`);
    }
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error('Wystąpił nieoczekiwany błąd deklaracji udziału.');
}

function getEventReference(eventId: string) {
  return doc(requireDatabase(), EVENTS_COLLECTION, validateId(eventId));
}

function getDeclarationCollection(eventId: string) {
  return collection(getEventReference(eventId), DECLARATIONS_COLLECTION);
}

function getDeclarationReference(eventId: string, userId: string) {
  return doc(getDeclarationCollection(eventId), validateId(userId));
}

function parseDeclaration(
  eventId: string,
  id: string,
  data: DocumentData
): EventDeclaration {
  validateId(eventId);
  validateId(id);

  if (
    data.userId !== id ||
    !isEventDeclarationStatus(data.status) ||
    !(data.createdAt instanceof Timestamp) ||
    !(data.updatedAt instanceof Timestamp) ||
    data.updatedAt.toMillis() < data.createdAt.toMillis()
  ) {
    throw new Error('Nieprawidłowa struktura deklaracji udziału.');
  }

  return {
    id,
    eventId,
    userId: data.userId,
    status: data.status,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export interface EventDeclarationUser {
  id: string;
  accountType: string;
  status: string;
  protected?: boolean;
  mustChangePassword?: boolean;
  roleIds?: readonly string[];
  individualPermissions?: readonly string[];
}

export interface EventDeclarationRecipient extends EventDeclarationUser {
  firstName: string;
  lastName: string;
  photoURL?: string | null;
}

export function isEligibleEventDeclarationMember(
  user: EventDeclarationUser
): boolean {
  return (
    isValidEventUserId(user.id) &&
    user.id !== ADMIN_ID &&
    user.status === 'active' &&
    isEventDeclarationGroup(user.accountType) &&
    user.protected === false &&
    user.mustChangePassword !== true &&
    !user.roleIds?.includes('administrator') &&
    !user.individualPermissions?.includes('*')
  );
}

function assertEligibleMember(
  userId: string,
  data: DocumentData
): EventDeclarationGroup {
  if (
    !isValidEventUserId(userId) ||
    userId === ADMIN_ID ||
    data.status !== 'active' ||
    !isEventDeclarationGroup(data.accountType) ||
    data.protected !== false ||
    data.mustChangePassword !== false ||
    !Array.isArray(data.roleIds) ||
    !Array.isArray(data.individualPermissions) ||
    data.roleIds.includes('administrator') ||
    data.individualPermissions.includes('*')
  ) {
    throw new Error(
      'Deklaracje udziału są dostępne wyłącznie dla aktywnych, uprawnionych odbiorców wydarzenia.'
    );
  }

  return data.accountType;
}

export function getEventDeclarationDeadline(event: {
  declarationsCloseAt?: Timestamp | null;
}): Date | null {
  if (!(event.declarationsCloseAt instanceof Timestamp)) {
    return null;
  }

  const deadline = event.declarationsCloseAt.toDate();

  if (Number.isNaN(deadline.getTime())) {
    return null;
  }

  return deadline;
}

export function isEventDeclarationDeadlineValid(event: EventRecord): boolean {
  return getEventDeclarationDeadline(event) !== null;
}

export function isEventDeclarationClosed(
  event: EventRecord,
  now = new Date()
): boolean {
  if (
    event.declarationsEnabled !== true ||
    event.publicationStatus !== 'published'
  ) {
    return true;
  }

  const deadline = getEventDeclarationDeadline(event);

  if (!deadline || Number.isNaN(now.getTime())) {
    return true;
  }

  return now.getTime() >= deadline.getTime();
}

function assertEventAvailable(
  event: DocumentData,
  userId: string,
  accountType: EventDeclarationGroup
): void {
  if (event.declarationsEnabled !== true) {
    throw new Error('Deklaracje udziału nie są włączone dla tego wydarzenia.');
  }

  if (event.publicationStatus === 'cancelled') {
    throw new Error(
      'Wydarzenie zostało odwołane. Nie można zmieniać deklaracji udziału.'
    );
  }

  if (event.publicationStatus !== 'published') {
    throw new Error(
      'Deklaracje są dostępne wyłącznie dla opublikowanych wydarzeń.'
    );
  }

  if (
    !isEventAudience(event.audience) ||
    !isEventAudienceUser(event.audience, {
      id: userId,
      accountType,
    })
  ) {
    throw new Error('Nie jesteś odbiorcą tego wydarzenia.');
  }

  const deadline = getEventDeclarationDeadline(event);

  if (!deadline) {
    throw new Error(
      'Nie ustawiono prawidłowego terminu składania deklaracji udziału.'
    );
  }

  if (Date.now() >= deadline.getTime()) {
    throw new Error('Termin składania deklaracji udziału został zakończony.');
  }
}

export function isEventDeclarationRecipient(
  event: EventRecord,
  user: EventDeclarationUser
): boolean {
  if (!isEligibleEventDeclarationMember(user)) {
    return false;
  }

  return isEventAudienceUser(getEventAudience(event), user);
}

export function canDeclareEventParticipation(
  event: EventRecord,
  user: EventDeclarationUser,
  now = new Date()
): boolean {
  return (
    event.declarationsEnabled === true &&
    event.publicationStatus === 'published' &&
    !isEventDeclarationClosed(event, now) &&
    isEventDeclarationRecipient(event, user)
  );
}

export function subscribeOwnEventDeclaration(
  eventId: string,
  onData: (declaration: EventDeclaration | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const currentUser = requireSession();

  const reference = getDeclarationReference(eventId, currentUser.uid);

  let active = true;

  const unsubscribe = onSnapshot(
    reference,
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (!active || auth?.currentUser?.uid !== currentUser.uid) {
        return;
      }

      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
        return;
      }

      try {
        if (!snapshot.exists()) {
          onData(null);
          return;
        }

        const declaration = parseDeclaration(
          eventId,
          snapshot.id,
          snapshot.data()
        );

        onData(declaration);
      } catch (error) {
        onData(null);
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active && auth?.currentUser?.uid === currentUser.uid) {
        onData(null);
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export function subscribeEventDeclarations(
  eventId: string,
  onData: (declarations: EventDeclaration[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const currentUser = requireSession();

  const reference = getDeclarationCollection(eventId);

  let active = true;

  const unsubscribe = onSnapshot(
    reference,
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (!active || auth?.currentUser?.uid !== currentUser.uid) {
        return;
      }

      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
        return;
      }

      try {
        const declarations = snapshot.docs
          .map((item) => parseDeclaration(eventId, item.id, item.data()))
          .sort((a, b) => b.updatedAt.toMillis() - a.updatedAt.toMillis());

        onData(declarations);
      } catch (error) {
        onData([]);
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active && auth?.currentUser?.uid === currentUser.uid) {
        onData([]);
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export async function saveEventDeclaration(
  input: EventDeclarationInput
): Promise<void> {
  const database = requireDatabase();
  const currentUser = requireSession();

  validateId(input.eventId);

  if (!isEventDeclarationStatus(input.status)) {
    throw new Error('Wybierz prawidłową deklarację udziału.');
  }

  const eventReference = getEventReference(input.eventId);

  const userReference = doc(database, USERS_COLLECTION, currentUser.uid);

  const declarationReference = getDeclarationReference(
    input.eventId,
    currentUser.uid
  );

  try {
    await runTransaction(database, async (transaction) => {
      assertSession(currentUser.uid);

      const userSnapshot = await transaction.get(userReference);

      const eventSnapshot = await transaction.get(eventReference);

      if (!userSnapshot.exists()) {
        throw new Error('Nie znaleziono danych użytkownika.');
      }

      if (!eventSnapshot.exists()) {
        throw new Error('Wybrane wydarzenie nie istnieje.');
      }

      const accountType = assertEligibleMember(
        currentUser.uid,
        userSnapshot.data()
      );

      assertEventAvailable(eventSnapshot.data(), currentUser.uid, accountType);

      const declarationSnapshot = await transaction.get(declarationReference);

      assertSession(currentUser.uid);

      if (declarationSnapshot.exists()) {
        const declaration = parseDeclaration(
          input.eventId,
          declarationSnapshot.id,
          declarationSnapshot.data()
        );

        if (declaration.status === input.status) {
          return;
        }

        transaction.update(declarationReference, {
          status: input.status,
          updatedAt: serverTimestamp(),
        });

        return;
      }

      transaction.set(declarationReference, {
        userId: currentUser.uid,
        status: input.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    assertSession(currentUser.uid);
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function withdrawEventDeclaration(eventId: string): Promise<void> {
  const database = requireDatabase();
  const currentUser = requireSession();

  validateId(eventId);

  const eventReference = getEventReference(eventId);

  const userReference = doc(database, USERS_COLLECTION, currentUser.uid);

  const declarationReference = getDeclarationReference(
    eventId,
    currentUser.uid
  );

  try {
    await runTransaction(database, async (transaction) => {
      assertSession(currentUser.uid);

      const userSnapshot = await transaction.get(userReference);

      const eventSnapshot = await transaction.get(eventReference);

      if (!userSnapshot.exists()) {
        throw new Error('Nie znaleziono danych użytkownika.');
      }

      if (!eventSnapshot.exists()) {
        throw new Error('Wybrane wydarzenie nie istnieje.');
      }

      const accountType = assertEligibleMember(
        currentUser.uid,
        userSnapshot.data()
      );

      assertEventAvailable(eventSnapshot.data(), currentUser.uid, accountType);

      const declarationSnapshot = await transaction.get(declarationReference);

      assertSession(currentUser.uid);

      if (!declarationSnapshot.exists()) {
        return;
      }

      transaction.delete(declarationReference);
    });

    assertSession(currentUser.uid);
  } catch (error) {
    throw normalizeError(error);
  }
}

export function getEventDeclarationRecipients(
  event: EventRecord,
  recipients: readonly EventDeclarationRecipient[]
): EventDeclarationRecipient[] {
  const audience = getEventAudience(event);

  const uniqueRecipients = new Map<string, EventDeclarationRecipient>();

  for (const recipient of recipients) {
    if (
      !isEligibleEventDeclarationMember(recipient) ||
      !isEventAudienceUser(audience, recipient)
    ) {
      continue;
    }

    uniqueRecipients.set(recipient.id, recipient);
  }

  return Array.from(uniqueRecipients.values()).sort((a, b) => {
    const lastNameDifference = a.lastName.localeCompare(b.lastName, 'pl', {
      sensitivity: 'base',
    });

    if (lastNameDifference !== 0) {
      return lastNameDifference;
    }

    const firstNameDifference = a.firstName.localeCompare(b.firstName, 'pl', {
      sensitivity: 'base',
    });

    if (firstNameDifference !== 0) {
      return firstNameDifference;
    }

    return a.id.localeCompare(b.id);
  });
}

export function buildEventDeclarationMembers(
  event: EventRecord,
  declarations: readonly EventDeclaration[],
  recipients?: readonly EventDeclarationRecipient[]
): EventDeclarationMember[] {
  const declarationMap = new Map<string, EventDeclaration>();

  for (const declaration of declarations) {
    if (
      declaration.eventId !== event.id ||
      !isValidEventUserId(declaration.userId) ||
      declaration.userId === ADMIN_ID ||
      !isEventDeclarationStatus(declaration.status)
    ) {
      continue;
    }

    const existing = declarationMap.get(declaration.userId);

    if (
      !existing ||
      declaration.updatedAt.toMillis() > existing.updatedAt.toMillis()
    ) {
      declarationMap.set(declaration.userId, declaration);
    }
  }

  const members = new Map<string, EventDeclarationMember>();

  if (recipients !== undefined) {
    const eligibleRecipients = getEventDeclarationRecipients(event, recipients);

    for (const recipient of eligibleRecipients) {
      if (!isEventDeclarationGroup(recipient.accountType)) {
        continue;
      }

      const declaration = declarationMap.get(recipient.id);

      members.set(recipient.id, {
        userId: recipient.id,
        firstName: recipient.firstName,
        lastName: recipient.lastName,
        accountType: recipient.accountType,
        photoURL: recipient.photoURL ?? null,
        status: declaration?.status ?? 'none',
        updatedAt: declaration?.updatedAt ?? null,
      });
    }
  } else {
    const audience = getEventAudience(event);

    for (const participant of event.participants) {
      if (
        !isValidEventUserId(participant.memberId) ||
        participant.memberId === ADMIN_ID ||
        !isEventDeclarationGroup(participant.accountType) ||
        !isEventAudienceUser(audience, {
          id: participant.memberId,
          accountType: participant.accountType,
        })
      ) {
        continue;
      }

      const declaration = declarationMap.get(participant.memberId);

      members.set(participant.memberId, {
        userId: participant.memberId,
        firstName: participant.firstName,
        lastName: participant.lastName,
        accountType: participant.accountType,
        photoURL: null,
        status: declaration?.status ?? 'none',
        updatedAt: declaration?.updatedAt ?? null,
      });
    }
  }

  return sortEventDeclarationMembers(Array.from(members.values()));
}

export function getEventDeclarationStatistics(
  event: EventRecord,
  declarations: readonly EventDeclaration[],
  recipients?: readonly EventDeclarationRecipient[]
): EventDeclarationStatistics {
  const members = buildEventDeclarationMembers(event, declarations, recipients);

  return calculateEventDeclarationStatistics(members);
}

export function getEventDeclarationGroupStatistics(
  event: EventRecord,
  declarations: readonly EventDeclaration[],
  recipients?: readonly EventDeclarationRecipient[]
): EventDeclarationGroupStatistics[] {
  const members = buildEventDeclarationMembers(event, declarations, recipients);

  return calculateEventDeclarationGroupStatistics(members);
}

export function getEventDeclarationDetailedStatistics(
  event: EventRecord,
  declarations: readonly EventDeclaration[],
  recipients?: readonly EventDeclarationRecipient[]
): EventDeclarationDetailedStatistics {
  const members = buildEventDeclarationMembers(event, declarations, recipients);

  return calculateEventDeclarationDetailedStatistics(members);
}

export const eventDeclarationsService = {
  isEligibleEventDeclarationMember,
  getEventDeclarationDeadline,
  isEventDeclarationDeadlineValid,
  isEventDeclarationClosed,
  isEventDeclarationRecipient,
  canDeclareEventParticipation,
  subscribeOwnEventDeclaration,
  subscribeEventDeclarations,
  saveEventDeclaration,
  withdrawEventDeclaration,
  getEventDeclarationRecipients,
  buildEventDeclarationMembers,
  getEventDeclarationStatistics,
  getEventDeclarationGroupStatistics,
  getEventDeclarationDetailedStatistics,
};

export default eventDeclarationsService;

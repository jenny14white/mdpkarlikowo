import { FirebaseError } from 'firebase/app';
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  query,
  where,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type DocumentData,
  type Query,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { AUDIT_COLLECTION } from '../types/audit';
import { subscribeMembers } from './membersService';
import type { Member } from '../types/member';
import {
  type EventRecord,
  type EventAuthor,
  type EventParticipant,
  type EventAudience,
  type EventAudienceUser,
  type CreateEventInput,
  type UpdateEventInput,
  EVENT_LIMITS,
  isEventType,
  isEventPublicationStatus,
  isEventAudience,
  isEventAudienceGroup,
  isEventAudienceUser,
  getEventAudience,
  getEventDeclarationsCloseAt,
  normalizeEventAudience,
  areEventAudiencesEqual,
  isEventVisibleInPersonalCalendar,
  isEventVisibleInUnitCalendar,
  validateEventForm,
  sortEvents,
} from '../types/event';

const COLLECTION = 'events';
const USERS_COLLECTION = 'users';
const ADMIN_ID = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';

function requireDatabase() {
  if (!db) {
    throw new Error('Baza danych Firebase nie jest dostępna.');
  }

  return db;
}

function requireSession() {
  if (!auth?.currentUser) {
    throw new Error('Musisz być zalogowany.');
  }

  if (!auth.currentUser.emailVerified) {
    throw new Error('Adres e-mail nie został potwierdzony.');
  }

  return auth.currentUser;
}

function validateId(id: string): string {
  if (
    typeof id !== 'string' ||
    !id.trim() ||
    id.trim() !== id ||
    id.length > 128 ||
    id.includes('/') ||
    id === '.' ||
    id === '..'
  ) {
    throw new Error('Nieprawidłowy identyfikator.');
  }

  return id;
}

function normalizeError(error: unknown): Error {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'permission-denied':
        return new Error('Nie masz uprawnień do wykonania tej operacji.');

      case 'unauthenticated':
        return new Error('Sesja wygasła. Zaloguj się ponownie.');

      case 'unavailable':
        return new Error('Firebase jest chwilowo niedostępny.');

      case 'not-found':
        return new Error('Nie znaleziono wydarzenia.');

      case 'resource-exhausted':
        return new Error('Przekroczono limit operacji Firebase.');

      case 'aborted':
        return new Error('Dane zostały zmienione. Spróbuj ponownie.');

      case 'failed-precondition':
        return new Error(
          `Zapytanie Firebase wymaga dodatkowej konfiguracji: ${error.message}`
        );

      default:
        return new Error(`Wystąpił błąd Firebase: ${error.code}.`);
    }
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error('Wystąpił nieoczekiwany błąd modułu Wydarzenia.');
}

function assertSession(userId: string): void {
  if (auth?.currentUser?.uid !== userId) {
    throw new Error('Sesja użytkownika została zmieniona.');
  }
}

type EventAuditAction = 'create' | 'update' | 'publish' | 'cancel';

const EVENT_AUDIT_DESCRIPTIONS: Record<EventAuditAction, string> = {
  create: 'Utworzono wydarzenie',
  update: 'Edytowano wydarzenie',
  publish: 'Opublikowano wydarzenie',
  cancel: 'Odwołano wydarzenie',
};

function writeEventAudit(
  transaction: Transaction,
  actorId: string,
  actorName: string,
  action: EventAuditAction,
  targetId: string,
  targetName: string
): string {
  requireSession();
  assertSession(actorId);

  const reference = doc(collection(requireDatabase(), AUDIT_COLLECTION));

  transaction.set(reference, {
    module: 'events',
    action,
    actorId,
    actorName,
    targetId: validateId(targetId),
    targetName,
    description: EVENT_AUDIT_DESCRIPTIONS[action],
    createdAt: serverTimestamp(),
  });

  return reference.id;
}

function eventValueEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;

  if (
    a instanceof Timestamp ||
    b instanceof Timestamp ||
    a instanceof Date ||
    b instanceof Date
  ) {
    const left =
      a instanceof Timestamp
        ? a
        : a instanceof Date
        ? Timestamp.fromDate(a)
        : null;

    const right =
      b instanceof Timestamp
        ? b
        : b instanceof Date
        ? Timestamp.fromDate(b)
        : null;

    return left !== null && right !== null && left.isEqual(right);
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, index) => eventValueEqual(value, b[index]))
    );
  }

  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }

  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);

  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(right, key) &&
        eventValueEqual(left[key], right[key])
    )
  );
}

function isAccountType(
  value: unknown
): value is EventParticipant['accountType'] {
  return isEventAudienceGroup(value);
}

function isAdministrator(userId: string, data: DocumentData): boolean {
  return (
    userId === ADMIN_ID &&
    data.protected === true &&
    data.status === 'active' &&
    Array.isArray(data.roleIds) &&
    data.roleIds.includes('administrator')
  );
}

function assertActiveUser(data: DocumentData): void {
  if (data.status !== 'active' || data.mustChangePassword !== false) {
    throw new Error('Twoje konto nie posiada aktywnego dostępu.');
  }
}

function getAuthorName(data: DocumentData): string {
  if (typeof data.displayName === 'string' && data.displayName.trim()) {
    return data.displayName;
  }

  const name = [data.firstName, data.lastName]
    .filter((value) => typeof value === 'string')
    .join(' ')
    .trim();

  if (!name) {
    throw new Error('Nie udało się ustalić nazwy autora.');
  }

  return name;
}

function assertEventOwner(
  event: EventRecord,
  userId: string,
  actor: DocumentData
): void {
  if (event.createdBy !== userId && !isAdministrator(userId, actor)) {
    throw new Error('Możesz zarządzać wyłącznie własnymi wydarzeniami.');
  }
}

function validateInput(input: CreateEventInput): void {
  if (typeof input.declarationsEnabled !== 'boolean') {
    throw new Error('Nieprawidłowe ustawienie deklaracji udziału.');
  }

  const error = validateEventForm(input);

  if (error) {
    throw new Error(error);
  }

  if (
    input.publicationStatus !== 'draft' &&
    input.publicationStatus !== 'published'
  ) {
    throw new Error('Nieprawidłowy status publikacji wydarzenia.');
  }

  if (input.audience.userIds.includes(ADMIN_ID)) {
    throw new Error(
      'Administrator nie może zostać wybrany jako indywidualny uczestnik.'
    );
  }
}

function isEligibleParticipant(id: string, data: DocumentData): boolean {
  return (
    id !== ADMIN_ID &&
    data.protected === false &&
    data.status === 'active' &&
    Array.isArray(data.roleIds) &&
    Array.isArray(data.individualPermissions) &&
    !data.roleIds.includes('administrator') &&
    !data.individualPermissions.includes('*') &&
    isAccountType(data.accountType)
  );
}

function parseParticipant(data: DocumentData): EventParticipant {
  if (
    !data ||
    typeof data !== 'object' ||
    typeof data.firstName !== 'string' ||
    typeof data.lastName !== 'string' ||
    !data.firstName.trim() ||
    !data.lastName.trim() ||
    data.firstName.length > 80 ||
    data.lastName.length > 80 ||
    !isAccountType(data.accountType)
  ) {
    throw new Error('Wydarzenie zawiera nieprawidłowe dane uczestnika.');
  }

  return {
    memberId: validateId(data.memberId),
    firstName: data.firstName,
    lastName: data.lastName,
    accountType: data.accountType,
  };
}

function createParticipant(id: string, data: DocumentData): EventParticipant {
  if (!isEligibleParticipant(id, data)) {
    throw new Error(
      'Jeden z wybranych uczestników nie jest aktywnym członkiem.'
    );
  }

  return parseParticipant({
    memberId: id,
    firstName: data.firstName,
    lastName: data.lastName,
    accountType: data.accountType,
  });
}

function parseNullableTimestamp(value: unknown): Timestamp | null {
  if (value === null) {
    return null;
  }

  if (!(value instanceof Timestamp)) {
    throw new Error('Nieprawidłowy znacznik czasu wydarzenia.');
  }

  return value;
}

function parseNullableString(value: unknown): string | null {
  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new Error('Nieprawidłowa struktura danych wydarzenia.');
  }

  return value;
}

function parseAudience(
  data: DocumentData,
  participantIds: string[]
): EventAudience {
  if (data.audience === undefined) {
    return {
      wholeUnit: false,
      accountTypes: [],
      userIds: [...participantIds],
    };
  }

  if (!isEventAudience(data.audience)) {
    throw new Error('Wydarzenie zawiera nieprawidłowe dane odbiorców.');
  }

  return normalizeEventAudience(data.audience);
}

function parseEvent(id: string, data: DocumentData): EventRecord {
  if (
    typeof data.name !== 'string' ||
    typeof data.location !== 'string' ||
    typeof data.description !== 'string' ||
    typeof data.startDate !== 'string' ||
    typeof data.endDate !== 'string' ||
    typeof data.allDay !== 'boolean' ||
    (data.declarationsEnabled !== undefined &&
      typeof data.declarationsEnabled !== 'boolean') ||
    (data.declarationsCloseAt !== undefined &&
      data.declarationsCloseAt !== null &&
      !(data.declarationsCloseAt instanceof Timestamp)) ||
    !isEventType(data.type) ||
    !isEventPublicationStatus(data.publicationStatus) ||
    !Array.isArray(data.participantIds) ||
    !Array.isArray(data.participants) ||
    !(data.createdAt instanceof Timestamp) ||
    typeof data.createdByName !== 'string'
  ) {
    throw new Error('Nieprawidłowa struktura wydarzenia.');
  }

  const participantIds: string[] = data.participantIds.map(
    (participantId: unknown) => {
      if (typeof participantId !== 'string') {
        throw new Error('Nieprawidłowy identyfikator uczestnika.');
      }

      return validateId(participantId);
    }
  );

  const participants: EventParticipant[] =
    data.participants.map(parseParticipant);

  const snapshotIds = new Set(
    participants.map((participant) => participant.memberId)
  );

  if (
    participantIds.length !== participants.length ||
    snapshotIds.size !== participants.length ||
    new Set(participantIds).size !== participantIds.length ||
    participantIds.some((participantId) => !snapshotIds.has(participantId))
  ) {
    throw new Error('Lista uczestników wydarzenia jest niespójna.');
  }

  const audience = parseAudience(data, participantIds);

  const startTime = parseNullableString(data.startTime);
  const endTime = parseNullableString(data.endTime);

  if (
    (data.allDay && (startTime !== null || endTime !== null)) ||
    (!data.allDay && (startTime === null || endTime === null))
  ) {
    throw new Error('Nieprawidłowe godziny wydarzenia.');
  }

  const validationError = validateEventForm({
    name: data.name,
    type: data.type,
    startDate: data.startDate,
    endDate: data.endDate,
    startTime: startTime ?? '',
    endTime: endTime ?? '',
    allDay: data.allDay,
    location: data.location,
    description: data.description,
    declarationsEnabled: data.declarationsEnabled === true,
    audience,
    participantIds,
  });

  if (validationError) {
    throw new Error(validationError);
  }

  return {
    id: validateId(id),
    name: data.name,
    type: data.type,
    startDate: data.startDate,
    endDate: data.endDate,
    startTime,
    endTime,
    allDay: data.allDay,
    location: data.location,
    description: data.description,
    declarationsEnabled: data.declarationsEnabled === true,
    declarationsCloseAt: data.declarationsCloseAt ?? null,
    audience,
    participantIds,
    participants,
    publicationStatus: data.publicationStatus,
    createdBy: validateId(data.createdBy),
    createdByName: data.createdByName,
    createdAt: data.createdAt,
    updatedBy: parseNullableString(data.updatedBy),
    updatedByName: parseNullableString(data.updatedByName),
    updatedAt: parseNullableTimestamp(data.updatedAt),
    cancelledBy: parseNullableString(data.cancelledBy),
    cancelledByName: parseNullableString(data.cancelledByName),
    cancelledAt: parseNullableTimestamp(data.cancelledAt),
    cancellationReason: parseNullableString(data.cancellationReason),
  };
}

function buildEventData(
  input: CreateEventInput,
  participants: EventParticipant[]
) {
  return {
    name: input.name.trim(),
    type: input.type,
    startDate: input.startDate,
    endDate: input.endDate,
    startTime: input.allDay ? null : input.startTime,
    endTime: input.allDay ? null : input.endTime,
    allDay: input.allDay,
    location: input.location.trim(),
    description: input.description.trim(),
    declarationsEnabled: input.declarationsEnabled === true,
    declarationsCloseAt: input.declarationsEnabled
      ? getEventDeclarationsCloseAt(input)
      : null,
    audience: normalizeEventAudience(input.audience),
    participantIds: participants.map((participant) => participant.memberId),
    participants,
    publicationStatus: input.publicationStatus,
  };
}

function sortParticipants(
  participants: EventParticipant[]
): EventParticipant[] {
  return [...participants].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, 'pl') ||
      a.firstName.localeCompare(b.firstName, 'pl') ||
      a.memberId.localeCompare(b.memberId)
  );
}

function mergeEvents(eventLists: EventRecord[][]): EventRecord[] {
  const events = new Map<string, EventRecord>();

  for (const list of eventLists) {
    for (const event of list) {
      events.set(event.id, event);
    }
  }

  return sortEvents(Array.from(events.values()));
}

async function getCalendarUser(): Promise<EventAudienceUser> {
  const database = requireDatabase();
  const currentUser = requireSession();

  const snapshot = await getDocFromServer(
    doc(database, USERS_COLLECTION, currentUser.uid)
  );

  assertSession(currentUser.uid);

  if (!snapshot.exists()) {
    throw new Error('Nie znaleziono danych zalogowanego użytkownika.');
  }

  const data = snapshot.data();

  assertActiveUser(data);

  return {
    id: currentUser.uid,
    accountType: isAccountType(data.accountType) ? data.accountType : '',
  };
}

async function getAudienceParticipantIds(
  audience: EventAudience,
  existingParticipants: EventParticipant[] = []
): Promise<string[]> {
  const database = requireDatabase();
  const currentUser = requireSession();

  const ids = new Set<string>();

  const normalized = normalizeEventAudience(audience);

  const existingIds = new Set(
    existingParticipants.map((participant) => participant.memberId)
  );

  if (normalized.wholeUnit || normalized.accountTypes.length > 0) {
    const membersQuery = query(
      collection(database, USERS_COLLECTION),
      where('status', '==', 'active')
    );

    const snapshot = await getDocsFromServer(membersQuery);

    assertSession(currentUser.uid);

    for (const item of snapshot.docs) {
      const data = item.data();

      if (
        isEligibleParticipant(item.id, data) &&
        isEventAudienceUser(normalized, {
          id: item.id,
          accountType: data.accountType,
        })
      ) {
        ids.add(item.id);
      }
    }
  }

  for (const userId of normalized.userIds) {
    validateId(userId);

    if (userId === ADMIN_ID) {
      throw new Error(
        'Administrator nie może zostać przypisany jako uczestnik.'
      );
    }

    if (ids.has(userId)) {
      continue;
    }

    if (existingIds.has(userId)) {
      ids.add(userId);
      continue;
    }

    const snapshot = await getDocFromServer(
      doc(database, USERS_COLLECTION, userId)
    );

    assertSession(currentUser.uid);

    if (!snapshot.exists() || !isEligibleParticipant(userId, snapshot.data())) {
      throw new Error(
        'Jeden ze spersonalizowanych odbiorców nie jest aktywnym członkiem.'
      );
    }

    ids.add(userId);
  }

  if (ids.size > EVENT_LIMITS.participants) {
    throw new Error(
      `Wydarzenie może posiadać maksymalnie ${EVENT_LIMITS.participants} przypisanych uczestników.`
    );
  }

  return Array.from(ids);
}

function buildPersonalCalendarQueries(
  user: EventAudienceUser
): Query<DocumentData>[] {
  const database = requireDatabase();

  const eventsCollection = collection(database, COLLECTION);

  const queries: Query<DocumentData>[] = [
    query(
      eventsCollection,
      where('publicationStatus', '==', 'published'),
      where('createdBy', '==', user.id)
    ),
    query(
      eventsCollection,
      where('publicationStatus', '==', 'published'),
      where('audience.wholeUnit', '==', true)
    ),
    query(
      eventsCollection,
      where('publicationStatus', '==', 'published'),
      where('audience.userIds', 'array-contains', user.id)
    ),
  ];

  if (isAccountType(user.accountType)) {
    queries.push(
      query(
        eventsCollection,
        where('publicationStatus', '==', 'published'),
        where('audience.accountTypes', 'array-contains', user.accountType)
      )
    );
  }

  return queries;
}

function buildUnitCalendarQuery(): Query<DocumentData> {
  const database = requireDatabase();

  return query(
    collection(database, COLLECTION),
    where('publicationStatus', '==', 'published'),
    where('audience.wholeUnit', '==', true)
  );
}

function subscribeEventQueries(
  queries: Query<DocumentData>[],
  userId: string,
  onData: (events: EventRecord[]) => void,
  onError: (error: Error) => void,
  filter: (event: EventRecord) => boolean = () => true
): Unsubscribe {
  let active = true;

  const results = new Map<number, EventRecord[]>();

  const subscriptions: Unsubscribe[] = [];

  const stop = () => {
    active = false;

    for (const unsubscribe of subscriptions) {
      unsubscribe();
    }

    subscriptions.length = 0;
    results.clear();
  };

  const fail = (error: unknown) => {
    if (!active) {
      return;
    }

    const sameSession = auth?.currentUser?.uid === userId;

    stop();

    if (sameSession) {
      onError(normalizeError(error));
    }
  };

  try {
    queries.forEach((eventsQuery, index) => {
      const unsubscribe = onSnapshot(
        eventsQuery,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (!active || auth?.currentUser?.uid !== userId) {
            return;
          }

          if (
            snapshot.metadata.fromCache ||
            snapshot.metadata.hasPendingWrites
          ) {
            return;
          }

          try {
            const events = snapshot.docs
              .map((item) => parseEvent(item.id, item.data()))
              .filter(filter);

            results.set(index, events);

            if (results.size !== queries.length) {
              return;
            }

            onData(mergeEvents(Array.from(results.values())));
          } catch (error) {
            fail(error);
          }
        },
        fail
      );

      subscriptions.push(unsubscribe);
    });
  } catch (error) {
    fail(error);
  }

  return stop;
}

export async function getEventAuthor(): Promise<EventAuthor> {
  const database = requireDatabase();
  const currentUser = requireSession();

  try {
    const snapshot = await getDocFromServer(
      doc(database, USERS_COLLECTION, currentUser.uid)
    );

    assertSession(currentUser.uid);

    if (!snapshot.exists()) {
      throw new Error('Nie znaleziono danych zalogowanego użytkownika.');
    }

    const data = snapshot.data();

    assertActiveUser(data);

    return {
      id: currentUser.uid,
      firstName: data.firstName ?? '',
      lastName: data.lastName ?? '',
      displayName: getAuthorName(data),
    };
  } catch (error) {
    throw normalizeError(error);
  }
}

export function subscribeEventMembers(
  onData: (members: Member[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const currentUser = requireSession();

  return subscribeMembers(
    (members) => {
      if (auth?.currentUser?.uid !== currentUser.uid) {
        return;
      }

      const activeMembers = members
        .filter(
          (member) =>
            member.status === 'active' &&
            member.id !== ADMIN_ID &&
            member.protected === false &&
            isAccountType(member.accountType) &&
            Array.isArray(member.roleIds) &&
            Array.isArray(member.individualPermissions) &&
            !member.roleIds.includes('administrator') &&
            !member.individualPermissions.includes('*')
        )
        .sort(
          (a, b) =>
            a.lastName.localeCompare(b.lastName, 'pl') ||
            a.firstName.localeCompare(b.firstName, 'pl')
        );

      onData(activeMembers);
    },
    (error) => {
      if (auth?.currentUser?.uid === currentUser.uid) {
        onError(normalizeError(error));
      }
    }
  );
}

export function subscribeEvents(
  onData: (events: EventRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const currentUser = requireSession();

  return subscribeEventQueries(
    [query(collection(database, COLLECTION))],
    currentUser.uid,
    onData,
    onError
  );
}

export function subscribeOwnEvents(
  onData: (events: EventRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const currentUser = requireSession();

  const eventsQuery = query(
    collection(database, COLLECTION),
    where('createdBy', '==', currentUser.uid)
  );

  return subscribeEventQueries([eventsQuery], currentUser.uid, onData, onError);
}

export function subscribePersonalCalendarEvents(
  onData: (events: EventRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const currentUser = requireSession();

  let active = true;
  let calendarUnsubscribe: Unsubscribe | null = null;
  let currentAccountType: string | null = null;

  const userUnsubscribe = onSnapshot(
    doc(database, USERS_COLLECTION, currentUser.uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (!active || auth?.currentUser?.uid !== currentUser.uid) {
        return;
      }

      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
        return;
      }

      try {
        if (!snapshot.exists()) {
          throw new Error('Nie znaleziono danych użytkownika.');
        }

        const data = snapshot.data();

        assertActiveUser(data);

        const accountType = isAccountType(data.accountType)
          ? data.accountType
          : '';

        if (calendarUnsubscribe && currentAccountType === accountType) {
          return;
        }

        calendarUnsubscribe?.();

        currentAccountType = accountType;

        const user: EventAudienceUser = {
          id: currentUser.uid,
          accountType,
        };

        onData([]);

        calendarUnsubscribe = subscribeEventQueries(
          buildPersonalCalendarQueries(user),
          currentUser.uid,
          onData,
          (error) => {
            calendarUnsubscribe = null;

            if (active) {
              onData([]);
              onError(error);
            }
          },
          (event) => isEventVisibleInPersonalCalendar(event, user)
        );
      } catch (error) {
        calendarUnsubscribe?.();
        calendarUnsubscribe = null;
        currentAccountType = null;

        onData([]);
        onError(normalizeError(error));
      }
    },
    (error) => {
      calendarUnsubscribe?.();
      calendarUnsubscribe = null;

      if (active && auth?.currentUser?.uid === currentUser.uid) {
        onData([]);
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    userUnsubscribe();
    calendarUnsubscribe?.();
    calendarUnsubscribe = null;
  };
}

export function subscribeUnitCalendarEvents(
  onData: (events: EventRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const currentUser = requireSession();

  return subscribeEventQueries(
    [buildUnitCalendarQuery()],
    currentUser.uid,
    onData,
    onError,
    isEventVisibleInUnitCalendar
  );
}

export async function getEvents(): Promise<EventRecord[]> {
  const database = requireDatabase();
  const currentUser = requireSession();

  try {
    const snapshot = await getDocsFromServer(collection(database, COLLECTION));

    assertSession(currentUser.uid);

    return sortEvents(
      snapshot.docs.map((item) => parseEvent(item.id, item.data()))
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getEventById(eventId: string): Promise<EventRecord> {
  const database = requireDatabase();
  const currentUser = requireSession();

  validateId(eventId);

  try {
    const snapshot = await getDocFromServer(doc(database, COLLECTION, eventId));

    assertSession(currentUser.uid);

    if (!snapshot.exists()) {
      throw new Error('Wybrane wydarzenie nie istnieje.');
    }

    return parseEvent(snapshot.id, snapshot.data());
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getPersonalCalendarEvents(): Promise<EventRecord[]> {
  const currentUser = requireSession();

  try {
    const user = await getCalendarUser();

    assertSession(currentUser.uid);

    const queries = buildPersonalCalendarQueries(user);

    const snapshots = await Promise.all(
      queries.map((eventsQuery) => getDocsFromServer(eventsQuery))
    );

    assertSession(currentUser.uid);

    const results = snapshots.map((snapshot) =>
      snapshot.docs
        .map((item) => parseEvent(item.id, item.data()))
        .filter((event) => isEventVisibleInPersonalCalendar(event, user))
    );

    return mergeEvents(results);
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getUnitCalendarEvents(): Promise<EventRecord[]> {
  const currentUser = requireSession();

  try {
    const snapshot = await getDocsFromServer(buildUnitCalendarQuery());

    assertSession(currentUser.uid);

    return sortEvents(
      snapshot.docs
        .map((item) => parseEvent(item.id, item.data()))
        .filter(isEventVisibleInUnitCalendar)
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function createEvent(input: CreateEventInput): Promise<string> {
  const database = requireDatabase();
  const currentUser = requireSession();

  validateInput(input);

  const audience = normalizeEventAudience(input.audience);

  const eventRef = doc(collection(database, COLLECTION));

  try {
    const participantIds = await getAudienceParticipantIds(audience);

    assertSession(currentUser.uid);

    await runTransaction(database, async (transaction) => {
      assertSession(currentUser.uid);

      const actorSnapshot = await transaction.get(
        doc(database, USERS_COLLECTION, currentUser.uid)
      );

      if (!actorSnapshot.exists()) {
        throw new Error('Nie znaleziono danych autora wydarzenia.');
      }

      const actor = actorSnapshot.data();

      assertActiveUser(actor);

      const participants: EventParticipant[] = [];

      for (const participantId of participantIds) {
        const participantSnapshot = await transaction.get(
          doc(database, USERS_COLLECTION, validateId(participantId))
        );

        if (!participantSnapshot.exists()) {
          throw new Error('Jeden z uczestników nie istnieje.');
        }

        const participant = createParticipant(
          participantId,
          participantSnapshot.data()
        );

        if (
          !isEventAudienceUser(audience, {
            id: participant.memberId,
            accountType: participant.accountType,
          })
        ) {
          throw new Error(
            'Zmieniła się grupa jednego z odbiorców. Spróbuj ponownie.'
          );
        }

        participants.push(participant);
      }

      assertSession(currentUser.uid);

      const eventData = buildEventData(
        {
          ...input,
          audience,
        },
        sortParticipants(participants)
      );

      const authorName = getAuthorName(actor);
      const auditLogId = writeEventAudit(
        transaction,
        currentUser.uid,
        authorName,
        'create',
        eventRef.id,
        eventData.name
      );

      transaction.set(eventRef, {
        ...eventData,
        createdBy: currentUser.uid,
        createdByName: authorName,
        createdAt: serverTimestamp(),
        updatedBy: null,
        updatedByName: null,
        updatedAt: null,
        cancelledBy: null,
        cancelledByName: null,
        cancelledAt: null,
        cancellationReason: null,
        auditLogId,
      });
    });

    assertSession(currentUser.uid);

    return eventRef.id;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function updateEvent(input: UpdateEventInput): Promise<void> {
  const database = requireDatabase();
  const currentUser = requireSession();

  validateId(input.id);
  validateInput(input);

  const audience = normalizeEventAudience(input.audience);

  const eventRef = doc(database, COLLECTION, input.id);

  try {
    const initialSnapshot = await getDocFromServer(eventRef);

    assertSession(currentUser.uid);

    if (!initialSnapshot.exists()) {
      throw new Error('Wybrane wydarzenie nie istnieje.');
    }

    const initialEvent = parseEvent(initialSnapshot.id, initialSnapshot.data());

    const audienceChanged = !areEventAudiencesEqual(
      getEventAudience(initialEvent),
      audience
    );

    const participantIds = audienceChanged
      ? await getAudienceParticipantIds(audience, initialEvent.participants)
      : [...initialEvent.participantIds];

    assertSession(currentUser.uid);

    await runTransaction(database, async (transaction) => {
      assertSession(currentUser.uid);

      const actorSnapshot = await transaction.get(
        doc(database, USERS_COLLECTION, currentUser.uid)
      );

      const eventSnapshot = await transaction.get(eventRef);

      if (!actorSnapshot.exists()) {
        throw new Error('Nie znaleziono danych użytkownika.');
      }

      if (!eventSnapshot.exists()) {
        throw new Error('Wybrane wydarzenie nie istnieje.');
      }

      const actor = actorSnapshot.data();

      assertActiveUser(actor);

      const previousData = eventSnapshot.data();
      const event = parseEvent(eventSnapshot.id, previousData);

      assertEventOwner(event, currentUser.uid, actor);

      const sameUpdateTimestamp =
        event.updatedAt === null
          ? initialEvent.updatedAt === null
          : initialEvent.updatedAt !== null &&
            event.updatedAt.isEqual(initialEvent.updatedAt);

      if (
        !sameUpdateTimestamp ||
        event.publicationStatus !== initialEvent.publicationStatus
      ) {
        throw new Error(
          'Wydarzenie zostało zmienione podczas edycji. Otwórz je ponownie.'
        );
      }

      if (event.publicationStatus === 'cancelled') {
        throw new Error('Nie można edytować odwołanego wydarzenia.');
      }

      if (
        event.publicationStatus === 'published' &&
        input.publicationStatus === 'draft'
      ) {
        throw new Error(
          'Nie można cofnąć opublikowanego wydarzenia do wersji roboczej.'
        );
      }

      const existingParticipants = new Map(
        event.participants.map((participant) => [
          participant.memberId,
          participant,
        ])
      );

      const participants: EventParticipant[] = [];

      if (!audienceChanged) {
        participants.push(...event.participants);
      } else {
        for (const participantId of participantIds) {
          const existing = existingParticipants.get(participantId);

          const participantSnapshot = await transaction.get(
            doc(database, USERS_COLLECTION, validateId(participantId))
          );

          if (
            participantSnapshot.exists() &&
            isEligibleParticipant(participantId, participantSnapshot.data())
          ) {
            const participant = createParticipant(
              participantId,
              participantSnapshot.data()
            );

            if (
              !isEventAudienceUser(audience, {
                id: participant.memberId,
                accountType: participant.accountType,
              })
            ) {
              throw new Error(
                'Zmieniła się grupa jednego z odbiorców. Spróbuj ponownie.'
              );
            }

            participants.push(participant);

            continue;
          }

          if (existing && audience.userIds.includes(participantId)) {
            participants.push(existing);

            continue;
          }

          throw new Error('Jeden z odbiorców nie jest już aktywnym członkiem.');
        }
      }

      assertSession(currentUser.uid);

      const eventData = buildEventData(
        {
          ...input,
          audience,
        },
        audienceChanged ? sortParticipants(participants) : participants
      );

      const updateData: DocumentData = { ...eventData };

      if (!audienceChanged) {
        delete updateData.audience;
        delete updateData.participantIds;
        delete updateData.participants;
      }

      const changed = Object.entries(updateData).some(
        ([key, value]) => !eventValueEqual(value, previousData[key])
      );

      if (!changed) return;

      const authorName = getAuthorName(actor);
      const action: EventAuditAction =
        event.publicationStatus === 'draft' &&
        input.publicationStatus === 'published'
          ? 'publish'
          : 'update';

      const auditLogId = writeEventAudit(
        transaction,
        currentUser.uid,
        authorName,
        action,
        eventRef.id,
        eventData.name
      );

      transaction.update(eventRef, {
        ...updateData,
        updatedBy: currentUser.uid,
        updatedByName: authorName,
        updatedAt: serverTimestamp(),
        auditLogId,
      });
    });

    assertSession(currentUser.uid);
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function publishEvent(eventId: string): Promise<void> {
  const database = requireDatabase();
  const currentUser = requireSession();

  validateId(eventId);

  const eventRef = doc(database, COLLECTION, eventId);

  try {
    await runTransaction(database, async (transaction) => {
      assertSession(currentUser.uid);

      const actorSnapshot = await transaction.get(
        doc(database, USERS_COLLECTION, currentUser.uid)
      );

      const eventSnapshot = await transaction.get(eventRef);

      if (!actorSnapshot.exists() || !eventSnapshot.exists()) {
        throw new Error('Nie znaleziono wymaganych danych.');
      }

      const actor = actorSnapshot.data();

      assertActiveUser(actor);

      const event = parseEvent(eventSnapshot.id, eventSnapshot.data());

      assertEventOwner(event, currentUser.uid, actor);

      if (event.publicationStatus !== 'draft') {
        throw new Error(
          'Można opublikować wyłącznie wersję roboczą wydarzenia.'
        );
      }

      assertSession(currentUser.uid);

      const authorName = getAuthorName(actor);
      const auditLogId = writeEventAudit(
        transaction,
        currentUser.uid,
        authorName,
        'publish',
        eventRef.id,
        event.name
      );

      transaction.update(eventRef, {
        publicationStatus: 'published',
        declarationsCloseAt: event.declarationsEnabled
          ? getEventDeclarationsCloseAt(event)
          : null,
        updatedBy: currentUser.uid,
        updatedByName: authorName,
        updatedAt: serverTimestamp(),
        auditLogId,
      });
    });

    assertSession(currentUser.uid);
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function cancelEvent(
  eventId: string,
  reason: string
): Promise<void> {
  const database = requireDatabase();
  const currentUser = requireSession();

  validateId(eventId);

  if (typeof reason !== 'string') {
    throw new Error('Wprowadź poprawny powód odwołania.');
  }

  const cancellationReason = reason.trim();

  if (
    cancellationReason.length < 2 ||
    cancellationReason.length > EVENT_LIMITS.cancellationReason
  ) {
    throw new Error('Wprowadź powód odwołania wydarzenia.');
  }

  const eventRef = doc(database, COLLECTION, eventId);

  try {
    await runTransaction(database, async (transaction) => {
      assertSession(currentUser.uid);

      const actorSnapshot = await transaction.get(
        doc(database, USERS_COLLECTION, currentUser.uid)
      );

      const eventSnapshot = await transaction.get(eventRef);

      if (!actorSnapshot.exists() || !eventSnapshot.exists()) {
        throw new Error('Nie znaleziono wymaganych danych.');
      }

      const actor = actorSnapshot.data();

      assertActiveUser(actor);

      const event = parseEvent(eventSnapshot.id, eventSnapshot.data());

      assertEventOwner(event, currentUser.uid, actor);

      if (event.publicationStatus === 'cancelled') {
        throw new Error('To wydarzenie zostało już odwołane.');
      }

      const authorName = getAuthorName(actor);

      assertSession(currentUser.uid);

      const auditLogId = writeEventAudit(
        transaction,
        currentUser.uid,
        authorName,
        'cancel',
        eventRef.id,
        event.name
      );

      transaction.update(eventRef, {
        publicationStatus: 'cancelled',
        cancelledBy: currentUser.uid,
        cancelledByName: authorName,
        cancelledAt: serverTimestamp(),
        cancellationReason,
        updatedBy: currentUser.uid,
        updatedByName: authorName,
        updatedAt: serverTimestamp(),
        auditLogId,
      });
    });

    assertSession(currentUser.uid);
  } catch (error) {
    throw normalizeError(error);
  }
}

export const eventsService = {
  getEventAuthor,
  subscribeEventMembers,
  subscribeEvents,
  subscribeOwnEvents,
  subscribePersonalCalendarEvents,
  subscribeUnitCalendarEvents,
  getEvents,
  getEventById,
  getPersonalCalendarEvents,
  getUnitCalendarEvents,
  createEvent,
  updateEvent,
  publishEvent,
  cancelEvent,
};

export default eventsService;

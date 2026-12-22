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
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { AUDIT_COLLECTION } from '../types/audit';
import { subscribeMembers } from './membersService';
import type { Member } from '../types/member';
import {
  ATTENDANCE_LIMITS,
  calculateAttendanceStatistics,
  isAttendanceStatus,
  isAttendanceMemberType,
  isValidAttendanceDate,
  isValidAttendanceId,
  sortAttendanceLists,
  sortAttendanceMembers,
  attendanceToForm,
  createAttendanceFormFromEvent,
  buildAttendanceEventListCounts,
  type AttendanceAuthor,
  type AttendanceDraftEntry,
  type AttendanceEntry,
  type AttendanceEvent,
  type AttendanceFormValues,
  type AttendanceList,
  type CreateAttendanceInput,
  type UpdateAttendanceInput,
} from '../types/attendance';
import { isEventType, isValidEventDate } from '../types/event';

const COLLECTION = 'attendanceLists';
const USERS = 'users';
const EVENTS = 'events';
const ROLES = 'roles';

const ADMIN_ID = 'Fb8d9qxINzZM5nyDlzIbeySR6jE3';

function requireDatabase() {
  if (!db) {
    throw new Error('Firebase nie został skonfigurowany.');
  }

  return db;
}

function requireSession() {
  const user = auth?.currentUser;

  if (!user) {
    throw new Error('Zaloguj się ponownie.');
  }

  if (!user.emailVerified) {
    throw new Error('Adres e-mail nie został zweryfikowany.');
  }

  return user;
}

function assertSession(userId: string): void {
  if (
    !auth?.currentUser ||
    auth.currentUser.uid !== userId ||
    !auth.currentUser.emailVerified
  ) {
    throw new Error('Sesja użytkownika uległa zmianie.');
  }
}

type AttendanceAuditAction = 'create' | 'update';

function writeAttendanceAudit(
  transaction: Transaction,
  actorId: string,
  actorName: string,
  action: AttendanceAuditAction,
  targetId: string,
  targetName: string
): string {
  assertSession(actorId);

  const reference = doc(collection(requireDatabase(), AUDIT_COLLECTION));

  transaction.set(reference, {
    module: 'attendance',
    action,
    actorId,
    actorName,
    targetId: validateId(targetId),
    targetName,
    description:
      action === 'create'
        ? 'Utworzono listę obecności'
        : 'Edytowano listę obecności',
    createdAt: serverTimestamp(),
  });

  return reference.id;
}

function attendanceValueEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;

  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, index) => attendanceValueEqual(value, b[index]))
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
        attendanceValueEqual(left[key], right[key])
    )
  );
}

function validateId(value: string): string {
  if (!isValidAttendanceId(value)) {
    throw new Error('Nieprawidłowy identyfikator.');
  }

  return value;
}

function normalizeError(error: unknown): Error {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'permission-denied':
        return new Error(
          'Brak uprawnień do wykonania operacji na listach obecności lub powiązanych wydarzeniach.'
        );

      case 'unauthenticated':
        return new Error('Zaloguj się ponownie.');

      case 'unavailable':
        return new Error('Brak połączenia z Firebase.');

      case 'not-found':
        return new Error('Nie znaleziono dokumentu.');

      case 'resource-exhausted':
        return new Error('Przekroczono limit operacji Firebase.');

      case 'aborted':
        return new Error(
          'Dane zostały zmienione podczas zapisywania. Spróbuj ponownie.'
        );

      case 'deadline-exceeded':
        return new Error(
          'Przekroczono czas oczekiwania na odpowiedź Firebase.'
        );

      case 'failed-precondition':
        return new Error(
          'Nie można wykonać operacji w aktualnym stanie danych.'
        );

      default:
        return new Error(`Błąd Firebase: ${error.code}`);
    }
  }

  return error instanceof Error
    ? error
    : new Error('Wystąpił błąd obsługi obecności.');
}

function isActiveActor(data: DocumentData): boolean {
  return (
    data.status === 'active' &&
    data.mustChangePassword === false &&
    Array.isArray(data.roleIds) &&
    Array.isArray(data.individualPermissions)
  );
}

function getActorName(data: DocumentData): string {
  if (
    typeof data.displayName === 'string' &&
    data.displayName.trim() &&
    data.displayName.length <= 160
  ) {
    return data.displayName;
  }

  throw new Error('Profil użytkownika nie zawiera prawidłowej nazwy.');
}

function isEligibleMemberData(id: string, data: DocumentData): boolean {
  return (
    isValidAttendanceId(id) &&
    id !== ADMIN_ID &&
    data.status === 'active' &&
    data.protected === false &&
    isAttendanceMemberType(data.accountType) &&
    Array.isArray(data.roleIds) &&
    !data.roleIds.includes('administrator') &&
    Array.isArray(data.individualPermissions) &&
    !data.individualPermissions.includes('*') &&
    typeof data.firstName === 'string' &&
    data.firstName.trim().length > 0 &&
    typeof data.lastName === 'string' &&
    data.lastName.trim().length > 0
  );
}

export function isEligibleAttendanceMember(member: Member): boolean {
  const data = member as unknown as DocumentData;

  return (
    isValidAttendanceId(member.id) &&
    member.id !== ADMIN_ID &&
    member.status === 'active' &&
    isAttendanceMemberType(member.accountType) &&
    data.protected !== true &&
    !(Array.isArray(data.roleIds) && data.roleIds.includes('administrator')) &&
    !(
      Array.isArray(data.individualPermissions) &&
      data.individualPermissions.includes('*')
    ) &&
    typeof member.firstName === 'string' &&
    member.firstName.trim().length > 0 &&
    typeof member.lastName === 'string' &&
    member.lastName.trim().length > 0
  );
}

async function readActor(
  transaction: Transaction,
  userId: string
): Promise<DocumentData> {
  const database = requireDatabase();

  assertSession(userId);

  const snapshot = await transaction.get(
    doc(database, USERS, validateId(userId))
  );

  if (!snapshot.exists()) {
    throw new Error('Nie znaleziono profilu użytkownika.');
  }

  const data = snapshot.data();

  if (!isActiveActor(data)) {
    throw new Error('Konto użytkownika nie jest aktywne lub gotowe do pracy.');
  }

  if (data.email !== auth?.currentUser?.email) {
    throw new Error('Dane sesji użytkownika są nieprawidłowe.');
  }

  getActorName(data);

  return data;
}

async function isAdministrator(
  transaction: Transaction,
  userId: string,
  actor: DocumentData
): Promise<boolean> {
  if (
    userId !== ADMIN_ID ||
    !isActiveActor(actor) ||
    actor.protected !== true ||
    !actor.roleIds.includes('administrator')
  ) {
    return false;
  }

  const database = requireDatabase();

  const roleSnapshot = await transaction.get(
    doc(database, ROLES, 'administrator')
  );

  if (!roleSnapshot.exists()) {
    return false;
  }

  const role = roleSnapshot.data();

  return (
    role.status === 'active' &&
    role.protected === true &&
    Array.isArray(role.permissions) &&
    role.permissions.includes('*')
  );
}

function validateEntry(entry: AttendanceEntry): AttendanceEntry {
  if (!entry || typeof entry !== 'object') {
    throw new Error('Nieprawidłowy wpis obecności.');
  }

  validateId(entry.memberId);

  if (
    entry.memberId === ADMIN_ID ||
    typeof entry.firstName !== 'string' ||
    !entry.firstName.trim() ||
    entry.firstName.length > 80 ||
    typeof entry.lastName !== 'string' ||
    !entry.lastName.trim() ||
    entry.lastName.length > 80 ||
    !isAttendanceMemberType(entry.accountType) ||
    !isAttendanceStatus(entry.status) ||
    typeof entry.notes !== 'string' ||
    entry.notes.trim().length > ATTENDANCE_LIMITS.notes
  ) {
    throw new Error('Nieprawidłowe dane członka na liście.');
  }

  return {
    memberId: entry.memberId,
    firstName: entry.firstName.trim(),
    lastName: entry.lastName.trim(),
    accountType: entry.accountType,
    status: entry.status,
    notes: entry.notes.trim(),
  };
}

function validateInput(input: CreateAttendanceInput): CreateAttendanceInput {
  if (
    !input ||
    typeof input.name !== 'string' ||
    typeof input.description !== 'string'
  ) {
    throw new Error('Nieprawidłowe dane listy obecności.');
  }

  const name = input.name.trim();
  const description = input.description.trim();

  if (name.length < 2 || name.length > ATTENDANCE_LIMITS.name) {
    throw new Error('Wprowadź prawidłową nazwę listy.');
  }

  if (!isValidAttendanceDate(input.date)) {
    throw new Error('Wprowadź prawidłową datę.');
  }

  if (description.length > ATTENDANCE_LIMITS.description) {
    throw new Error('Opis listy jest zbyt długi.');
  }

  if (
    !Array.isArray(input.entries) ||
    input.entries.length === 0 ||
    input.entries.length > ATTENDANCE_LIMITS.members
  ) {
    throw new Error('Nieprawidłowa liczba członków.');
  }

  const entries = input.entries.map(validateEntry);

  if (new Set(entries.map((entry) => entry.memberId)).size !== entries.length) {
    throw new Error('Lista zawiera powtarzających się członków.');
  }

  return {
    name,
    date: input.date,
    description,
    eventId: input.eventId === null ? null : validateId(input.eventId),
    entries,
  };
}

function parseAttendance(id: string, data: DocumentData): AttendanceList {
  validateId(id);

  if (
    typeof data.name !== 'string' ||
    typeof data.date !== 'string' ||
    !isValidAttendanceDate(data.date) ||
    !Array.isArray(data.entries) ||
    data.entries.length === 0 ||
    data.entries.length > ATTENDANCE_LIMITS.members ||
    typeof data.createdBy !== 'string' ||
    typeof data.createdByName !== 'string' ||
    !(data.createdAt instanceof Timestamp)
  ) {
    throw new Error('Nieprawidłowy dokument listy obecności.');
  }

  const entries = data.entries.map((entry: AttendanceEntry) =>
    validateEntry(entry)
  );

  if (
    new Set(entries.map((entry: AttendanceEntry) => entry.memberId)).size !==
    entries.length
  ) {
    throw new Error('Dokument zawiera powtarzających się członków.');
  }

  const eventId = data.eventId ?? null;

  if (eventId !== null && !isValidAttendanceId(eventId)) {
    throw new Error('Nieprawidłowe powiązanie z wydarzeniem.');
  }

  if (data.updatedAt != null && !(data.updatedAt instanceof Timestamp)) {
    throw new Error('Nieprawidłowa data modyfikacji listy.');
  }

  return {
    id,
    name: data.name,
    date: data.date,
    description: typeof data.description === 'string' ? data.description : '',
    eventId,
    eventName:
      eventId !== null && typeof data.eventName === 'string'
        ? data.eventName
        : null,
    entries,
    statistics: calculateAttendanceStatistics(entries),
    createdBy: data.createdBy,
    createdByName: data.createdByName,
    createdAt: data.createdAt,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : null,
    updatedByName:
      typeof data.updatedByName === 'string' ? data.updatedByName : null,
    updatedAt: data.updatedAt ?? null,
  };
}

function parseAttendanceEvent(
  id: string,
  data: DocumentData,
  attendanceListCount?: number
): AttendanceEvent {
  validateId(id);

  if (
    typeof data.name !== 'string' ||
    !data.name.trim() ||
    !isValidEventDate(data.startDate) ||
    !isValidEventDate(data.endDate) ||
    data.endDate < data.startDate ||
    !isEventType(data.type) ||
    data.publicationStatus !== 'published' ||
    !Array.isArray(data.participantIds) ||
    !Array.isArray(data.participants)
  ) {
    throw new Error('Nieprawidłowy dokument wydarzenia.');
  }

  const participantIds: string[] = [
    ...new Set<string>(
      data.participantIds.filter(
        (value: unknown): value is string =>
          isValidAttendanceId(value) && value !== ADMIN_ID
      )
    ),
  ];

  const allowedIds = new Set(participantIds);

  const participants = new Map<
    string,
    NonNullable<AttendanceEvent['participants']>[number]
  >();

  for (const participant of data.participants) {
    if (
      !participant ||
      !isValidAttendanceId(participant.memberId) ||
      !allowedIds.has(participant.memberId) ||
      !isAttendanceMemberType(participant.accountType) ||
      typeof participant.firstName !== 'string' ||
      !participant.firstName.trim() ||
      typeof participant.lastName !== 'string' ||
      !participant.lastName.trim()
    ) {
      continue;
    }

    participants.set(participant.memberId, {
      memberId: participant.memberId,
      firstName: participant.firstName,
      lastName: participant.lastName,
      accountType: participant.accountType,
    });
  }

  return {
    id,
    title: data.name,
    date: data.startDate,
    endDate: data.endDate,
    startTime:
      typeof data.startTime === 'string' &&
      /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(data.startTime)
        ? data.startTime
        : null,
    endTime:
      typeof data.endTime === 'string' &&
      /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(data.endTime)
        ? data.endTime
        : null,
    allDay: data.allDay === true,
    description: typeof data.description === 'string' ? data.description : '',
    location: typeof data.location === 'string' ? data.location : '',
    type: data.type,
    publicationStatus: 'published',
    participantIds,
    participants: sortAttendanceMembers([...participants.values()]),
    attendanceListCount,
  };
}

function sortAttendanceEvents(
  events: readonly AttendanceEvent[]
): AttendanceEvent[] {
  return [...events].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.startTime ?? '').localeCompare(a.startTime ?? '') ||
      a.title.localeCompare(b.title, 'pl') ||
      a.id.localeCompare(b.id)
  );
}

export function attachAttendanceEventListCounts(
  events: readonly AttendanceEvent[],
  lists: readonly AttendanceList[]
): AttendanceEvent[] {
  const counts = buildAttendanceEventListCounts(lists);

  return sortAttendanceEvents(
    events.map((event) => ({
      ...event,
      attendanceListCount: counts.get(event.id) ?? 0,
    }))
  );
}

async function resolveAttendanceEvent(
  transaction: Transaction,
  eventId: string | null,
  previous?: AttendanceList
): Promise<{
  eventId: string | null;
  eventName: string | null;
}> {
  if (eventId === null) {
    return {
      eventId: null,
      eventName: null,
    };
  }

  validateId(eventId);

  if (previous && previous.eventId === eventId) {
    return {
      eventId: previous.eventId,
      eventName: previous.eventName,
    };
  }

  const database = requireDatabase();

  const snapshot = await transaction.get(doc(database, EVENTS, eventId));

  if (!snapshot.exists()) {
    throw new Error('Nie znaleziono powiązanego wydarzenia.');
  }

  const event = snapshot.data();

  if (event.publicationStatus === 'cancelled') {
    throw new Error('Nie można powiązać nowej listy z odwołanym wydarzeniem.');
  }

  if (event.publicationStatus !== 'published') {
    throw new Error(
      'Listę obecności można powiązać wyłącznie z opublikowanym wydarzeniem.'
    );
  }

  if (
    typeof event.name !== 'string' ||
    !event.name.trim() ||
    event.name.length > 120
  ) {
    throw new Error('Wydarzenie zawiera nieprawidłową nazwę.');
  }

  return {
    eventId,
    eventName: event.name,
  };
}

async function resolveAttendanceEntries(
  transaction: Transaction,
  entries: readonly AttendanceEntry[],
  previousEntries: readonly AttendanceEntry[] = []
): Promise<AttendanceEntry[]> {
  const database = requireDatabase();

  const historicalEntries = new Map(
    previousEntries.map((entry) => [entry.memberId, entry])
  );

  const resolvedEntries = await Promise.all(
    entries.map(async (entry) => {
      const historical = historicalEntries.get(entry.memberId);

      if (historical) {
        return validateEntry({
          ...historical,
          status: entry.status,
          notes: entry.notes,
        });
      }

      const snapshot = await transaction.get(
        doc(database, USERS, validateId(entry.memberId))
      );

      if (!snapshot.exists()) {
        throw new Error(
          `Nie znaleziono członka: ${entry.firstName} ${entry.lastName}.`
        );
      }

      const member = snapshot.data();

      if (!isEligibleMemberData(entry.memberId, member)) {
        throw new Error(
          `Członek ${entry.firstName} ${entry.lastName} nie może zostać dodany do listy obecności.`
        );
      }

      return validateEntry({
        memberId: entry.memberId,
        firstName: member.firstName,
        lastName: member.lastName,
        accountType: member.accountType,
        status: entry.status,
        notes: entry.notes,
      });
    })
  );

  return sortAttendanceMembers(resolvedEntries);
}

export async function getAttendanceAuthor(): Promise<AttendanceAuthor> {
  const database = requireDatabase();
  const user = requireSession();

  try {
    const snapshot = await getDocFromServer(doc(database, USERS, user.uid));

    assertSession(user.uid);

    if (!snapshot.exists()) {
      throw new Error('Nie znaleziono profilu użytkownika.');
    }

    const data = snapshot.data();

    if (!isActiveActor(data)) {
      throw new Error('Konto użytkownika nie jest aktywne.');
    }

    if (data.email !== user.email) {
      throw new Error('Dane sesji użytkownika są nieprawidłowe.');
    }

    return {
      id: user.uid,
      firstName: typeof data.firstName === 'string' ? data.firstName : '',
      lastName: typeof data.lastName === 'string' ? data.lastName : '',
      displayName: getActorName(data),
    };
  } catch (error) {
    throw normalizeError(error);
  }
}

export function subscribeAttendanceMembers(
  onData: (members: Member[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const user = requireSession();

  let active = true;

  const unsubscribe = subscribeMembers(
    (members) => {
      if (!active) {
        return;
      }

      try {
        assertSession(user.uid);

        onData(
          members
            .filter(isEligibleAttendanceMember)
            .sort(
              (a, b) =>
                a.lastName.localeCompare(b.lastName, 'pl') ||
                a.firstName.localeCompare(b.firstName, 'pl') ||
                a.id.localeCompare(b.id)
            )
        );
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) {
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export function createAttendanceDraftEntries(
  members: Member[],
  included = true
): AttendanceDraftEntry[] {
  const unique = new Map<string, AttendanceDraftEntry>();

  for (const member of members) {
    if (!isEligibleAttendanceMember(member) || unique.has(member.id)) {
      continue;
    }

    unique.set(member.id, {
      memberId: member.id,
      firstName: member.firstName,
      lastName: member.lastName,
      accountType: member.accountType,
      photoURL: member.photoURL ?? null,
      included,
      status: null,
      notes: '',
    });
  }

  return sortAttendanceMembers([...unique.values()]);
}

export function restoreAttendanceDraftEntries(
  list: AttendanceList,
  members: Member[] = []
): AttendanceDraftEntry[] {
  return attendanceToForm(list, createAttendanceDraftEntries(members, false))
    .entries;
}

export function createAttendanceEditForm(
  list: AttendanceList,
  members: Member[] = []
): AttendanceFormValues {
  return attendanceToForm(list, createAttendanceDraftEntries(members, false));
}

export function createAttendanceEventForm(
  event: AttendanceEvent,
  members: Member[] = []
): AttendanceFormValues {
  if (event.publicationStatus && event.publicationStatus !== 'published') {
    throw new Error('Wybierz opublikowane wydarzenie.');
  }

  const form = createAttendanceFormFromEvent(
    event,
    createAttendanceDraftEntries(members, false)
  );

  return {
    ...form,
    entries: form.entries.filter((entry) => entry.memberId !== ADMIN_ID),
  };
}

export function canEditAttendanceList(
  list: AttendanceList,
  userId: string | null | undefined,
  canAccessAttendance: boolean,
  administrator = false
): boolean {
  return Boolean(
    canAccessAttendance &&
      userId &&
      (list.createdBy === userId || (administrator && userId === ADMIN_ID))
  );
}

export function getEditableAttendanceLists(
  lists: readonly AttendanceList[],
  userId: string | null | undefined,
  canAccessAttendance: boolean,
  administrator = false
): AttendanceList[] {
  return sortAttendanceLists(
    lists.filter((list) =>
      canEditAttendanceList(list, userId, canAccessAttendance, administrator)
    )
  );
}

export function subscribeAttendanceLists(
  onData: (lists: AttendanceList[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const user = requireSession();

  let active = true;

  const unsubscribe = onSnapshot(
    collection(database, COLLECTION),
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (
        !active ||
        snapshot.metadata.fromCache ||
        snapshot.metadata.hasPendingWrites
      ) {
        return;
      }

      try {
        assertSession(user.uid);

        const lists = snapshot.docs.map((item) =>
          parseAttendance(item.id, item.data())
        );

        onData(sortAttendanceLists(lists));
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) {
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export function subscribeOwnAttendanceLists(
  onData: (lists: AttendanceList[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const user = requireSession();

  const reference = query(
    collection(database, COLLECTION),
    where('createdBy', '==', user.uid)
  );

  let active = true;

  const unsubscribe = onSnapshot(
    reference,
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (
        !active ||
        snapshot.metadata.fromCache ||
        snapshot.metadata.hasPendingWrites
      ) {
        return;
      }

      try {
        assertSession(user.uid);

        const lists = snapshot.docs.map((item) =>
          parseAttendance(item.id, item.data())
        );

        onData(sortAttendanceLists(lists));
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) {
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export function subscribeAttendanceListsByEvent(
  eventId: string,
  onData: (lists: AttendanceList[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const user = requireSession();

  const reference = query(
    collection(database, COLLECTION),
    where('eventId', '==', validateId(eventId))
  );

  let active = true;

  const unsubscribe = onSnapshot(
    reference,
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (
        !active ||
        snapshot.metadata.fromCache ||
        snapshot.metadata.hasPendingWrites
      ) {
        return;
      }

      try {
        assertSession(user.uid);

        const lists = snapshot.docs.map((item) =>
          parseAttendance(item.id, item.data())
        );

        onData(sortAttendanceLists(lists));
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) {
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export function subscribeAttendanceEvents(
  onData: (events: AttendanceEvent[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const user = requireSession();

  const reference = query(
    collection(database, EVENTS),
    where('publicationStatus', '==', 'published')
  );

  let active = true;

  const unsubscribe = onSnapshot(
    reference,
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (
        !active ||
        snapshot.metadata.fromCache ||
        snapshot.metadata.hasPendingWrites
      ) {
        return;
      }

      try {
        assertSession(user.uid);

        const events = snapshot.docs.map((item) =>
          parseAttendanceEvent(item.id, item.data())
        );

        onData(sortAttendanceEvents(events));
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) {
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export function subscribeAttendanceById(
  id: string,
  onData: (list: AttendanceList | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const database = requireDatabase();
  const user = requireSession();

  let active = true;

  const unsubscribe = onSnapshot(
    doc(database, COLLECTION, validateId(id)),
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (
        !active ||
        snapshot.metadata.fromCache ||
        snapshot.metadata.hasPendingWrites
      ) {
        return;
      }

      try {
        assertSession(user.uid);

        if (!snapshot.exists()) {
          onData(null);
          return;
        }

        onData(parseAttendance(snapshot.id, snapshot.data()));
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) {
        onError(normalizeError(error));
      }
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export async function getAttendanceLists(): Promise<AttendanceList[]> {
  const database = requireDatabase();
  const user = requireSession();

  try {
    const snapshot = await getDocsFromServer(collection(database, COLLECTION));

    assertSession(user.uid);

    return sortAttendanceLists(
      snapshot.docs.map((item) => parseAttendance(item.id, item.data()))
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getOwnAttendanceLists(): Promise<AttendanceList[]> {
  const database = requireDatabase();
  const user = requireSession();

  try {
    const reference = query(
      collection(database, COLLECTION),
      where('createdBy', '==', user.uid)
    );

    const snapshot = await getDocsFromServer(reference);

    assertSession(user.uid);

    return sortAttendanceLists(
      snapshot.docs.map((item) => parseAttendance(item.id, item.data()))
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getAttendanceListsByEvent(
  eventId: string
): Promise<AttendanceList[]> {
  const database = requireDatabase();
  const user = requireSession();

  try {
    const reference = query(
      collection(database, COLLECTION),
      where('eventId', '==', validateId(eventId))
    );

    const snapshot = await getDocsFromServer(reference);

    assertSession(user.uid);

    return sortAttendanceLists(
      snapshot.docs.map((item) => parseAttendance(item.id, item.data()))
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getAttendanceEvents(): Promise<AttendanceEvent[]> {
  const database = requireDatabase();
  const user = requireSession();

  try {
    const reference = query(
      collection(database, EVENTS),
      where('publicationStatus', '==', 'published')
    );

    const snapshot = await getDocsFromServer(reference);

    assertSession(user.uid);

    return sortAttendanceEvents(
      snapshot.docs.map((item) => parseAttendanceEvent(item.id, item.data()))
    );
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getAttendanceEventsWithListCounts(): Promise<
  AttendanceEvent[]
> {
  const user = requireSession();

  try {
    const [events, lists] = await Promise.all([
      getAttendanceEvents(),
      getAttendanceLists(),
    ]);

    assertSession(user.uid);

    return attachAttendanceEventListCounts(events, lists);
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getAttendanceEventById(
  id: string
): Promise<AttendanceEvent> {
  const database = requireDatabase();
  const user = requireSession();

  try {
    const snapshot = await getDocFromServer(
      doc(database, EVENTS, validateId(id))
    );

    assertSession(user.uid);

    if (!snapshot.exists()) {
      throw new Error('Nie znaleziono wydarzenia.');
    }

    if (snapshot.data().publicationStatus !== 'published') {
      throw new Error('Wybrane wydarzenie nie jest opublikowane.');
    }

    return parseAttendanceEvent(snapshot.id, snapshot.data());
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getAttendanceById(id: string): Promise<AttendanceList> {
  const database = requireDatabase();
  const user = requireSession();

  try {
    const snapshot = await getDocFromServer(
      doc(database, COLLECTION, validateId(id))
    );

    assertSession(user.uid);

    if (!snapshot.exists()) {
      throw new Error('Nie znaleziono listy obecności.');
    }

    return parseAttendance(snapshot.id, snapshot.data());
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function createAttendanceList(
  input: CreateAttendanceInput
): Promise<string> {
  const database = requireDatabase();
  const user = requireSession();
  const values = validateInput(input);

  try {
    const reference = doc(collection(database, COLLECTION));

    await runTransaction(database, async (transaction) => {
      const actor = await readActor(transaction, user.uid);

      const event = await resolveAttendanceEvent(transaction, values.eventId);

      const entries = await resolveAttendanceEntries(
        transaction,
        values.entries
      );

      assertSession(user.uid);

      const actorName = getActorName(actor);
      const auditLogId = writeAttendanceAudit(
        transaction,
        user.uid,
        actorName,
        'create',
        reference.id,
        values.name
      );

      transaction.set(reference, {
        name: values.name,
        date: values.date,
        description: values.description,
        eventId: event.eventId,
        eventName: event.eventName,
        entries,
        statistics: calculateAttendanceStatistics(entries),
        createdBy: user.uid,
        createdByName: actorName,
        createdAt: serverTimestamp(),
        updatedBy: null,
        updatedByName: null,
        updatedAt: null,
        auditLogId,
      });
    });

    return reference.id;
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function createAttendanceListForEvent(
  eventId: string,
  input: CreateAttendanceInput
): Promise<string> {
  const id = validateId(eventId);

  if (input.eventId !== null && input.eventId !== id) {
    throw new Error('Formularz zawiera inne powiązane wydarzenie.');
  }

  return createAttendanceList({
    ...input,
    eventId: id,
  });
}

export async function updateAttendanceList(
  input: UpdateAttendanceInput,
  expectedUpdatedAt?: Timestamp | null
): Promise<void> {
  const database = requireDatabase();
  const user = requireSession();

  const id = validateId(input.id);
  const values = validateInput(input);

  try {
    await runTransaction(database, async (transaction) => {
      const actor = await readActor(transaction, user.uid);

      const reference = doc(database, COLLECTION, id);

      const snapshot = await transaction.get(reference);

      if (!snapshot.exists()) {
        throw new Error('Nie znaleziono listy obecności.');
      }

      const previousData = snapshot.data();
      const previous = parseAttendance(snapshot.id, previousData);

      if (previous.createdBy !== user.uid) {
        const administrator = await isAdministrator(
          transaction,
          user.uid,
          actor
        );

        if (!administrator) {
          throw new Error(
            'Listę obecności może edytować wyłącznie jej autor lub administrator.'
          );
        }
      }

      if (expectedUpdatedAt !== undefined) {
        const matches =
          expectedUpdatedAt === null
            ? previous.updatedAt === null
            : previous.updatedAt !== null &&
              expectedUpdatedAt.isEqual(previous.updatedAt);

        if (!matches) {
          throw new Error(
            'Lista została zmodyfikowana przez innego użytkownika. Otwórz ją ponownie przed zapisaniem zmian.'
          );
        }
      }

      const event = await resolveAttendanceEvent(
        transaction,
        values.eventId,
        previous
      );

      const entries = await resolveAttendanceEntries(
        transaction,
        values.entries,
        previous.entries
      );

      assertSession(user.uid);

      const next = {
        name: values.name,
        date: values.date,
        description: values.description,
        eventId: event.eventId,
        eventName: event.eventName,
        entries,
        statistics: calculateAttendanceStatistics(entries),
      };

      const changed = Object.entries(next).some(
        ([key, value]) => !attendanceValueEqual(value, previousData[key])
      );

      if (!changed) return;

      const actorName = getActorName(actor);
      const auditLogId = writeAttendanceAudit(
        transaction,
        user.uid,
        actorName,
        'update',
        id,
        next.name
      );

      transaction.update(reference, {
        ...next,
        updatedBy: user.uid,
        updatedByName: actorName,
        updatedAt: serverTimestamp(),
        auditLogId,
      });
    });
  } catch (error) {
    throw normalizeError(error);
  }
}

export const attendanceService = {
  getAttendanceAuthor,
  isEligibleAttendanceMember,
  subscribeAttendanceMembers,
  createAttendanceDraftEntries,
  restoreAttendanceDraftEntries,
  createAttendanceEditForm,
  createAttendanceEventForm,
  canEditAttendanceList,
  getEditableAttendanceLists,
  attachAttendanceEventListCounts,
  subscribeAttendanceLists,
  subscribeOwnAttendanceLists,
  subscribeAttendanceListsByEvent,
  subscribeAttendanceEvents,
  subscribeAttendanceById,
  getAttendanceLists,
  getOwnAttendanceLists,
  getAttendanceListsByEvent,
  getAttendanceEvents,
  getAttendanceEventsWithListCounts,
  getAttendanceEventById,
  getAttendanceById,
  createAttendanceList,
  createAttendanceListForEvent,
  updateAttendanceList,
};

export default attendanceService;

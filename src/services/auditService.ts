import {
  collection,
  documentId,
  doc,
  serverTimestamp,
  type Transaction,
  type WriteBatch,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  Timestamp,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  AUDIT_COLLECTION,
  isAuditAction,
  isAuditModule,
  type AuditLog,
} from '../types/audit';

export const AUDIT_PAGE_SIZE = 50;
export type AuditCursor = QueryDocumentSnapshot<DocumentData>;

export interface AuditPage {
  items: AuditLog[];
  cursor: AuditCursor | null;
  hasMore: boolean;
}

function requireSession() {
  if (!db) throw new Error('Brak połączenia z Firebase.');
  const user = auth?.currentUser;
  if (!user || !user.emailVerified)
    throw new Error('Zaloguj się na zweryfikowane konto.');
  return { database: db, uid: user.uid };
}

function assertSession(uid: string) {
  if (auth?.currentUser?.uid !== uid || !auth.currentUser.emailVerified) {
    throw new Error('Sesja użytkownika została zmieniona.');
  }
}

function parseLog(snapshot: AuditCursor): AuditLog {
  const data = snapshot.data();
  if (
    !isAuditModule(data.module) ||
    !isAuditAction(data.action) ||
    typeof data.actorId !== 'string' ||
    !data.actorId ||
    typeof data.actorName !== 'string' ||
    typeof data.description !== 'string' ||
    !(data.createdAt instanceof Timestamp)
  ) {
    throw new Error('Nieprawidłowy wpis dziennika zdarzeń.');
  }
  return {
    id: snapshot.id,
    module: data.module,
    action: data.action,
    actorId: data.actorId,
    actorName: data.actorName,
    targetId: typeof data.targetId === 'string' ? data.targetId : null,
    targetName: typeof data.targetName === 'string' ? data.targetName : null,
    description: data.description,
    createdAt: data.createdAt,
  };
}

function normalizeError(error: unknown): Error {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'permission-denied'
  ) {
    return new Error('Brak uprawnień do odczytu dziennika zdarzeń.');
  }
  return error instanceof Error
    ? error
    : new Error('Nie udało się pobrać dziennika zdarzeń.');
}

function makePage(docs: AuditCursor[]): AuditPage {
  const visible = docs.slice(0, AUDIT_PAGE_SIZE);
  return {
    items: visible.map(parseLog),
    cursor: visible[visible.length - 1] ?? null,
    hasMore: docs.length > AUDIT_PAGE_SIZE,
  };
}

export async function getAuditPage(
  cursor: AuditCursor | null = null,
  ownOnly = false
): Promise<AuditPage> {
  const { database, uid } = requireSession();
  const reference = collection(database, AUDIT_COLLECTION);
  const base = ownOnly
    ? query(reference, where('actorId', '==', uid))
    : query(reference);
  const ordered = query(
    base,
    orderBy('createdAt', 'desc'),
    orderBy(documentId(), 'desc')
  );
  const request = cursor
    ? query(ordered, startAfter(cursor), limit(AUDIT_PAGE_SIZE + 1))
    : query(ordered, limit(AUDIT_PAGE_SIZE + 1));
  try {
    const snapshot = await getDocsFromServer(request);
    assertSession(uid);
    return makePage(snapshot.docs);
  } catch (error) {
    throw normalizeError(error);
  }
}

export async function getEquipmentAuditPage(
  cursor: AuditCursor | null = null
): Promise<AuditPage> {
  const { database, uid } = requireSession();
  const reference = collection(database, AUDIT_COLLECTION);
  const base = query(reference, where('module', '==', 'equipment'));
  const ordered = query(
    base,
    orderBy('createdAt', 'desc'),
    orderBy(documentId(), 'desc')
  );
  const request = cursor
    ? query(ordered, startAfter(cursor), limit(AUDIT_PAGE_SIZE + 1))
    : query(ordered, limit(AUDIT_PAGE_SIZE + 1));
  try {
    const snapshot = await getDocsFromServer(request);
    assertSession(uid);
    return makePage(snapshot.docs);
  } catch (error) {
    throw normalizeError(error);
  }
}

export function subscribeEquipmentAuditLogs(
  onData: (page: AuditPage) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const { database, uid } = requireSession();
  const reference = collection(database, AUDIT_COLLECTION);
  const request = query(
    reference,
    where('module', '==', 'equipment'),
    orderBy('createdAt', 'desc'),
    orderBy(documentId(), 'desc'),
    limit(AUDIT_PAGE_SIZE + 1)
  );
  let active = true;
  const stop = onSnapshot(
    request,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (
        !active ||
        snapshot.metadata.fromCache ||
        snapshot.metadata.hasPendingWrites
      )
        return;
      try {
        assertSession(uid);
        onData(makePage(snapshot.docs));
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) onError(normalizeError(error));
    }
  );
  return () => {
    active = false;
    stop();
  };
}

export function subscribeAuditLogs(
  onData: (page: AuditPage) => void,
  onError: (error: Error) => void,
  ownOnly = false
): Unsubscribe {
  const { database, uid } = requireSession();
  const reference = collection(database, AUDIT_COLLECTION);
  const base = ownOnly
    ? query(reference, where('actorId', '==', uid))
    : query(reference);
  const request = query(
    base,
    orderBy('createdAt', 'desc'),
    orderBy(documentId(), 'desc'),
    limit(AUDIT_PAGE_SIZE + 1)
  );
  let active = true;
  const stop = onSnapshot(
    request,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (
        !active ||
        snapshot.metadata.fromCache ||
        snapshot.metadata.hasPendingWrites
      )
        return;
      try {
        assertSession(uid);
        onData(makePage(snapshot.docs));
      } catch (error) {
        onError(normalizeError(error));
      }
    },
    (error) => {
      if (active) onError(normalizeError(error));
    }
  );
  return () => {
    active = false;
    stop();
  };
}

export type AuditMutation = Pick<
  AuditLog,
  'module' | 'action' | 'actorName' | 'targetId' | 'targetName' | 'description'
>;

export function appendAuditLog(
  writer: Transaction | WriteBatch,
  input: AuditMutation,
  logId: string
): string {
  const { database, uid } = requireSession();
  if (!isAuditModule(input.module) || !isAuditAction(input.action)) {
    throw new Error('Nieprawidłowy rodzaj operacji dziennika.');
  }
  if (
    !logId ||
    logId.length > 512 ||
    logId.includes('/') ||
    logId === '.' ||
    logId === '..'
  ) {
    throw new Error('Nieprawidłowy identyfikator wpisu dziennika.');
  }
  if (
    !input.targetId ||
    input.targetId.length > 128 ||
    input.targetId.includes('/') ||
    input.targetId === '.' ||
    input.targetId === '..'
  ) {
    throw new Error('Brak prawidłowego identyfikatora zmienianego rekordu.');
  }
  const actorName = input.actorName.trim();
  const targetName = input.targetName?.trim() || null;
  const description = input.description.trim();
  if (
    !actorName ||
    actorName.length > 160 ||
    (targetName?.length ?? 0) > 200 ||
    description.length > 500
  ) {
    throw new Error('Nieprawidłowe dane wpisu dziennika.');
  }
  const reference = doc(database, AUDIT_COLLECTION, logId);
  assertSession(uid);
  const data = {
    module: input.module,
    action: input.action,
    actorId: uid,
    actorName,
    targetId: input.targetId,
    targetName,
    description,
    createdAt: serverTimestamp(),
  };
  if ('commit' in writer) {
    writer.set(reference, data);
  } else {
    writer.set(reference, data);
  }
  return reference.id;
}

export const auditService = {
  getAuditPage,
  getEquipmentAuditPage,
  subscribeEquipmentAuditLogs,
  subscribeAuditLogs,
  appendAuditLog,
};
export default auditService;

import {
  collection,
  doc,
  getDocs,
  getDocFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type DocumentData,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { AUDIT_COLLECTION } from '../types/audit';
import {
  EQUIPMENT_COLLECTIONS,
  planIssue,
  splitReturn,
  stockSize,
  getEquipmentDate,
  type StockPart,
  isEquipmentMemberType,
  isEquipmentMemberStatus,
  isEquipmentUnit,
  isEquipmentCondition,
  isValidEquipmentId,
  isActiveEquipmentAssignment,
  sortEquipmentMembers,
  sortEquipmentAssignments,
  validateEquipmentAssignForm,
  validateEquipmentEditAssignmentForm,
  getEquipmentValidationMessage,
  type EquipmentAuthor,
  type EquipmentMember,
  type EquipmentAssignment,
  type EquipmentAssignFormValues,
  type EquipmentEditAssignmentValues,
  type EquipmentValidationResult,
  type EquipmentStockItem,
  type EquipmentStockCategory,
  type EquipmentOperation,
  type EquipmentOperationType,
} from '../types/equipment';

type DataCallback<T> = (data: T[]) => void;
type ErrorCallback = (message: string) => void;

function requireDatabase() {
  if (!db) {
    throw new Error('Połączenie z Firebase jest niedostępne.');
  }

  return db;
}

function requireId(id: string): string {
  if (!isValidEquipmentId(id)) {
    throw new Error('Nieprawidłowy identyfikator dokumentu.');
  }

  return id;
}

function assignmentsCollection() {
  return collection(requireDatabase(), EQUIPMENT_COLLECTIONS.assignments);
}

function stockCollection() {
  return collection(requireDatabase(), EQUIPMENT_COLLECTIONS.stock);
}

function categoriesCollection() {
  return collection(requireDatabase(), EQUIPMENT_COLLECTIONS.categories);
}

function operationsCollection() {
  return collection(requireDatabase(), EQUIPMENT_COLLECTIONS.operations);
}

function usersCollection() {
  return collection(requireDatabase(), 'users');
}

function assignmentReference(id: string) {
  return doc(assignmentsCollection(), requireId(id));
}

function userReference(id: string) {
  return doc(usersCollection(), requireId(id));
}

function assertValidation(result: EquipmentValidationResult): void {
  if (!result.valid) {
    throw new Error(getEquipmentValidationMessage(result));
  }
}

function assertAuthor(author: EquipmentAuthor): void {
  if (
    !author ||
    !isValidEquipmentId(author.id) ||
    !author.displayName?.trim()
  ) {
    throw new Error('Nie udało się ustalić autora operacji.');
  }
}

function creationMetadata(author: EquipmentAuthor) {
  assertAuthor(author);

  return {
    createdBy: author.id,
    createdByName: author.displayName,
    createdAt: serverTimestamp(),
    updatedBy: null,
    updatedByName: null,
    updatedAt: null,
  };
}

function updateMetadata(author: EquipmentAuthor) {
  assertAuthor(author);

  return {
    updatedBy: author.id,
    updatedByName: author.displayName,
    updatedAt: serverTimestamp(),
  };
}

type EquipmentAuditAction = 'create' | 'update' | 'withdraw';

const EQUIPMENT_AUDIT_DESCRIPTIONS: Record<EquipmentAuditAction, string> = {
  create: 'Dodano wyposażenie',
  update: 'Edytowano wyposażenie',
  withdraw: 'Wycofano wyposażenie',
};

function writeEquipmentAudit(
  writer: Transaction,
  actor: EquipmentAuthor,
  action: EquipmentAuditAction,
  targetId: string,
  targetName: string,
): string {
  if (
    !auth?.currentUser ||
    auth.currentUser.uid !== actor.id ||
    !auth.currentUser.emailVerified
  ) {
    throw new Error('Sesja użytkownika została zmieniona.');
  }

  if (
    typeof targetName !== 'string' ||
    !targetName.trim() ||
    targetName.length > 200
  ) {
    throw new Error('Nieprawidłowa nazwa wyposażenia w dzienniku zdarzeń.');
  }

  const reference = doc(collection(requireDatabase(), AUDIT_COLLECTION));

  const entry = {
    module: 'equipment',
    action,
    actorId: actor.id,
    actorName: actor.displayName,
    targetId: requireId(targetId),
    targetName,
    description: EQUIPMENT_AUDIT_DESCRIPTIONS[action],
    createdAt: serverTimestamp(),
  };

  writer.set(reference, entry);
  return reference.id;
}

function safeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

export function getEquipmentErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);

    if (code === 'permission-denied') {
      return 'Nie masz uprawnień do wykonania tej operacji.';
    }

    if (code === 'unauthenticated') {
      return 'Zaloguj się ponownie.';
    }

    if (code === 'unavailable') {
      return 'Połączenie z bazą danych jest niedostępne.';
    }

    if (code === 'not-found') {
      return 'Nie znaleziono wymaganych danych.';
    }

    if (code === 'resource-exhausted') {
      return 'Przekroczono limit operacji Firebase.';
    }

    if (code === 'aborted') {
      return 'Dane zostały zmienione. Spróbuj ponownie.';
    }

    if (code === 'failed-precondition') {
      return 'Nie można wykonać operacji w aktualnym stanie danych.';
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'Wystąpił nieoczekiwany błąd.';
}

function mapMember(id: string, data: DocumentData): EquipmentMember | null {
  if (
    !isEquipmentMemberType(data.accountType) ||
    !isEquipmentMemberStatus(data.status) ||
    data.protected === true
  ) {
    return null;
  }

  const firstName = safeString(data.firstName);
  const lastName = safeString(data.lastName);

  const displayName =
    `${firstName} ${lastName}`.trim() ||
    safeString(data.displayName) ||
    'Nieznany członek';

  return {
    id,
    firstName,
    lastName,
    displayName,
    accountType: data.accountType,
    status: data.status,
    photoURL:
      typeof data.photoURL === 'string' && data.photoURL.trim()
        ? data.photoURL
        : null,
  };
}

function mapAssignment(id: string, data: DocumentData): EquipmentAssignment {
  return {
    id,
    stockItemId: safeString(data.stockItemId),
    memberId: safeString(data.memberId),
    memberFirstName: safeString(data.memberFirstName),
    memberLastName: safeString(data.memberLastName),
    memberName: safeString(data.memberName),
    memberAccountType: data.memberAccountType,
    itemName: safeString(data.itemName),
    size: safeString(data.size) || safeString(data.variantName),
    unit: isEquipmentUnit(data.unit) ? data.unit : 'piece',
    quantity: data.quantity,
    condition: isEquipmentCondition(data.condition) ? data.condition : 'good',
    status: data.status,
    issueDate: safeString(data.issueDate),
    notes: safeString(data.notes),
    createdBy: data.createdBy,
    createdByName: data.createdByName,
    createdAt: data.createdAt,
    updatedBy: data.updatedBy ?? null,
    updatedByName: data.updatedByName ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

async function readAssignment(transaction: Transaction, id: string) {
  const snapshot = await transaction.get(assignmentReference(id));

  if (!snapshot.exists()) {
    throw new Error('Nie znaleziono wydania wyposażenia.');
  }

  const data = snapshot.data();

  return {
    assignment: mapAssignment(snapshot.id, data),
    data,
  };
}

async function readMember(
  id: string,
  activeOnly = false,
): Promise<EquipmentMember> {
  const snapshot = await getDocFromServer(userReference(id));

  if (!snapshot.exists()) {
    throw new Error('Nie znaleziono członka jednostki.');
  }

  const member = mapMember(snapshot.id, snapshot.data());

  if (!member) {
    throw new Error('Wybrane konto nie jest kontem członka jednostki.');
  }

  member.firstName = snapshot.data().firstName;
  member.lastName = snapshot.data().lastName;

  if (activeOnly && member.status !== 'active') {
    throw new Error('Członek jednostki nie posiada aktywnego konta.');
  }

  return member;
}

async function verifyAuthor(author: EquipmentAuthor): Promise<EquipmentAuthor> {
  assertAuthor(author);
  if (
    !auth?.currentUser ||
    auth.currentUser.uid !== author.id ||
    !auth.currentUser.emailVerified
  ) {
    throw new Error('Zaloguj się na zweryfikowane konto.');
  }

  const snapshot = await getDocFromServer(userReference(author.id));

  if (!snapshot.exists()) {
    throw new Error('Nie znaleziono konta autora operacji.');
  }

  const data = snapshot.data();

  if (data.status !== 'active' || data.mustChangePassword === true) {
    throw new Error('Konto autora nie jest gotowe do wykonywania operacji.');
  }

  const firstName = safeString(data.firstName);
  const lastName = safeString(data.lastName);

  return {
    id: snapshot.id,
    firstName,
    lastName,
    displayName:
      typeof data.displayName === 'string' && data.displayName.trim()
        ? data.displayName
        : `${data.firstName} ${data.lastName}`,
  };
}

function subscribeCollection<T>(
  reference: ReturnType<typeof collection>,
  mapper: (id: string, data: DocumentData) => T | null,
  sorter: (values: T[]) => T[],
  onData: DataCallback<T>,
  onError: ErrorCallback,
): Unsubscribe {
  return onSnapshot(
    reference,
    {
      includeMetadataChanges: true,
    },
    (snapshot) => {
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
        return;
      }

      try {
        const values: T[] = [];

        for (const document of snapshot.docs) {
          const value = mapper(document.id, document.data());

          if (value !== null) {
            values.push(value);
          }
        }

        onData(sorter(values));
      } catch (error) {
        onError(getEquipmentErrorMessage(error));
      }
    },
    (error) => {
      onError(getEquipmentErrorMessage(error));
    },
  );
}

export function subscribeEquipmentMembers(
  onData: DataCallback<EquipmentMember>,
  onError: ErrorCallback,
): Unsubscribe {
  return subscribeCollection(
    usersCollection(),
    mapMember,
    sortEquipmentMembers,
    onData,
    onError,
  );
}

export function subscribeEquipmentAssignments(
  onData: DataCallback<EquipmentAssignment>,
  onError: ErrorCallback,
): Unsubscribe {
  return subscribeCollection(
    assignmentsCollection(),
    mapAssignment,
    sortEquipmentAssignments,
    onData,
    onError,
  );
}

function mapStockItem(id: string, data: DocumentData): EquipmentStockItem {
  return {
    id,
    name: safeString(data.name),
    categoryId: safeString(data.categoryId),
    description: safeString(data.description),
    status: data.status === 'archived' ? 'archived' : 'active',
    variants: Array.isArray(data.variants)
      ? data.variants.map((variant: DocumentData) => ({
          id: safeString(variant.id),
          size: safeString(variant.size),
          condition: isEquipmentCondition(variant.condition)
            ? variant.condition
            : 'good',
          totalQuantity:
            Number.isSafeInteger(variant.totalQuantity) &&
            variant.totalQuantity >= 0
              ? variant.totalQuantity
              : 0,
          availableQuantity:
            Number.isSafeInteger(variant.availableQuantity) &&
            variant.availableQuantity >= 0
              ? variant.availableQuantity
              : 0,
          unit: isEquipmentUnit(variant.unit) ? variant.unit : 'piece',
        }))
      : [],
    createdBy: safeString(data.createdBy),
    createdByName: safeString(data.createdByName),
    createdAt: data.createdAt,
    updatedBy: data.updatedBy ?? null,
    updatedByName: data.updatedByName ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function mapStockCategory(
  id: string,
  data: DocumentData,
): EquipmentStockCategory {
  return {
    id,
    name: safeString(data.name),
    description: safeString(data.description),
    status: data.status === 'archived' ? 'archived' : 'active',
    createdBy: safeString(data.createdBy),
    createdByName: safeString(data.createdByName),
    createdAt: data.createdAt,
    updatedBy: data.updatedBy ?? null,
    updatedByName: data.updatedByName ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function mapEquipmentOperation(
  id: string,
  data: DocumentData,
): EquipmentOperation {
  const allowedTypes: EquipmentOperationType[] = [
    'receipt',
    'issue',
    'return',
    'exchange',
    'transfer',
    'correction',
    'withdrawal',
  ];
  return {
    id,
    type: allowedTypes.includes(data.type) ? data.type : 'correction',
    stockItemId: safeString(data.stockItemId),
    stockItemName: safeString(data.stockItemName),
    variantId: safeString(data.variantId),
    size: safeString(data.size),
    previousSize: safeString(data.previousSize),
    quantity:
      Number.isSafeInteger(data.quantity) && data.quantity >= 0
        ? data.quantity
        : 0,
    fromMemberId:
      typeof data.fromMemberId === 'string' ? data.fromMemberId : null,
    fromMemberName:
      typeof data.fromMemberName === 'string' ? data.fromMemberName : null,
    toMemberId: typeof data.toMemberId === 'string' ? data.toMemberId : null,
    toMemberName:
      typeof data.toMemberName === 'string' ? data.toMemberName : null,
    operationDate: safeString(data.operationDate),
    plannedReturnDate:
      typeof data.plannedReturnDate === 'string'
        ? data.plannedReturnDate
        : null,
    actualReturnDate:
      typeof data.actualReturnDate === 'string' ? data.actualReturnDate : null,
    condition: isEquipmentCondition(data.condition) ? data.condition : 'good',
    notes: safeString(data.notes),
    auditLogId: safeString(data.auditLogId),
    createdBy: safeString(data.createdBy),
    createdByName: safeString(data.createdByName),
    createdAt: data.createdAt,
    updatedBy: data.updatedBy ?? null,
    updatedByName: data.updatedByName ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

export function subscribeEquipmentOperations(
  onData: DataCallback<EquipmentOperation>,
  onError: ErrorCallback,
): Unsubscribe {
  return subscribeCollection(
    operationsCollection(),
    mapEquipmentOperation,
    (items) =>
      items.sort(
        (a, b) =>
          b.operationDate.localeCompare(a.operationDate) ||
          b.id.localeCompare(a.id),
      ),
    onData,
    onError,
  );
}

export function subscribeEquipmentStock(
  onData: DataCallback<EquipmentStockItem>,
  onError: ErrorCallback,
): Unsubscribe {
  return subscribeCollection(
    stockCollection(),
    mapStockItem,
    (items) => items.sort((a, b) => a.name.localeCompare(b.name, 'pl')),
    onData,
    onError,
  );
}

export function subscribeEquipmentCategories(
  onData: DataCallback<EquipmentStockCategory>,
  onError: ErrorCallback,
): Unsubscribe {
  return subscribeCollection(
    categoriesCollection(),
    mapStockCategory,
    (items) => items.sort((a, b) => a.name.localeCompare(b.name, 'pl')),
    onData,
    onError,
  );
}

export async function getEquipmentStock(): Promise<EquipmentStockItem[]> {
  const snapshot = await getDocs(stockCollection());
  return snapshot.docs
    .map((document) => mapStockItem(document.id, document.data()))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

export async function getEquipmentCategories(): Promise<
  EquipmentStockCategory[]
> {
  const snapshot = await getDocs(categoriesCollection());
  return snapshot.docs
    .map((document) => mapStockCategory(document.id, document.data()))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

export async function getEquipmentMembers(): Promise<EquipmentMember[]> {
  const snapshot = await getDocs(usersCollection());

  const members: EquipmentMember[] = [];

  for (const document of snapshot.docs) {
    const member = mapMember(document.id, document.data());

    if (member) {
      members.push(member);
    }
  }

  return sortEquipmentMembers(members);
}

export async function getEquipmentAssignments(): Promise<
  EquipmentAssignment[]
> {
  const snapshot = await getDocs(assignmentsCollection());

  return sortEquipmentAssignments(
    snapshot.docs.map((document) =>
      mapAssignment(document.id, document.data()),
    ),
  );
}

function assignmentValues(values: EquipmentEditAssignmentValues) {
  return {
    itemName: values.itemName.trim(),
    size: values.size.trim(),
    unit: values.unit,
    quantity: values.quantity,
    condition: values.condition,
    issueDate: values.issueDate,
    notes: values.notes.trim(),
  };
}

async function prepareMovement(
  tx: Transaction,
  stockItemId: string,
  values: EquipmentEditAssignmentValues,
  original?: StockPart[],
) {
  const ref = doc(stockCollection(), requireId(stockItemId));
  const snapshot = await tx.get(ref);
  const stock = snapshot.data();
  if (
    !stock ||
    stock.name !== values.itemName ||
    values.unit !== 'piece' ||
    !Array.isArray(stock.variants) ||
    (!original && stock.status !== 'active')
  )
    throw new Error('Wybrana pozycja magazynowa jest niedostępna.');
  return {
    ref,
    active: stock.status === 'active',
    ...applyBatches([...stock.variants], values, original),
  };
}
function applyBatches(
  variants: DocumentData[],
  values: EquipmentEditAssignmentValues,
  original?: StockPart[],
) {
  const parts =
    original ??
    planIssue(
      variants as EquipmentStockItem['variants'],
      values.size,
      values.quantity,
    );
  if (
    !parts.length ||
    parts.reduce((sum, p) => sum + p.count, 0) !== values.quantity
  )
    throw new Error('Niezgodna ilość wydania.');
  for (const part of parts) {
    const v = variants[part.index];
    if (
      !v ||
      v.id !== part.id ||
      v.unit !== 'piece' ||
      stockSize(v.size) !== values.size
    )
      throw new Error('Nie odnaleziono właściwej partii.');
    const availableQuantity =
      v.availableQuantity + (original ? part.count : -part.count);
    if (
      !Number.isSafeInteger(availableQuantity) ||
      availableQuantity < 0 ||
      availableQuantity > v.totalQuantity
    )
      throw new Error('Nieprawidłowy stan magazynowy.');
    variants[part.index] = { ...v, availableQuantity };
  }
  return { variants, parts };
}
function recordMovement(
  tx: Transaction,
  movement: Awaited<ReturnType<typeof prepareMovement>>,
  assignmentId: string,
  auditLogId: string,
  actor: EquipmentAuthor,
  values: EquipmentEditAssignmentValues,
  memberId: string,
  memberName: string,
  returning = false,
) {
  const date = returning ? getEquipmentDate() : values.issueDate;
  tx.update(movement.ref, {
    variants: movement.variants,
    lastMovement: auditLogId,
    ...updateMetadata(actor),
  });
  tx.set(doc(operationsCollection(), auditLogId), {
    ...operationDocument(
      returning ? 'return' : 'issue',
      movement.ref.id,
      values.itemName,
      movement.parts[0].id,
      values.quantity,
      values.condition,
      date,
      actor,
    ),
    assignmentId,
    ...(returning ? { parts: movement.parts } : {}),
    auditLogId,
    size: values.size,
    fromMemberId: returning ? memberId : null,
    fromMemberName: returning ? memberName : null,
    toMemberId: returning ? null : memberId,
    toMemberName: returning ? null : memberName,
    actualReturnDate: returning ? date : null,
  });
}
export async function assignEquipment(
  values: EquipmentAssignFormValues,
  author: EquipmentAuthor,
): Promise<string> {
  const reference = doc(assignmentsCollection());
  const actor = await verifyAuthor(author);
  const member = await readMember(values.memberId, true);

  assertValidation(validateEquipmentAssignForm(values, [member]));

  const data = assignmentValues(values);
  await runTransaction(requireDatabase(), async (batch) => {
    const movement = values.stockItemId
      ? await prepareMovement(batch, values.stockItemId, data)
      : null;
    const auditLogId = writeEquipmentAudit(
      batch,
      actor,
      'create',
      reference.id,
      data.itemName,
    );

    if (movement)
      recordMovement(
        batch,
        movement,
        reference.id,
        auditLogId,
        actor,
        data,
        member.id,
        member.firstName + ' ' + member.lastName,
      );
    batch.set(reference, {
      ...(movement
        ? { stockItemId: movement.ref.id, parts: movement.parts }
        : {}),
      ...data,
      memberId: member.id,
      memberFirstName: member.firstName,
      memberLastName: member.lastName,
      memberName: `${member.firstName} ${member.lastName}`,
      memberAccountType: member.accountType,
      status: 'assigned',
      ...creationMetadata(actor),
      auditLogId,
    });
  });

  return reference.id;
}

export async function updateEquipmentAssignment(
  id: string,
  values: EquipmentEditAssignmentValues,
  author: EquipmentAuthor,
): Promise<void> {
  assertValidation(validateEquipmentEditAssignmentForm(values));
  const actor = await verifyAuthor(author);
  const next = assignmentValues(values);

  await runTransaction(requireDatabase(), async (transaction) => {
    const { assignment, data } = await readAssignment(transaction, id);

    if (!isActiveEquipmentAssignment(assignment)) {
      throw new Error('Zakończonego wydania nie można edytować.');
    }

    if (
      data.stockItemId &&
      (next.itemName !== data.itemName ||
        next.size !== data.size ||
        next.unit !== data.unit ||
        next.quantity !== data.quantity ||
        next.issueDate !== data.issueDate)
    )
      throw new Error('Aby zmienić wydaną pozycję, zwróć ją i wydaj ponownie.');
    const changed = Object.entries(next).some(
      ([key, value]) => data[key] !== value,
    );

    if (!changed) return;

    const auditLogId = writeEquipmentAudit(
      transaction,
      actor,
      'update',
      id,
      next.itemName,
    );

    transaction.update(assignmentReference(id), {
      ...next,
      ...updateMetadata(actor),
      auditLogId,
    });
  });
}

export async function exchangeEquipmentSize(
  expected: Pick<
    EquipmentAssignment,
    'id' | 'stockItemId' | 'size' | 'quantity'
  >,
  target: string,
  author: EquipmentAuthor,
): Promise<void> {
  const actor = await verifyAuthor(author);
  const size = stockSize(target);
  if (!target.trim() || size.length > 40 || size === expected.size)
    throw new Error('Wybierz inny rozmiar.');
  await runTransaction(requireDatabase(), async (tx) => {
    const { assignment: a, data } = await readAssignment(tx, expected.id);
    if (
      !isActiveEquipmentAssignment(a) ||
      !a.stockItemId ||
      a.stockItemId !== expected.stockItemId ||
      a.quantity !== expected.quantity ||
      a.size !== expected.size ||
      !Array.isArray(data.parts)
    )
      throw new Error(
        'Wydanie zmieniło się. Sprawdź bieżący rozmiar i liczbę sztuk.',
      );
    const returned = await prepareMovement(tx, a.stockItemId, a, data.parts);
    if (!returned.active)
      throw new Error('Pozycja magazynowa jest nieaktywna.');
    const issued = applyBatches(returned.variants, { ...a, size });
    const auditLogId = writeEquipmentAudit(
      tx,
      actor,
      'update',
      a.id,
      a.itemName,
    );
    tx.update(returned.ref, {
      variants: issued.variants,
      lastMovement: auditLogId,
      ...updateMetadata(actor),
    });
    tx.update(assignmentReference(a.id), {
      size,
      parts: issued.parts,
      auditLogId,
      ...updateMetadata(actor),
    });
    tx.set(doc(operationsCollection(), auditLogId), {
      ...operationDocument(
        'exchange',
        a.stockItemId,
        a.itemName,
        issued.parts[0].id,
        a.quantity,
        a.condition,
        getEquipmentDate(),
        actor,
      ),
      auditLogId,
      assignmentId: a.id,
      previousSize: a.size,
      size,
      fromMemberId: a.memberId,
      fromMemberName: a.memberName,
      toMemberId: a.memberId,
      toMemberName: a.memberName,
    });
  });
}
export async function removeEquipmentAssignment(
  id: string,
  author: EquipmentAuthor,
  returning = false,
  amount?: number,
  expectedHeld?: number,
  expectedSize?: string,
): Promise<void> {
  const actor = await verifyAuthor(author);

  await runTransaction(requireDatabase(), async (transaction) => {
    const { assignment, data } = await readAssignment(transaction, id);

    if (!isActiveEquipmentAssignment(assignment)) {
      throw new Error('Wyposażenie zostało już usunięte z ewidencji członka.');
    }

    if (Boolean(data.stockItemId) !== returning)
      throw new Error('Wybierz właściwą operację dla tej pozycji.');
    if (returning && !Array.isArray(data.parts))
      throw new Error('Brakuje informacji o partii wydania.');
    if (
      returning &&
      ((expectedHeld !== undefined && expectedHeld !== assignment.quantity) ||
        (expectedSize !== undefined && expectedSize !== assignment.size))
    )
      throw new Error(
        'Wydanie zmieniło się. Sprawdź aktualny stan i ponów zwrot.',
      );
    const quantity = amount === undefined ? assignment.quantity : amount;
    const split = returning
      ? splitReturn(data.parts, quantity, assignment.quantity)
      : null;
    const balance = assignment.quantity - quantity;
    const movement = split
      ? await prepareMovement(
          transaction,
          data.stockItemId,
          { ...assignment, quantity },
          split.moved,
        )
      : null;
    const auditLogId = writeEquipmentAudit(
      transaction,
      actor,
      returning && balance > 0 ? 'update' : 'withdraw',
      id,
      data.itemName,
    );

    if (movement)
      recordMovement(
        transaction,
        movement,
        id,
        auditLogId,
        actor,
        { ...assignment, quantity },
        assignment.memberId,
        assignment.memberName,
        true,
      );
    transaction.update(assignmentReference(id), {
      ...(split
        ? {
            quantity: balance,
            parts: split.remaining,
            status: balance === 0 ? 'returned' : assignment.status,
          }
        : { status: 'withdrawn' }),
      ...updateMetadata(actor),
      auditLogId,
    });
  });
}

export interface EquipmentStockVariantInput {
  id?: string;
  size: string;
  condition: import('../types/equipment').EquipmentCondition;
  quantity: number;
  unit: import('../types/equipment').EquipmentUnit;
}

export interface CreateEquipmentStockInput {
  name: string;
  categoryId: string;
  description?: string;
  variant: EquipmentStockVariantInput;
  operationDate: string;
  notes?: string;
}

export interface ReceiveEquipmentStockInput {
  stockItemId: string;
  size: string;
  quantity: number;
  condition: import('../types/equipment').EquipmentCondition;
  operationDate: string;
  notes?: string;
}

function validateStockInput(
  input: CreateEquipmentStockInput | ReceiveEquipmentStockInput,
) {
  if (
    !input.operationDate ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.operationDate)
  ) {
    throw new Error('Podaj prawidłową datę operacji.');
  }
  const quantity = 'variant' in input ? input.variant.quantity : input.quantity;
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new Error('Ilość musi być dodatnią liczbą całkowitą.');
  }
}

function operationDocument(
  type: EquipmentOperationType,
  stockItemId: string,
  stockItemName: string,
  variantId: string,
  quantity: number,
  condition: import('../types/equipment').EquipmentCondition,
  operationDate: string,
  author: EquipmentAuthor,
  notes = '',
) {
  return {
    type,
    stockItemId,
    stockItemName,
    variantId,
    quantity,
    fromMemberId: null,
    fromMemberName: null,
    toMemberId: null,
    toMemberName: null,
    operationDate,
    plannedReturnDate: null,
    actualReturnDate: null,
    condition,
    notes: notes.trim(),
    auditLogId: '',
    ...creationMetadata(author),
  };
}

export async function createEquipmentStockItem(
  input: CreateEquipmentStockInput,
  author: EquipmentAuthor,
): Promise<string> {
  validateStockInput(input);
  const actor = await verifyAuthor(author);
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120)
    throw new Error('Nazwa wyposażenia musi mieć od 2 do 120 znaków.');
  if (input.categoryId && !isValidEquipmentId(input.categoryId))
    throw new Error('Wybierz prawidłową kategorię.');
  if (
    !isEquipmentUnit(input.variant.unit) ||
    !isEquipmentCondition(input.variant.condition)
  )
    throw new Error('Nieprawidłowa jednostka lub stan wyposażenia.');
  const dbInstance = requireDatabase();
  const stockRef = doc(stockCollection());
  const operationRef = doc(operationsCollection());
  const variantId = operationRef.id;
  await runTransaction(dbInstance, async (transaction) => {
    if (input.categoryId) {
      const category = await transaction.get(
        doc(categoriesCollection(), requireId(input.categoryId)),
      );
      if (!category.exists() || category.data().status === 'archived')
        throw new Error('Nieaktywna kategoria.');
    }
    transaction.set(stockRef, {
      name,
      categoryId: input.categoryId,
      description: (input.description || '').trim(),
      status: 'active',
      variants: [
        {
          id: variantId,
          size: (input.variant.size || '').trim(),
          condition: input.variant.condition,
          totalQuantity: input.variant.quantity,
          availableQuantity: input.variant.quantity,
          unit: input.variant.unit,
        },
      ],
      ...creationMetadata(actor),
    });
    transaction.set(
      operationRef,
      operationDocument(
        'receipt',
        stockRef.id,
        name,
        variantId,
        input.variant.quantity,
        input.variant.condition,
        input.operationDate,
        actor,
        input.notes,
      ),
    );
  });
  return stockRef.id;
}

export async function receiveEquipmentStock(
  input: ReceiveEquipmentStockInput,
  author: EquipmentAuthor,
): Promise<void> {
  validateStockInput(input);
  const actor = await verifyAuthor(author);
  const stockRef = doc(stockCollection(), requireId(input.stockItemId));
  const operationRef = doc(operationsCollection());

  await runTransaction(requireDatabase(), async (transaction) => {
    const snapshot = await transaction.get(stockRef);
    if (!snapshot.exists())
      throw new Error('Nie znaleziono pozycji magazynowej.');
    const data = snapshot.data();
    if (data.status !== 'active' || !Array.isArray(data.variants))
      throw new Error('Pozycja magazynowa jest nieaktywna.');
    // Each delivery is immutable. The warehouse groups deliveries by size.
    const variants = [
      ...data.variants,
      {
        id: operationRef.id,
        size: input.size.trim(),
        unit: 'piece',
        condition: input.condition,
        totalQuantity: input.quantity,
        availableQuantity: input.quantity,
      },
    ];
    transaction.update(stockRef, { variants, ...updateMetadata(actor) });
    transaction.set(
      operationRef,
      operationDocument(
        'receipt',
        input.stockItemId,
        safeString(data.name),
        operationRef.id,
        input.quantity,
        input.condition,
        input.operationDate,
        actor,
        input.notes,
      ),
    );
  });
}

export const equipmentService = {
  subscribeMembers: subscribeEquipmentMembers,
  subscribeAssignments: subscribeEquipmentAssignments,
  getMembers: getEquipmentMembers,
  getAssignments: getEquipmentAssignments,
  subscribeStock: subscribeEquipmentStock,
  subscribeCategories: subscribeEquipmentCategories,
  subscribeOperations: subscribeEquipmentOperations,
  getStock: getEquipmentStock,
  getCategories: getEquipmentCategories,
  assign: assignEquipment,
  updateAssignment: updateEquipmentAssignment,
  exchangeSize: exchangeEquipmentSize,
  removeAssignment: removeEquipmentAssignment,
  getErrorMessage: getEquipmentErrorMessage,
  createStockItem: createEquipmentStockItem,
  receiveStock: receiveEquipmentStock,
};

export default equipmentService;

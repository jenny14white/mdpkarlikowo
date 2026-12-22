import type { Timestamp } from 'firebase/firestore';

export type EquipmentMemberType = 'mdp' | 'osp' | 'osp_management';

export type EquipmentUnit = 'piece' | 'pair' | 'set';

export type EquipmentCondition =
  'new' | 'very_good' | 'good' | 'worn' | 'damaged' | 'unusable';

export type EquipmentMemberStatus =
  'active' | 'inactive' | 'pending' | 'blocked' | 'archived';

export type EquipmentExportFormat = 'pdf' | 'print' | 'xlsx' | 'csv';

export type EquipmentSortDirection = 'asc' | 'desc';

export interface EquipmentAuthor {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
}

export interface EquipmentMember {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  accountType: EquipmentMemberType;
  status: EquipmentMemberStatus;
  photoURL: string | null;
}

export type EquipmentStockStatus = 'active' | 'archived';

export type EquipmentOperationType =
  | 'receipt'
  | 'issue'
  | 'return'
  | 'exchange'
  | 'transfer'
  | 'correction'
  | 'withdrawal';

export interface EquipmentStockVariant {
  id: string;
  size: string;
  condition: EquipmentCondition;
  totalQuantity: number;
  availableQuantity: number;
  unit: EquipmentUnit;
}

export interface EquipmentStockItem extends EquipmentMetadata {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  status: EquipmentStockStatus;
  variants: EquipmentStockVariant[];
}

export interface EquipmentStockCategory extends EquipmentMetadata {
  id: string;
  name: string;
  description: string;
  status: EquipmentStockStatus;
}

export interface EquipmentOperation extends EquipmentMetadata {
  previousSize?: string;
  size?: string;
  id: string;
  type: EquipmentOperationType;
  stockItemId: string;
  stockItemName: string;
  variantId: string;
  quantity: number;
  fromMemberId: string | null;
  fromMemberName: string | null;
  toMemberId: string | null;
  toMemberName: string | null;
  operationDate: string;
  plannedReturnDate: string | null;
  actualReturnDate: string | null;
  condition: EquipmentCondition;
  notes: string;
  auditLogId: string;
}

export const EQUIPMENT_OPERATION_LABELS: Record<
  EquipmentOperationType,
  string
> = {
  receipt: 'Przyjęcie na stan',
  issue: 'Wydanie członkowi',
  return: 'Zwrot do magazynu',
  exchange: 'Wymiana wyposażenia',
  transfer: 'Przekazanie między członkami',
  correction: 'Korekta stanu',
  withdrawal: 'Wycofanie z użytkowania',
};

export interface EquipmentMetadata {
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: Timestamp | null;
}

export type EquipmentFormErrors = Record<string, string>;

export interface EquipmentValidationResult {
  valid: boolean;
  errors: EquipmentFormErrors;
}

export const EQUIPMENT_MEMBER_TYPE_LABELS: Record<EquipmentMemberType, string> =
  {
    mdp: 'MDP',
    osp: 'OSP',
    osp_management: 'OSP Zarządzający',
  };

export const EQUIPMENT_MEMBER_TYPE_COLORS: Record<EquipmentMemberType, string> =
  {
    mdp: '#fb923c',
    osp: '#60a5fa',
    osp_management: '#c084fc',
  };

export const EQUIPMENT_MEMBER_STATUS_LABELS: Record<
  EquipmentMemberStatus,
  string
> = {
  active: 'Aktywny',
  inactive: 'Nieaktywny',
  pending: 'Oczekujący',
  blocked: 'Zablokowany',
  archived: 'Zarchiwizowany',
};

export const EQUIPMENT_UNIT_LABELS: Record<EquipmentUnit, string> = {
  piece: 'Sztuka',
  pair: 'Para',
  set: 'Komplet',
};

export const EQUIPMENT_UNIT_SHORT_LABELS: Record<EquipmentUnit, string> = {
  piece: 'szt.',
  pair: 'par.',
  set: 'kpl.',
};

export const EQUIPMENT_CONDITION_LABELS: Record<EquipmentCondition, string> = {
  new: 'Nowe',
  very_good: 'Bardzo dobry',
  good: 'Dobry',
  worn: 'Ślady użytkowania',
  damaged: 'Uszkodzone',
  unusable: 'Niezdatne do użytkowania',
};

export const EQUIPMENT_CONDITION_COLORS: Record<EquipmentCondition, string> = {
  new: '#22c55e',
  very_good: '#4ade80',
  good: '#60a5fa',
  worn: '#f59e0b',
  damaged: '#f97316',
  unusable: '#ef4444',
};

function createOptions<T extends string>(
  labels: Record<T, string>,
): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({
    value,
    label: labels[value],
  }));
}

export const EQUIPMENT_UNIT_OPTIONS = createOptions(EQUIPMENT_UNIT_LABELS);

export const EQUIPMENT_CONDITION_OPTIONS = createOptions(
  EQUIPMENT_CONDITION_LABELS,
);

export const EQUIPMENT_MEMBER_TYPE_OPTIONS = [
  { value: 'all', label: 'Wszystkie grupy' },
  ...createOptions(EQUIPMENT_MEMBER_TYPE_LABELS),
];

export const EQUIPMENT_MEMBER_STATUS_OPTIONS = [
  { value: 'all', label: 'Wszystkie statusy' },
  ...createOptions(EQUIPMENT_MEMBER_STATUS_LABELS),
];

export const EQUIPMENT_POSSESSION_OPTIONS = [
  { value: 'all', label: 'Wszyscy członkowie' },
  { value: 'has', label: 'Posiadają wyposażenie' },
  { value: 'missing', label: 'Nie posiadają wyposażenia' },
];

export const EQUIPMENT_PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10' },
  { value: '20', label: '20' },
  { value: '50', label: '50' },
  { value: '100', label: '100' },
];

export function isEquipmentMemberType(
  value: unknown,
): value is EquipmentMemberType {
  return value === 'mdp' || value === 'osp' || value === 'osp_management';
}

export function isEquipmentMemberStatus(
  value: unknown,
): value is EquipmentMemberStatus {
  return (
    value === 'active' ||
    value === 'inactive' ||
    value === 'pending' ||
    value === 'blocked' ||
    value === 'archived'
  );
}

export function isEquipmentUnit(value: unknown): value is EquipmentUnit {
  return value === 'piece' || value === 'pair' || value === 'set';
}

export function isEquipmentCondition(
  value: unknown,
): value is EquipmentCondition {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(EQUIPMENT_CONDITION_LABELS, value)
  );
}

export function isValidEquipmentId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    value === value.trim() &&
    !value.includes('/') &&
    value !== '.' &&
    value !== '..'
  );
}

export function isValidEquipmentQuantity(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= EQUIPMENT_LIMITS.quantity
  );
}

export function getEquipmentDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value;

  const month = parts.find((part) => part.type === 'month')?.value;

  const day = parts.find((part) => part.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

export function isValidEquipmentDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (year < 1900 || year > 2099) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function formatEquipmentDate(value: string | null | undefined): string {
  if (!isValidEquipmentDate(value)) {
    return '—';
  }

  const [year, month, day] = value.split('-');

  return `${day}.${month}.${year}`;
}

export function formatEquipmentTimestamp(
  value: Timestamp | null | undefined,
): string {
  if (!value || typeof value.toDate !== 'function') {
    return '—';
  }

  const date = value.toDate();

  if (!Number.isFinite(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function normalizeEquipmentSearch(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .toLocaleLowerCase('pl-PL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesEquipmentSearch(
  search: string,
  ...values: unknown[]
): boolean {
  const normalized = normalizeEquipmentSearch(search);

  if (!normalized) {
    return true;
  }

  const target = values.map(normalizeEquipmentSearch).join(' ');

  return normalized.split(' ').every((part) => target.includes(part));
}

export function formatEquipmentQuantity(
  quantity: number,
  unit: EquipmentUnit = 'piece',
): string {
  return `${quantity.toLocaleString('pl-PL')} ${
    EQUIPMENT_UNIT_SHORT_LABELS[unit]
  }`;
}

export function getEquipmentMemberName(member: EquipmentMember): string {
  return `${member.firstName} ${member.lastName}`.trim() || member.displayName;
}

export function getEquipmentMemberInitials(member: EquipmentMember): string {
  return (
    `${member.firstName.charAt(0)}${member.lastName.charAt(
      0,
    )}`.toLocaleUpperCase('pl-PL') || '?'
  );
}

export function isDamagedEquipmentCondition(
  condition: EquipmentCondition,
): boolean {
  return condition === 'damaged' || condition === 'unusable';
}

export function sortEquipmentMembers(
  members: readonly EquipmentMember[],
): EquipmentMember[] {
  return [...members].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, 'pl') ||
      a.firstName.localeCompare(b.firstName, 'pl') ||
      a.id.localeCompare(b.id),
  );
}

export function sortEquipmentAssignments(
  assignments: readonly EquipmentAssignment[],
): EquipmentAssignment[] {
  return [...assignments].sort(
    (a, b) =>
      b.issueDate.localeCompare(a.issueDate) ||
      a.itemName.localeCompare(b.itemName, 'pl') ||
      a.id.localeCompare(b.id),
  );
}

export function createEquipmentValidationResult(
  errors: EquipmentFormErrors,
): EquipmentValidationResult {
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function getEquipmentValidationMessage(
  result: EquipmentValidationResult,
): string {
  return Object.values(result.errors)[0] || 'Sprawdź poprawność formularza.';
}

export type EquipmentTab = 'members' | 'add' | 'edit';
export type EquipmentPanelMode =
  'none' | 'member' | 'assign' | 'editAssignment';
export type EquipmentPossessionFilter = 'all' | 'has' | 'missing';
export type EquipmentMatchMode = 'all' | 'any';
export type EquipmentExportScope = 'members' | 'member';
export type EquipmentAssignmentStatus =
  | 'assigned'
  | 'pending_return'
  | 'returned'
  | 'transferred'
  | 'lost'
  | 'retained'
  | 'withdrawn';

export interface EquipmentAssignment extends EquipmentMetadata {
  stockItemId?: string;
  id: string;
  memberId: string;
  memberFirstName: string;
  memberLastName: string;
  memberName: string;
  memberAccountType: EquipmentMemberType;
  itemName: string;
  size: string;
  unit: EquipmentUnit;
  quantity: number;
  condition: EquipmentCondition;
  status: EquipmentAssignmentStatus;
  issueDate: string;
  notes: string;
}

export type EquipmentAssignmentDocument = Omit<EquipmentAssignment, 'id'>;

export interface EquipmentAssignFormValues {
  stockItemId?: string;
  memberId: string;
  itemName: string;
  size: string;
  unit: EquipmentUnit;
  quantity: number;
  condition: EquipmentCondition;
  issueDate: string;
  notes: string;
}

export type EquipmentEditAssignmentValues = Omit<
  EquipmentAssignFormValues,
  'memberId' | 'stockItemId'
>;

export interface EquipmentMemberFilters {
  search: string;
  accountType: 'all' | EquipmentMemberType;
  status: 'all' | EquipmentMemberStatus;
  itemNames: string[];
  matchMode: EquipmentMatchMode;
  possession: EquipmentPossessionFilter;
  condition: 'all' | EquipmentCondition;
}

export interface EquipmentExportOptions {
  format: EquipmentExportFormat;
  scope: EquipmentExportScope;
  title: string;
  memberId: string;
  includeSize: boolean;
  includeCondition: boolean;
  includeQuantity: boolean;
  includeDate: boolean;
  includeNotes: boolean;
  includeSignature: boolean;
}

export const EQUIPMENT_COLLECTIONS = {
  assignments: 'equipmentAssignments',
  stock: 'equipmentStock',
  categories: 'equipmentCategories',
  operations: 'equipmentOperations',
} as const;
export const EQUIPMENT_LIMITS = {
  name: 120,
  size: 40,
  notes: 2000,
  quantity: 100000,
} as const;
export const EQUIPMENT_TABS: { value: EquipmentTab; label: string }[] = [
  { value: 'members', label: 'Sprawdź wyposażenie członków' },
  { value: 'add', label: 'Dodaj wyposażenie' },
  { value: 'edit', label: 'Edytuj wyposażenie' },
];

export const DEFAULT_EQUIPMENT_MEMBER_FILTERS: EquipmentMemberFilters = {
  search: '',
  accountType: 'all',
  status: 'all',
  itemNames: [],
  matchMode: 'all',
  possession: 'all',
  condition: 'all',
};

export const DEFAULT_EQUIPMENT_EXPORT_OPTIONS: EquipmentExportOptions = {
  format: 'pdf',
  scope: 'members',
  title: 'Ewidencja wyposażenia',
  memberId: '',
  includeSize: true,
  includeCondition: true,
  includeQuantity: true,
  includeDate: true,
  includeNotes: true,
  includeSignature: true,
};

export function createEquipmentMemberFilters(): EquipmentMemberFilters {
  return { ...DEFAULT_EQUIPMENT_MEMBER_FILTERS, itemNames: [] };
}

export function createEquipmentExportOptions(): EquipmentExportOptions {
  return { ...DEFAULT_EQUIPMENT_EXPORT_OPTIONS };
}

export function isEquipmentTab(value: unknown): value is EquipmentTab {
  return EQUIPMENT_TABS.some((tab) => tab.value === value);
}

export function isActiveEquipmentAssignment(
  assignment: EquipmentAssignment,
): boolean {
  return (
    assignment.quantity > 0 &&
    (assignment.status === 'assigned' || assignment.status === 'pending_return')
  );
}

export function createEquipmentAssignForm(
  memberId = '',
  itemName = '',
): EquipmentAssignFormValues {
  return {
    memberId,
    itemName,
    size: '',
    unit: 'piece',
    quantity: 1,
    condition: 'good',
    issueDate: getEquipmentDate(),
    notes: '',
  };
}

export function equipmentAssignmentToForm(
  assignment: EquipmentAssignment,
): EquipmentEditAssignmentValues {
  const { itemName, size, unit, quantity, condition, issueDate, notes } =
    assignment;
  return { itemName, size, unit, quantity, condition, issueDate, notes };
}

export function getEquipmentMemberAssignments(
  memberId: string,
  assignments: readonly EquipmentAssignment[],
  activeOnly = true,
): EquipmentAssignment[] {
  return sortEquipmentAssignments(
    assignments.filter(
      (a) =>
        a.memberId === memberId &&
        (!activeOnly || isActiveEquipmentAssignment(a)),
    ),
  );
}

export function getEquipmentItemNames(
  assignments: readonly EquipmentAssignment[],
): string[] {
  const names = new Map<string, string>();
  for (const assignment of assignments) {
    if (!isActiveEquipmentAssignment(assignment)) continue;
    const name = assignment.itemName.trim();
    const key = normalizeEquipmentSearch(name);
    if (key && !names.has(key)) names.set(key, name);
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'pl'));
}

export function filterEquipmentMembers(
  members: readonly EquipmentMember[],
  assignments: readonly EquipmentAssignment[],
  filters: EquipmentMemberFilters = DEFAULT_EQUIPMENT_MEMBER_FILTERS,
): EquipmentMember[] {
  const grouped = new Map<string, EquipmentAssignment[]>();
  for (const assignment of assignments) {
    if (!isActiveEquipmentAssignment(assignment)) continue;
    const entries = grouped.get(assignment.memberId) ?? [];
    entries.push(assignment);
    grouped.set(assignment.memberId, entries);
  }
  const selected = [
    ...new Set(filters.itemNames.map(normalizeEquipmentSearch).filter(Boolean)),
  ];
  return sortEquipmentMembers(
    members.filter((member) => {
      if (
        filters.accountType !== 'all' &&
        member.accountType !== filters.accountType
      )
        return false;
      if (filters.status !== 'all' && member.status !== filters.status)
        return false;
      if (
        !matchesEquipmentSearch(
          filters.search,
          member.firstName,
          member.lastName,
          member.displayName,
          EQUIPMENT_MEMBER_TYPE_LABELS[member.accountType],
        )
      )
        return false;
      const entries = (grouped.get(member.id) ?? []).filter(
        (a) => filters.condition === 'all' || a.condition === filters.condition,
      );
      const owned = new Set(
        entries.map((a) => normalizeEquipmentSearch(a.itemName)),
      );
      const matches =
        selected.length === 0
          ? entries.length > 0
          : filters.matchMode === 'all'
            ? selected.every((name) => owned.has(name))
            : selected.some((name) => owned.has(name));
      return (
        filters.possession === 'all' ||
        (filters.possession === 'has' ? matches : !matches)
      );
    }),
  );
}

export function hasEquipmentMemberFilters(
  filters: EquipmentMemberFilters,
): boolean {
  return Boolean(
    filters.search.trim() ||
    filters.accountType !== 'all' ||
    filters.status !== 'all' ||
    filters.itemNames.length ||
    filters.matchMode !== 'all' ||
    filters.possession !== 'all' ||
    filters.condition !== 'all',
  );
}

export function validateEquipmentEditAssignmentForm(
  values: EquipmentEditAssignmentValues,
): EquipmentValidationResult {
  const errors: EquipmentFormErrors = {};
  const name = values.itemName.trim();
  if (name.length < 2 || name.length > EQUIPMENT_LIMITS.name)
    errors.itemName = 'Podaj nazwę wyposażenia od 2 do 120 znaków.';
  if (values.size.trim().length > EQUIPMENT_LIMITS.size)
    errors.size = 'Rozmiar może zawierać maksymalnie 40 znaków.';
  if (!isEquipmentUnit(values.unit)) errors.unit = 'Wybierz jednostkę miary.';
  if (!isValidEquipmentQuantity(values.quantity))
    errors.quantity = 'Podaj dodatnią, całkowitą ilość wyposażenia.';
  if (!isEquipmentCondition(values.condition))
    errors.condition = 'Wybierz stan techniczny wyposażenia.';
  if (
    !isValidEquipmentDate(values.issueDate) ||
    values.issueDate > getEquipmentDate()
  )
    errors.issueDate = 'Podaj prawidłową datę wydania.';
  if (values.notes.length > EQUIPMENT_LIMITS.notes)
    errors.notes = 'Uwagi mogą zawierać maksymalnie 2000 znaków.';
  return createEquipmentValidationResult(errors);
}

export function validateEquipmentAssignForm(
  values: EquipmentAssignFormValues,
  members: readonly EquipmentMember[],
): EquipmentValidationResult {
  const errors = { ...validateEquipmentEditAssignmentForm(values).errors };
  if (
    !isValidEquipmentId(values.memberId) ||
    !members.some(
      (member) => member.id === values.memberId && member.status === 'active',
    )
  )
    errors.memberId = 'Wybierz aktywnego członka jednostki.';
  return createEquipmentValidationResult(errors);
}

export function stockSize(value: string) {
  const size = value.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pl');
  return !size ||
    ['NIEZNANY', 'BRAK', 'ROZMIAR NIEZNANY', '-', '—'].includes(size)
    ? 'Nieznany'
    : size;
}

export function warehouseRows(items: EquipmentStockItem[]) {
  const rows = new Map<
    string,
    { id: string; name: string; total: number; sizes: Map<string, number> }
  >();
  for (const item of items) {
    if (item.status !== 'active') continue;
    const name = item.name.trim().replace(/\s+/g, ' ');
    const key = name.toLocaleLowerCase('pl');
    const row = rows.get(key) ?? {
      id: item.id,
      name,
      total: 0,
      sizes: new Map<string, number>(),
    };
    for (const variant of item.variants) {
      if (variant.unit !== 'piece') continue;
      const size = stockSize(variant.size);
      row.total += variant.availableQuantity;
      row.sizes.set(
        size,
        (row.sizes.get(size) ?? 0) + variant.availableQuantity,
      );
    }
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

// A receipt appends a batch. Its index and ID stay stable across later receipts.
export type StockPart = { index: number; id: string; count: number };
export function planIssue(
  variants: EquipmentStockVariant[],
  size: string,
  quantity: number,
) {
  const parts: StockPart[] = [];
  let left = quantity;
  const candidates = variants
    .map((v, index) => ({ v, index }))
    .filter(
      ({ v }) =>
        v.unit === 'piece' &&
        stockSize(v.size) === size &&
        v.availableQuantity > 0,
    )
    .sort((a, b) => b.v.availableQuantity - a.v.availableQuantity);
  for (const { v, index } of candidates) {
    if (!left) break;
    const count = Math.min(left, v.availableQuantity);
    parts.push({ index, id: v.id, count });
    left -= count;
  }
  if (left)
    throw new Error(
      'Brak wystarczającej liczby sztuk w tym rozmiarze. Sprawdź aktualny stan.',
    );
  if (parts.length > 4)
    throw new Error(
      'Podziel wydanie na mniejsze pozycje. Jedno wydanie może obejmować cztery dostawy, czyli teraz maksymalnie ' +
        parts.slice(0, 4).reduce((n, p) => n + p.count, 0) +
        ' szt.',
    );
  return parts.sort((a, b) => a.index - b.index);
}

// Keep the exact batch references for both sides of a partial return.
export function splitReturn(
  parts: StockPart[],
  quantity: number,
  held: number,
) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > held)
    throw new Error('Podaj całkowitą liczbę sztuk od 1 do ' + held + '.');
  const moved: StockPart[] = [],
    remaining: StockPart[] = [];
  let left = quantity;
  for (const part of parts) {
    const count = Math.min(left, part.count);
    if (count) moved.push({ ...part, count });
    if (count < part.count)
      remaining.push({ ...part, count: part.count - count });
    left -= count;
  }
  if (left || remaining.reduce((n, p) => n + p.count, 0) !== held - quantity)
    throw new Error('Niezgodność liczby sztuk w partiach wydania.');
  return { moved, remaining };
}

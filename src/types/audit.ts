import type { Timestamp } from 'firebase/firestore';

export const AUDIT_COLLECTION = 'auditLogs';

export const AUDIT_MODULE_LABELS = {
  system: 'System',
  events: 'Wydarzenia',
  attendance: 'Obecności',
  members: 'Członkowie',
  equipment: 'Wyposażenie',
  files: 'Pliki',
  users: 'Użytkownicy',
  permissions: 'Uprawnienia',
  settings: 'Ustawienia',
} as const;

export const AUDIT_ACTION_LABELS = {
  create: 'Dodawanie',
  update: 'Edycja',
  delete: 'Usuwanie',
  publish: 'Publikowanie',
  cancel: 'Odwołanie',
  withdraw: 'Wycofanie',
  export: 'Eksport',
  download: 'Pobieranie',
  login: 'Logowanie',
  logout: 'Wylogowanie',
  activate: 'Aktywacja',
  block: 'Blokowanie',
  archive: 'Archiwizacja',
  receipt: 'Przyjęcie do magazynu',
  issue: 'Wydanie z magazynu',
  return: 'Zwrot do magazynu',
  exchange: 'Wymiana wyposażenia',
  transfer: 'Przekazanie wyposażenia',
  adjustment: 'Korekta stanu magazynowego',
} as const;

export type AuditModule = keyof typeof AUDIT_MODULE_LABELS;
export type AuditAction = keyof typeof AUDIT_ACTION_LABELS;

export interface AuditLog {
  id: string;
  module: AuditModule;
  action: AuditAction;
  actorId: string;
  actorName: string;
  targetId: string | null;
  targetName: string | null;
  description: string;
  createdAt: Timestamp;
}

export interface AuditFilters {
  search: string;
  module: AuditModule | 'all';
  action: AuditAction | 'all';
  dateFrom: string;
  dateTo: string;
}

export const DEFAULT_AUDIT_FILTERS: AuditFilters = {
  search: '',
  module: 'all',
  action: 'all',
  dateFrom: '',
  dateTo: '',
};

export function isAuditModule(value: unknown): value is AuditModule {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(AUDIT_MODULE_LABELS, value)
  );
}

export function isAuditAction(value: unknown): value is AuditAction {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(AUDIT_ACTION_LABELS, value)
  );
}

export function formatAuditDate(value: Timestamp): string {
  return value.toDate().toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
    dateStyle: 'short',
    timeStyle: 'medium',
  });
}

export function filterAuditLogs(
  logs: readonly AuditLog[],
  filters: AuditFilters
): AuditLog[] {
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase('pl-PL')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ł/g, 'l');
  const terms = normalize(filters.search.trim()).split(/\s+/).filter(Boolean);
  return logs.filter((log) => {
    const date = log.createdAt
      .toDate()
      .toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
    const text = normalize(
      [
        log.actorName,
        log.description,
        log.targetName ?? '',
        AUDIT_MODULE_LABELS[log.module],
        AUDIT_ACTION_LABELS[log.action],
        formatAuditDate(log.createdAt),
      ].join(' ')
    );
    return (
      (filters.module === 'all' || log.module === filters.module) &&
      (filters.action === 'all' || log.action === filters.action) &&
      (!filters.dateFrom || date >= filters.dateFrom) &&
      (!filters.dateTo || date <= filters.dateTo) &&
      terms.every((term) => text.includes(term))
    );
  });
}

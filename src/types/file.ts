export const FILE_COLLECTION = 'fileEntries';

export const FILE_LIMITS = {
  name: 180,
  description: 1000,
  fileBytes: 10 * 1024 * 1024,
  depth: 8,
  audienceUsers: 100,
  audienceRoles: 30,
  pageSize: 50,
} as const;

export const FILE_PERMISSIONS = {
  view: 'files.view',
  upload: 'files.upload',
  download: 'files.download',
  create: 'files.create',
  edit: 'files.edit',
  delete: 'files.delete',
  deletePermanent: 'files.deletePermanent',
  move: 'files.move',
  share: 'files.share',
  rename: 'files.rename',
  preview: 'files.preview',
  manageAll: 'files.manageAll',
} as const;

export type FileScope = 'system' | 'youth';

export const YOUTH_FILE_PERMISSIONS = {
  view: 'youth.files.view',
  preview: 'youth.files.preview',
  download: 'youth.files.download',
  upload: 'youth.files.upload',
  create: 'youth.files.create',
  edit: 'youth.files.edit',
  rename: 'youth.files.rename',
  move: 'youth.files.move',
  share: 'youth.files.share',
  delete: 'youth.files.delete',
  deletePermanent: 'youth.files.deletePermanent',
} as const;

export const FILE_GROUP_LABELS = {
  mdp: 'MDP',
  osp: 'OSP',
  osp_management: 'OSP Zarządzający',
} as const;

export const FILE_CONTENT_TYPES = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  zip: 'application/zip',
} as const;

export type FileGroup = keyof typeof FILE_GROUP_LABELS;
export type FileExtension = keyof typeof FILE_CONTENT_TYPES;
export type FileEntryKind = 'folder' | 'file';
export type FileEntryStatus = 'active' | 'trashed';
export type FileAccessMode = 'inherit' | 'restricted';

export const FILE_ACCEPT = Object.keys(FILE_CONTENT_TYPES)
  .map((extension) => '.' + extension)
  .join(',');

export interface FileAccess {
  mode: FileAccessMode;
  wholeUnit: boolean;
  accountTypes: FileGroup[];
  userIds: string[];
  roleIds: string[];
}

export interface FileCapabilities {
  canView: boolean;
  canPreview: boolean;
  canDownload: boolean;
  canRename: boolean;
  canEdit: boolean;
  canMove: boolean;
  canShare: boolean;
  canTrash: boolean;
  canRestore: boolean;
  canCreateFolder: boolean;
  canUpload: boolean;
}

interface FileEntryBase {
  id: string;
  parentId: string | null;
  name: string;
  description: string;
  access: FileAccess | null;
  status: FileEntryStatus;
  createdBy: string;
  createdByName: string;
  createdAt: number;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: number | null;
  trashedBy: string | null;
  trashedAt: number | null;
  capabilities: FileCapabilities;
}

export interface FileFolder extends FileEntryBase {
  kind: 'folder';
}

export interface FileDocument extends FileEntryBase {
  kind: 'file';
  extension: FileExtension;
  contentType: string;
  size: number;
}

export type FileEntry = FileFolder | FileDocument;

export interface FileBreadcrumb {
  id: string;
  name: string;
}

export interface FileListing {
  folder: FileFolder | null;
  breadcrumbs: FileBreadcrumb[];
  items: FileEntry[];
  nextCursor: string | null;
  canCreateFolder: boolean;
  canUpload: boolean;
  canViewTrash: boolean;
}

export interface FileListOptions {
  parentId?: string | null;
  trash?: boolean;
  cursor?: string | null;
}

export interface FileFolderInput {
  parentId: string | null;
  name: string;
  description: string;
  access: FileAccess;
}

export interface FileUploadInput {
  parentId: string | null;
  description: string;
  access: FileAccess;
}

export interface FileEditInput {
  name?: string;
  description?: string;
}

export interface FileAudienceUser {
  id: string;
  displayName: string;
  accountType: FileGroup;
}

export interface FileAudienceRole {
  id: string;
  name: string;
}

export interface FileAccessOptions {
  users: FileAudienceUser[];
  roles: FileAudienceRole[];
}

export interface FileLink {
  url: string;
  expiresAt: number;
}

export interface FileStorageUsage {
  usedBytes: number;
  limitBytes: number;
  freeBytes: number;
  percent: number;
  fileCount: number;
  folderCount: number;
  trashBytes: number;
  untrackedBytes: number;
  updatedAt: number;
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unit = 0;

  while (size >= 1000 && unit < units.length - 1) {
    size /= 1000;
    unit++;
  }

  return (
    new Intl.NumberFormat('pl-PL', {
      maximumFractionDigits: unit === 0 ? 0 : 2,
    }).format(size) +
    ' ' +
    units[unit]
  );
}

export interface FileUploadProgress {
  loaded: number;
  total: number;
  percent: number;
}

export function defaultFileAccess(parentId: string | null): FileAccess {
  return {
    mode: parentId === null ? 'restricted' : 'inherit',
    wholeUnit: false,
    accountTypes: [],
    userIds: [],
    roleIds: [],
  };
}

export function isFileId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    value === value.trim() &&
    value !== '.' &&
    value !== '..' &&
    !/[\/\\\u0000-\u001f\u007f]/.test(value)
  );
}

export function requireFileId(value: unknown): string {
  if (!isFileId(value)) {
    throw new Error('Nieprawidłowy identyfikator pliku lub folderu.');
  }

  return value;
}

export function normalizeFileName(value: string): string {
  if (typeof value !== 'string') {
    throw new Error('Podaj nazwę.');
  }

  const name = value.trim().normalize('NFC');

  if (
    !name ||
    name.length > FILE_LIMITS.name ||
    name === '.' ||
    name === '..' ||
    /[<>:"\/\\|?*\u0000-\u001f\u007f]/.test(name) ||
    name.endsWith('.')
  ) {
    throw new Error('Podaj prawidłową nazwę (maksymalnie 180 znaków).');
  }

  return name;
}

export function normalizeFileDescription(value: string): string {
  if (
    typeof value !== 'string' ||
    value.trim().length > FILE_LIMITS.description
  ) {
    throw new Error('Opis może zawierać maksymalnie 1000 znaków.');
  }

  return value.trim();
}

export function normalizeFileAccess(
  value: FileAccess,
  parentId?: string | null
): FileAccess {
  if (
    !value ||
    (value.mode !== 'restricted' && value.mode !== 'inherit') ||
    typeof value.wholeUnit !== 'boolean' ||
    !Array.isArray(value.accountTypes) ||
    !Array.isArray(value.userIds) ||
    !Array.isArray(value.roleIds) ||
    !value.accountTypes.every((group) =>
      Object.prototype.hasOwnProperty.call(FILE_GROUP_LABELS, group)
    ) ||
    !value.userIds.every(isFileId) ||
    !value.roleIds.every(isFileId) ||
    value.userIds.length > FILE_LIMITS.audienceUsers ||
    value.roleIds.length > FILE_LIMITS.audienceRoles
  ) {
    throw new Error('Nieprawidłowe ustawienia dostępu.');
  }

  if (value.mode === 'inherit') {
    if (parentId === null) {
      throw new Error('Folder główny wymaga własnych ustawień dostępu.');
    }

    return {
      mode: 'inherit',
      wholeUnit: false,
      accountTypes: [],
      userIds: [],
      roleIds: [],
    };
  }

  return {
    mode: 'restricted',
    wholeUnit: value.wholeUnit,
    accountTypes: value.wholeUnit ? [] : [...new Set(value.accountTypes)],
    userIds: value.wholeUnit ? [] : [...new Set(value.userIds)],
    roleIds: value.wholeUnit ? [] : [...new Set(value.roleIds)],
  };
}

export function getFileExtension(name: string): FileExtension | null {
  const index = name.lastIndexOf('.');
  const extension = index > 0 ? name.slice(index + 1).toLowerCase() : '';

  return Object.prototype.hasOwnProperty.call(FILE_CONTENT_TYPES, extension)
    ? (extension as FileExtension)
    : null;
}

export function validateUploadFile(file: File) {
  const name = normalizeFileName(file.name);
  const extension = getFileExtension(name);

  if (!extension) {
    throw new Error('Ten format pliku nie jest obsługiwany.');
  }

  if (!Number.isSafeInteger(file.size) || file.size <= 0) {
    throw new Error('Nie można przesłać pustego pliku.');
  }

  if (file.size > FILE_LIMITS.fileBytes) {
    throw new Error('Maksymalny rozmiar pojedynczego pliku wynosi 10 MB.');
  }

  return { name, extension, contentType: FILE_CONTENT_TYPES[extension] };
}

export function isPreviewableFile(entry: FileEntry): entry is FileDocument {
  return (
    entry.kind === 'file' &&
    ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif'].includes(entry.extension) &&
    entry.contentType === FILE_CONTENT_TYPES[entry.extension]
  );
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return bytes + ' B';

  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unit = 0;

  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit++;
  }

  return (
    new Intl.NumberFormat('pl-PL', {
      maximumFractionDigits: 1,
    }).format(size) +
    ' ' +
    units[unit]
  );
}

export function formatFileDate(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';

  return new Date(value).toLocaleString('pl-PL', {
    timeZone: 'Europe/Warsaw',
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function sortFileEntries(entries: FileEntry[]): FileEntry[] {
  return [...entries].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;

    return (
      a.name.localeCompare(b.name, 'pl', {
        numeric: true,
        sensitivity: 'base',
      }) || a.id.localeCompare(b.id)
    );
  });
}

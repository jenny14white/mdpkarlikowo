import { auth } from '../lib/firebase';
import {
  requireFileId,
  normalizeFileName,
  normalizeFileDescription,
  normalizeFileAccess,
  validateUploadFile,
  type FileAccess,
  type FileAccessOptions,
  type FileDocument,
  type FileEditInput,
  type FileEntry,
  type FileFolder,
  type FileFolderInput,
  type FileLink,
  type FileListing,
  type FileListOptions,
  type FileStorageUsage,
  type FileUploadInput,
  type FileUploadProgress,
} from '../types/file';

type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code?: string; message?: string } };

export class FilesServiceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'FilesServiceError';
    this.code = code;
  }
}

function getEndpoint(): string {
  const raw = import.meta.env.VITE_FILES_API_URL?.trim();

  if (!raw) {
    throw new FilesServiceError(
      'not-configured',
      'Magazyn plików nie został jeszcze skonfigurowany.'
    );
  }

  try {
    const url = new URL(raw);

    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error();
    }

    return url.toString();
  } catch {
    throw new FilesServiceError(
      'not-configured',
      'Nieprawidłowy adres magazynu plików.'
    );
  }
}

function assertSession(uid: string): void {
  if (auth?.currentUser?.uid !== uid || !auth.currentUser.emailVerified) {
    throw new FilesServiceError(
      'unauthenticated',
      'Sesja użytkownika została zmieniona.'
    );
  }
}

async function requireSession() {
  const user = auth?.currentUser;

  if (!user || !user.emailVerified) {
    throw new FilesServiceError(
      'unauthenticated',
      'Zaloguj się na zweryfikowane konto.'
    );
  }

  const token = await user.getIdToken();
  assertSession(user.uid);

  return { uid: user.uid, token };
}

function statusError(status: number): FilesServiceError {
  switch (status) {
    case 401:
      return new FilesServiceError(
        'unauthenticated',
        'Sesja wygasła. Zaloguj się ponownie.'
      );
    case 403:
      return new FilesServiceError(
        'permission-denied',
        'Nie masz uprawnień do tej operacji.'
      );
    case 404:
      return new FilesServiceError(
        'not-found',
        'Nie znaleziono pliku lub folderu.'
      );
    case 409:
      return new FilesServiceError(
        'conflict',
        'Dane zostały zmienione. Odśwież listę plików.'
      );
    case 413:
      return new FilesServiceError('file-too-large', 'Plik jest zbyt duży.');
    case 429:
      return new FilesServiceError(
        'resource-exhausted',
        'Przekroczono limit operacji. Spróbuj później.'
      );
    default:
      return new FilesServiceError(
        'unavailable',
        'Nie udało się wykonać operacji na plikach.'
      );
  }
}

function parseResponse<T>(body: unknown, status: number): T {
  if (body && typeof body === 'object' && 'ok' in body) {
    const response = body as ApiResponse<T>;

    if (
      response.ok === true &&
      status >= 200 &&
      status < 300 &&
      'data' in response
    ) {
      return response.data;
    }

    if (response.ok === false && response.error) {
      const code =
        typeof response.error.code === 'string'
          ? response.error.code
          : 'unknown';
      const message =
        typeof response.error.message === 'string'
          ? response.error.message.trim()
          : '';

      throw new FilesServiceError(code, message || statusError(status).message);
    }
  }

  throw statusError(status);
}

function normalizeParent(id: string | null): string | null {
  return id === null ? null : requireFileId(id);
}

export function getFilesErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') {
    return 'Operacja została anulowana.';
  }

  if (error instanceof FilesServiceError || error instanceof Error) {
    return error.message || 'Nie udało się wykonać operacji.';
  }

  return 'Wystąpił nieoczekiwany błąd.';
}

export type FilesScope = 'system' | 'youth';

export function createFilesService(scope: FilesScope = 'system') {
  if (scope !== 'system' && scope !== 'youth') {
    throw new FilesServiceError(
      'invalid-scope',
      'Nieprawidłowy zakres magazynu plików.'
    );
  }

  async function request<T>(
    action: string,
    values: Record<string, unknown> = {},
    signal?: AbortSignal
  ): Promise<T> {
    const endpoint = getEndpoint();
    const { uid, token } = await requireSession();

    let response: Response;

    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ ...values, action, scope }),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal,
      });
    } catch (error) {
      if (
        signal?.aborted ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
        throw new DOMException('Operacja została anulowana.', 'AbortError');
      }

      throw new FilesServiceError(
        'unavailable',
        'Brak połączenia z magazynem plików.'
      );
    }

    const body: unknown = await response.json().catch(() => null);
    assertSession(uid);

    return parseResponse<T>(body, response.status);
  }

  async function getStorageUsage(
    signal?: AbortSignal
  ): Promise<FileStorageUsage> {
    const result = await request<FileStorageUsage>('storageUsage', {}, signal);

    const isNonNegativeInteger = (value: unknown): value is number =>
      typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

    if (
      !result ||
      !isNonNegativeInteger(result.usedBytes) ||
      !isNonNegativeInteger(result.limitBytes) ||
      result.limitBytes === 0 ||
      !isNonNegativeInteger(result.freeBytes) ||
      !Number.isFinite(result.percent) ||
      result.percent < 0 ||
      !isNonNegativeInteger(result.fileCount) ||
      !isNonNegativeInteger(result.folderCount) ||
      !isNonNegativeInteger(result.trashBytes) ||
      !isNonNegativeInteger(result.untrackedBytes) ||
      !isNonNegativeInteger(result.updatedAt) ||
      result.updatedAt === 0 ||
      result.trashBytes + result.untrackedBytes > result.usedBytes ||
      result.freeBytes !== Math.max(0, result.limitBytes - result.usedBytes)
    ) {
      throw new FilesServiceError(
        'invalid-response',
        'Nieprawidłowe dane o zużyciu przestrzeni magazynu.'
      );
    }

    return result;
  }

  function listFiles(
    options: FileListOptions = {},
    signal?: AbortSignal
  ): Promise<FileListing> {
    return request<FileListing>(
      'list',
      {
        parentId: normalizeParent(options.parentId ?? null),
        trash: options.trash === true,
        cursor: options.cursor ?? null,
      },
      signal
    );
  }

  function getFileEntry(id: string, signal?: AbortSignal): Promise<FileEntry> {
    return request<FileEntry>('get', { id: requireFileId(id) }, signal);
  }

  function createFileFolder(input: FileFolderInput): Promise<FileFolder> {
    const parentId = normalizeParent(input.parentId);

    return request<FileFolder>('createFolder', {
      parentId,
      name: normalizeFileName(input.name),
      description: normalizeFileDescription(input.description),
      access: normalizeFileAccess(input.access, parentId),
    });
  }

  function updateFileEntry(
    id: string,
    input: FileEditInput
  ): Promise<FileEntry> {
    const changes: FileEditInput = {};

    if (input.name !== undefined) changes.name = normalizeFileName(input.name);
    if (input.description !== undefined) {
      changes.description = normalizeFileDescription(input.description);
    }

    if (!Object.keys(changes).length) {
      return Promise.reject(new Error('Nie wprowadzono żadnych zmian.'));
    }

    return request<FileEntry>('update', { id: requireFileId(id), changes });
  }

  function moveFileEntry(
    id: string,
    parentId: string | null
  ): Promise<FileEntry> {
    const entryId = requireFileId(id);
    const destination = normalizeParent(parentId);

    if (entryId === destination) {
      return Promise.reject(
        new Error('Nie można przenieść folderu do niego samego.')
      );
    }

    return request<FileEntry>('move', { id: entryId, parentId: destination });
  }

  function updateFileAccess(
    id: string,
    access: FileAccess
  ): Promise<FileEntry> {
    return request<FileEntry>('share', {
      id: requireFileId(id),
      access: normalizeFileAccess(access),
    });
  }

  function getFileAccessOptions(
    signal?: AbortSignal
  ): Promise<FileAccessOptions> {
    return request<FileAccessOptions>('accessOptions', {}, signal);
  }

  function trashFileEntry(id: string): Promise<void> {
    return request<void>('trash', { id: requireFileId(id) });
  }

  function restoreFileEntry(id: string): Promise<FileEntry> {
    return request<FileEntry>('restore', { id: requireFileId(id) });
  }

  async function deleteFilePermanently(id: string): Promise<void> {
    await request<null>('deletePermanent', {
      id: requireFileId(id),
      confirm: true,
    });
  }

  const deletePermanentFileEntry = deleteFilePermanently;

  async function getFileLink(
    id: string,
    action: 'preview' | 'download'
  ): Promise<FileLink> {
    const result = await request<FileLink>(action, { id: requireFileId(id) });

    try {
      const url = new URL(result.url);

      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        !Number.isFinite(result.expiresAt) ||
        result.expiresAt <= Date.now()
      ) {
        throw new Error();
      }
    } catch {
      throw new FilesServiceError(
        'invalid-link',
        'Nie udało się uzyskać dostępu do pliku.'
      );
    }

    return result;
  }

  function getFileDownloadUrl(id: string): Promise<FileLink> {
    return getFileLink(id, 'download');
  }

  function getFilePreviewUrl(id: string): Promise<FileLink> {
    return getFileLink(id, 'preview');
  }

  async function uploadFile(
    file: File,
    input: FileUploadInput,
    onProgress?: (progress: FileUploadProgress) => void,
    signal?: AbortSignal
  ): Promise<FileDocument> {
    const endpoint = getEndpoint();
    const { name, contentType } = validateUploadFile(file);
    const parentId = normalizeParent(input.parentId);
    const description = normalizeFileDescription(input.description);
    const access = normalizeFileAccess(input.access, parentId);
    const { uid, token } = await requireSession();

    if (signal?.aborted) {
      throw new DOMException('Operacja została anulowana.', 'AbortError');
    }

    const body = new FormData();
    body.append('action', 'upload');
    body.append('scope', scope);
    body.append('parentId', parentId ?? '');
    body.append('description', description);
    body.append('access', JSON.stringify(access));
    body.append('file', new File([file], name, { type: contentType }));

    return new Promise<FileDocument>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const abort = () => xhr.abort();

      const cleanup = () => {
        signal?.removeEventListener('abort', abort);
      };

      xhr.open('POST', endpoint);
      xhr.responseType = 'json';
      xhr.timeout = 120000;
      xhr.setRequestHeader('Authorization', 'Bearer ' + token);
      xhr.setRequestHeader('Accept', 'application/json');

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;

        onProgress?.({
          loaded: Math.min(
            file.size,
            Math.round((file.size * event.loaded) / event.total)
          ),
          total: file.size,
          percent: Math.min(99, Math.round((event.loaded / event.total) * 100)),
        });
      };

      xhr.onload = () => {
        cleanup();

        try {
          assertSession(uid);
          const result = parseResponse<FileDocument>(xhr.response, xhr.status);
          onProgress?.({ loaded: file.size, total: file.size, percent: 100 });
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };

      xhr.onerror = () => {
        cleanup();
        reject(
          new FilesServiceError(
            'unavailable',
            'Utracono połączenie z magazynem plików.'
          )
        );
      };

      xhr.ontimeout = () => {
        cleanup();
        reject(
          new FilesServiceError(
            'timeout',
            'Przekroczono czas przesyłania. Odśwież listę przed ponowieniem.'
          )
        );
      };

      xhr.onabort = () => {
        cleanup();
        reject(new DOMException('Operacja została anulowana.', 'AbortError'));
      };

      signal?.addEventListener('abort', abort, { once: true });

      try {
        xhr.send(body);
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }

  return {
    getStorageUsage,
    listFiles,
    getFileEntry,
    createFileFolder,
    updateFileEntry,
    moveFileEntry,
    updateFileAccess,
    getFileAccessOptions,
    trashFileEntry,
    restoreFileEntry,
    deleteFilePermanently,
    deletePermanentFileEntry,
    getFileDownloadUrl,
    getFilePreviewUrl,
    uploadFile,
    getFilesErrorMessage,
  };
}

export const filesService = createFilesService('system');

export const {
  getStorageUsage,
  listFiles,
  getFileEntry,
  createFileFolder,
  updateFileEntry,
  moveFileEntry,
  updateFileAccess,
  getFileAccessOptions,
  trashFileEntry,
  restoreFileEntry,
  deleteFilePermanently,
  deletePermanentFileEntry,
  getFileDownloadUrl,
  getFilePreviewUrl,
  uploadFile,
} = filesService;

export default filesService;

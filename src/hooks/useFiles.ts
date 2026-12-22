import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { createFilesService } from '../services/filesService';
import {
  FILE_PERMISSIONS,
  defaultFileAccess,
  isFileId,
  isPreviewableFile,
  normalizeFileAccess,
  normalizeFileDescription,
  normalizeFileName,
  sortFileEntries,
  validateUploadFile,
  type FileAccess,
  type FileAccessOptions,
  type FileEditInput,
  type FileEntry,
  type FileFolderInput,
  type FileLink,
  type FileListing,
  type FileListOptions,
  type FileStorageUsage,
  type FileUploadInput,
} from '../types/file';

export type FilesMode = 'system' | 'youth';

export type FilesPanelMode =
  | 'none'
  | 'createFolder'
  | 'upload'
  | 'details'
  | 'rename'
  | 'edit'
  | 'share'
  | 'move'
  | 'trash'
  | 'restore'
  | 'deletePermanent'
  | 'emptyTrash'
  | 'preview';

export type FilesSort = 'nameAsc' | 'nameDesc' | 'newest' | 'oldest' | 'size';
export type FilesFilter = 'all' | 'folders' | 'files';
export type FilesUploadStatus =
  | 'pending'
  | 'uploading'
  | 'done'
  | 'failed'
  | 'cancelled';

export const FILE_BATCH_LIMIT = 10;

export interface FilesUploadItem {
  id: string;
  file: File;
  status: FilesUploadStatus;
  progress: number;
  error: string | null;
}

type Navigation = {
  key: string;
  parentId: string | null;
  trash: boolean;
};

type ListingState = {
  key: string;
  listing: FileListing | null;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
};

type StorageState = {
  key: string;
  data: FileStorageUsage | null;
  loading: boolean;
  error: string | null;
};

const EMPTY_STORAGE: StorageState = {
  key: '',
  data: null,
  loading: false,
  error: null,
};

type PanelState = {
  key: string;
  mode: FilesPanelMode;
  entry: FileEntry | null;
};

type OptionsState = {
  key: string;
  data: FileAccessOptions | null;
  loading: boolean;
  error: string | null;
};

type Operation = {
  key: string;
  controller: AbortController;
};

const EMPTY_LIST: ListingState = {
  key: '',
  listing: null,
  loading: false,
  loadingMore: false,
  error: null,
};

const EMPTY_PANEL: PanelState = {
  key: '',
  mode: 'none',
  entry: null,
};

const EMPTY_OPTIONS: OptionsState = {
  key: '',
  data: null,
  loading: false,
  error: null,
};

const PERMISSION_KEYS: string[] = [
  ...new Set([
    ...Object.values(FILE_PERMISSIONS),
    'files.deletePermanent',
    'folders.create',
    'folders.edit',
    'folders.delete',
    'folders.move',
    'folders.share',
  ]),
];

function initialFolder(parentId: string | null): FileFolderInput {
  return {
    parentId,
    name: '',
    description: '',
    access: defaultFileAccess(parentId),
  };
}

function initialUpload(parentId: string | null): FileUploadInput {
  return {
    parentId,
    description: '',
    access: defaultFileAccess(parentId),
  };
}

function copyAccess(access: FileAccess): FileAccess {
  return {
    mode: access.mode,
    wholeUnit: access.wholeUnit,
    accountTypes: [...access.accountTypes],
    userIds: [...access.userIds],
    roleIds: [...access.roleIds],
  };
}

function combineListings(
  previous: FileListing,
  next: FileListing
): FileListing {
  const unique = new Map(previous.items.map((entry) => [entry.id, entry]));
  for (const entry of next.items) unique.set(entry.id, entry);
  return { ...next, items: sortFileEntries([...unique.values()]) };
}

async function loadVisiblePage(
  filesService: ReturnType<typeof createFilesService>,
  options: FileListOptions,
  signal: AbortSignal
): Promise<FileListing> {
  let page = await filesService.listFiles(options, signal);
  const seen = new Set<string>();
  if (options.cursor) seen.add(options.cursor);

  for (
    let count = 0;
    count < 4 && !page.items.length && page.nextCursor;
    count++
  ) {
    if (signal.aborted) break;
    if (seen.has(page.nextCursor)) {
      throw new Error('Nieprawidłowa paginacja magazynu plików.');
    }
    seen.add(page.nextCursor);
    page = await filesService.listFiles(
      { ...options, cursor: page.nextCursor },
      signal
    );
  }
  return page;
}

function filterEntries(
  entries: FileEntry[],
  search: string,
  filter: FilesFilter,
  sort: FilesSort
) {
  const term = search.trim().toLocaleLowerCase('pl-PL');
  return entries
    .filter(
      (entry) =>
        filter === 'all' ||
        (filter === 'folders' ? entry.kind === 'folder' : entry.kind === 'file')
    )
    .filter(
      (entry) =>
        !term ||
        entry.name.toLocaleLowerCase('pl-PL').includes(term) ||
        entry.description.toLocaleLowerCase('pl-PL').includes(term)
    )
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
      if (sort === 'newest' || sort === 'oldest') {
        const difference =
          (a.updatedAt ?? a.createdAt) - (b.updatedAt ?? b.createdAt);
        if (difference) return sort === 'newest' ? -difference : difference;
      }
      if (
        sort === 'size' &&
        a.kind === 'file' &&
        b.kind === 'file' &&
        a.size !== b.size
      ) {
        return b.size - a.size;
      }
      const result = a.name.localeCompare(b.name, 'pl', {
        numeric: true,
        sensitivity: 'base',
      });
      return (
        (sort === 'nameDesc' ? -result : result) || a.id.localeCompare(b.id)
      );
    });
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function useFiles(mode: FilesMode = 'system') {
  const filesService = useMemo(() => createFilesService(mode), [mode]);
  const auth = useAuth();
  const permissions = usePermissions();

  const ready = auth.initialized && !auth.loading && !permissions.loading;
  const validSession =
    ready &&
    auth.isAuthenticated &&
    auth.isActive &&
    !auth.error &&
    !permissions.error;
  const userId = validSession ? auth.user?.id ?? '' : '';
  const hasExact = (permission: string) =>
    Boolean(
      userId &&
        permissions.hasPermission(
          permission as Parameters<typeof permissions.hasPermission>[0]
        )
    );
  const isYouth = mode === 'youth';
  const isAdmin = Boolean(
    userId && permissions.isAdministrator && hasExact('*')
  );
  const youthEligible =
    isAdmin || ['mdp', 'osp_management'].includes(auth.user?.accountType ?? '');
  const youthAccess = youthEligible && hasExact('youth.view');

  // Zachowujemy istniejące klucze operacji używane przez komponenty,
  // ale w trybie MDP odczytujemy wyłącznie uprawnienia strefy MDP.
  const grantForMode = (permission: string): boolean => {
    if (!isYouth) return hasExact(permission);
    if (!youthAccess) return false;
    if (permission === FILE_PERMISSIONS.manageAll) return isAdmin;
    const suffix = permission.split('.')[1];
    if (!suffix) return false;
    if (permission.startsWith('folders.')) {
      return hasExact('youth.files.' + suffix);
    }
    if (!permission.startsWith('files.')) return false;
    if (suffix === 'view' && hasExact('youth.documents.view')) return true;
    if (suffix === 'download' && hasExact('youth.documents.download'))
      return true;
    return hasExact('youth.files.' + suffix);
  };
  const granted = userId ? PERMISSION_KEYS.filter(grantForMode) : [];
  const manageAll = granted.includes(FILE_PERMISSIONS.manageAll);
  const has = (permission: string) =>
    Boolean(userId && (manageAll || granted.includes(permission)));
  const canView = has(FILE_PERMISSIONS.view);
  const canShareAny =
    canView && (has(FILE_PERMISSIONS.share) || has('folders.share'));
  const sessionKey = canView
    ? JSON.stringify([
        mode,
        userId,
        auth.user?.accountType ?? '',
        [...(auth.user?.roleIds ?? [])].sort(),
        [...granted].sort(),
      ])
    : '';

  const [navigation, setNavigation] = useState<Navigation>({
    key: '',
    parentId: null,
    trash: false,
  });
  const activeNavigation =
    navigation.key === sessionKey
      ? navigation
      : { key: sessionKey, parentId: null, trash: false };
  const { parentId, trash } = activeNavigation;

  const [version, setVersion] = useState(0);
  const [storageVersion, setStorageVersion] = useState(0);
  const canViewStorage = mode === 'system' && canView && manageAll;
  const storageKey = canViewStorage
    ? JSON.stringify([sessionKey, version, storageVersion])
    : '';
  const [storageState, setStorageState] = useState<StorageState>(EMPTY_STORAGE);
  const activeStorage =
    storageKey && storageState.key === storageKey
      ? storageState
      : EMPTY_STORAGE;
  const listKey = sessionKey
    ? JSON.stringify([sessionKey, parentId, trash, version])
    : '';
  const [listState, setListState] = useState<ListingState>(EMPTY_LIST);
  const currentList =
    listKey && listState.key === listKey ? listState : EMPTY_LIST;
  const listing = currentList.listing;
  const loading = Boolean(
    listKey && (listState.key !== listKey || currentList.loading)
  );
  const error = currentList.error;

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilesFilter>('all');
  const [sort, setSort] = useState<FilesSort>('nameAsc');
  const [panel, setPanel] = useState<PanelState>(EMPTY_PANEL);
  const currentPanel =
    sessionKey && panel.key === sessionKey ? panel : EMPTY_PANEL;
  const panelMode = currentPanel.mode;
  const selectedEntry = currentPanel.entry;

  const [folderForm, setFolderForm] = useState<FileFolderInput>(() =>
    initialFolder(null)
  );
  const [uploadForm, setUploadForm] = useState<FileUploadInput>(() =>
    initialUpload(null)
  );
  const [uploadItems, setUploadItems] = useState<FilesUploadItem[]>([]);
  const [editForm, setEditForm] = useState({ name: '', description: '' });
  const [accessForm, setAccessForm] = useState<FileAccess>(() =>
    defaultFileAccess(null)
  );

  const [optionsState, setOptionsState] = useState<OptionsState>(EMPTY_OPTIONS);
  const [optionsVersion, setOptionsVersion] = useState(0);
  const [moveParentId, setMoveParentId] = useState<string | null>(null);
  const [moveState, setMoveState] = useState<ListingState>(EMPTY_LIST);
  const [moveVersion, setMoveVersion] = useState(0);
  const moveKey =
    sessionKey && panelMode === 'move' && selectedEntry
      ? JSON.stringify([
          sessionKey,
          selectedEntry.id,
          moveParentId,
          moveVersion,
        ])
      : '';
  const activeMove =
    moveKey && moveState.key === moveKey ? moveState : EMPTY_LIST;

  const [previewLink, setPreviewLink] = useState<FileLink | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const mounted = useRef(false);
  const sessionRef = useRef(sessionKey);
  const listKeyRef = useRef(listKey);
  const storageKeyRef = useRef(storageKey);
  const moveKeyRef = useRef(moveKey);
  const previewKeyRef = useRef('');
  const operationRef = useRef<Operation | null>(null);
  const listMoreRef = useRef<AbortController | null>(null);
  const moveMoreRef = useRef<AbortController | null>(null);
  sessionRef.current = sessionKey;
  listKeyRef.current = listKey;
  storageKeyRef.current = storageKey;
  moveKeyRef.current = moveKey;
  const previewKey =
    sessionKey && panelMode === 'preview' && selectedEntry
      ? JSON.stringify([sessionKey, selectedEntry.id])
      : '';
  previewKeyRef.current = previewKey;
  const [previewVersion, setPreviewVersion] = useState(0);

  const live = (key = sessionKey) =>
    mounted.current && Boolean(key) && sessionRef.current === key;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      operationRef.current?.controller.abort();
      operationRef.current = null;
      listMoreRef.current?.abort();
      moveMoreRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    operationRef.current?.controller.abort();
    operationRef.current = null;
    listMoreRef.current?.abort();
    listMoreRef.current = null;
    moveMoreRef.current?.abort();
    moveMoreRef.current = null;
    setNavigation({ key: sessionKey, parentId: null, trash: false });
    setPanel(EMPTY_PANEL);
    setFolderForm(initialFolder(null));
    setUploadForm(initialUpload(null));
    setUploadItems([]);
    setEditForm({ name: '', description: '' });
    setAccessForm(defaultFileAccess(null));
    setOptionsState(EMPTY_OPTIONS);
    setMoveParentId(null);
    setMoveState(EMPTY_LIST);
    setPreviewLink(null);
    setPreviewLoading(false);
    setSearch('');
    setFilter('all');
    setSort('nameAsc');
    setBusy(false);
    setFormError(null);
    setNotice(null);
  }, [sessionKey]);

  useEffect(() => {
    if (!listKey) return;
    const controller = new AbortController();
    listMoreRef.current?.abort();
    listMoreRef.current = null;
    setListState({
      key: listKey,
      listing: null,
      loading: true,
      loadingMore: false,
      error: null,
    });

    loadVisiblePage(filesService, { parentId, trash }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted && listKeyRef.current === listKey) {
          setListState({
            key: listKey,
            listing: result,
            loading: false,
            loadingMore: false,
            error: null,
          });
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted && listKeyRef.current === listKey) {
          setListState({
            key: listKey,
            listing: null,
            loading: false,
            loadingMore: false,
            error: filesService.getFilesErrorMessage(cause),
          });
        }
      });
    return () => {
      controller.abort();
      listMoreRef.current?.abort();
      listMoreRef.current = null;
    };
  }, [listKey, parentId, trash, filesService]);

  useEffect(() => {
    if (!storageKey) {
      setStorageState(EMPTY_STORAGE);
      return;
    }

    const controller = new AbortController();
    setStorageState({
      key: storageKey,
      data: null,
      loading: true,
      error: null,
    });

    filesService
      .getStorageUsage(controller.signal)
      .then((result) => {
        if (
          !controller.signal.aborted &&
          storageKeyRef.current === storageKey
        ) {
          setStorageState({
            key: storageKey,
            data: result,
            loading: false,
            error: null,
          });
        }
      })
      .catch((cause) => {
        if (
          !controller.signal.aborted &&
          storageKeyRef.current === storageKey
        ) {
          setStorageState({
            key: storageKey,
            data: null,
            loading: false,
            error: filesService.getFilesErrorMessage(cause),
          });
        }
      });

    return () => controller.abort();
  }, [storageKey, filesService]);

  function refreshStorage() {
    if (!live() || !canViewStorage || operationRef.current) return;
    setStorageVersion((previous) => previous + 1);
  }

  const needOptions =
    canShareAny &&
    (panelMode === 'share' ||
      (panelMode === 'createFolder' &&
        (has(FILE_PERMISSIONS.share) || has('folders.share'))) ||
      (panelMode === 'upload' && has(FILE_PERMISSIONS.share)));
  const optionsKey = needOptions
    ? JSON.stringify([sessionKey, optionsVersion])
    : '';

  useEffect(() => {
    if (!optionsKey) return;
    const controller = new AbortController();
    setOptionsState({
      key: optionsKey,
      data: null,
      loading: true,
      error: null,
    });
    filesService
      .getFileAccessOptions(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted && sessionRef.current === sessionKey) {
          setOptionsState({
            key: optionsKey,
            data: result,
            loading: false,
            error: null,
          });
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted && sessionRef.current === sessionKey) {
          setOptionsState({
            key: optionsKey,
            data: null,
            loading: false,
            error: filesService.getFilesErrorMessage(cause),
          });
        }
      });
    return () => controller.abort();
  }, [optionsKey, sessionKey, filesService]);

  useEffect(() => {
    if (!moveKey) return;
    const controller = new AbortController();
    moveMoreRef.current?.abort();
    moveMoreRef.current = null;
    setMoveState({
      key: moveKey,
      listing: null,
      loading: true,
      loadingMore: false,
      error: null,
    });
    loadVisiblePage(filesService, { parentId: moveParentId }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted && moveKeyRef.current === moveKey) {
          setMoveState({
            key: moveKey,
            listing: result,
            loading: false,
            loadingMore: false,
            error: null,
          });
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted && moveKeyRef.current === moveKey) {
          setMoveState({
            key: moveKey,
            listing: null,
            loading: false,
            loadingMore: false,
            error: filesService.getFilesErrorMessage(cause),
          });
        }
      });
    return () => {
      controller.abort();
      moveMoreRef.current?.abort();
      moveMoreRef.current = null;
    };
  }, [moveKey, moveParentId, filesService]);

  useEffect(() => {
    if (!previewKey || !selectedEntry) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setPreviewLink(null);
    setPreviewLoading(true);
    setFormError(null);

    filesService
      .getFilePreviewUrl(selectedEntry.id)
      .then((result) => {
        if (!active || previewKeyRef.current !== previewKey) return;
        setPreviewLink(result);
        setPreviewLoading(false);
        timer = setTimeout(() => {
          if (active && previewKeyRef.current === previewKey)
            setPreviewLink(null);
        }, Math.max(0, result.expiresAt - Date.now()));
      })
      .catch((cause) => {
        if (!active || previewKeyRef.current !== previewKey) return;
        setPreviewLoading(false);
        setFormError(filesService.getFilesErrorMessage(cause));
      });

    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [previewKey, previewVersion]);

  const entries = useMemo(() => listing?.items ?? [], [listing]);
  const visibleEntries = useMemo(
    () => filterEntries(entries, search, filter, sort),
    [entries, search, filter, sort]
  );
  const canCreateFolder = Boolean(
    canView &&
      (has(FILE_PERMISSIONS.create) || has('folders.create')) &&
      listing?.canCreateFolder &&
      !trash
  );
  const canUpload = Boolean(
    canView && has(FILE_PERMISSIONS.upload) && listing?.canUpload && !trash
  );
  const canViewTrash = Boolean(
    canView &&
      (listing?.canViewTrash ||
        has(FILE_PERMISSIONS.delete) ||
        has('folders.delete') ||
        has('files.deletePermanent'))
  );
  const canDeletePermanent = (entry: FileEntry) =>
    canView &&
    (manageAll ||
      (has('files.deletePermanent') && entry.createdBy === userId)) &&
    entry.status === 'trashed' &&
    (
      entry.capabilities as FileEntry['capabilities'] & {
        canDeletePermanent?: boolean;
      }
    ).canDeletePermanent === true;
  const canEmptyTrash = trash && entries.some(canDeletePermanent);
  const dataReady = Boolean(canView && listing && !loading && !error);

  function closePanel() {
    if (operationRef.current) return;
    setPanel(EMPTY_PANEL);
    setFormError(null);
    setPreviewLink(null);
    setPreviewLoading(false);
    setUploadItems([]);
    setMoveParentId(null);
  }

  function navigate(nextParentId: string | null, nextTrash = false) {
    if (
      !live() ||
      operationRef.current ||
      (nextParentId !== null && !isFileId(nextParentId))
    )
      return;
    if (nextTrash && !canViewTrash) return;
    closePanel();
    setSearch('');
    setFilter('all');
    setNotice(null);
    setNavigation({
      key: sessionKey,
      parentId: nextTrash ? null : nextParentId,
      trash: nextTrash,
    });
  }

  function openFolder(entry: FileEntry) {
    const current = entries.find((item) => item.id === entry.id);
    if (
      !current ||
      current.kind !== 'folder' ||
      current.status !== 'active' ||
      !current.capabilities.canView
    )
      return;
    navigate(current.id);
  }

  function goRoot() {
    navigate(null);
  }

  function goBack() {
    if (trash) return goRoot();
    const breadcrumbs = listing?.breadcrumbs ?? [];
    navigate(
      breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2].id : null
    );
  }

  function openTrash() {
    navigate(null, true);
  }

  function refresh() {
    if (!live() || operationRef.current) return;
    closePanel();
    setNotice(null);
    setVersion((previous) => previous + 1);
  }

  async function loadMore() {
    if (!live() || !listing?.nextCursor || loading || listMoreRef.current)
      return;
    const controller = new AbortController();
    listMoreRef.current = controller;
    setListState((previous) =>
      previous.key === listKey
        ? { ...previous, loadingMore: true, error: null }
        : previous
    );
    try {
      const result = await loadVisiblePage(
        filesService,
        { parentId, trash, cursor: listing.nextCursor },
        controller.signal
      );
      if (controller.signal.aborted || listKeyRef.current !== listKey) return;
      setListState((previous) =>
        previous.key === listKey && previous.listing
          ? {
              ...previous,
              listing: combineListings(previous.listing, result),
              loadingMore: false,
              error: null,
            }
          : previous
      );
    } catch (cause) {
      if (!controller.signal.aborted && listKeyRef.current === listKey) {
        setListState((previous) => ({
          ...previous,
          loadingMore: false,
          error: filesService.getFilesErrorMessage(cause),
        }));
      }
    } finally {
      if (listMoreRef.current === controller) listMoreRef.current = null;
    }
  }

  function openCreateFolder() {
    if (!live() || !dataReady || !canCreateFolder || operationRef.current)
      return;
    setFolderForm(initialFolder(parentId));
    setFormError(null);
    setNotice(null);
    setPanel({ key: sessionKey, mode: 'createFolder', entry: null });
  }

  function openUpload() {
    if (!live() || !dataReady || !canUpload || operationRef.current) return;
    setUploadForm(initialUpload(parentId));
    setUploadItems([]);
    setFormError(null);
    setNotice(null);
    setPanel({ key: sessionKey, mode: 'upload', entry: null });
  }

  function openEntryPanel(
    mode: Exclude<
      FilesPanelMode,
      'none' | 'createFolder' | 'upload' | 'emptyTrash'
    >,
    entry: FileEntry
  ) {
    if (!live() || !dataReady || operationRef.current) return;
    const current =
      entries.find((item) => item.id === entry.id) ??
      (listing?.folder?.id === entry.id ? listing.folder : null);
    if (!current) return;
    const cap = current.capabilities;
    const allowed = {
      details: cap.canView,
      rename: cap.canRename,
      edit: cap.canEdit,
      share: cap.canShare,
      move: cap.canMove,
      trash: cap.canTrash,
      restore: cap.canRestore,
      deletePermanent: trash && canDeletePermanent(current),
      preview:
        has(FILE_PERMISSIONS.preview) &&
        cap.canPreview &&
        isPreviewableFile(current),
    }[mode];
    if (!allowed) return;

    setFormError(null);
    setNotice(null);
    setPreviewLink(null);
    setPreviewLoading(false);
    setEditForm({ name: current.name, description: current.description });
    setAccessForm(
      copyAccess(current.access ?? defaultFileAccess(current.parentId))
    );
    if (mode === 'move') {
      setMoveParentId(current.parentId);
      setMoveVersion((previous) => previous + 1);
    }
    setPanel({ key: sessionKey, mode, entry: current });
  }

  function updateFolderForm(
    changes: Partial<Omit<FileFolderInput, 'parentId'>>
  ) {
    if (panelMode !== 'createFolder' || operationRef.current) return;
    setFolderForm((previous) => ({ ...previous, ...changes }));
    setFormError(null);
  }

  function updateUploadForm(
    changes: Partial<Omit<FileUploadInput, 'parentId'>>
  ) {
    if (panelMode !== 'upload' || operationRef.current) return;
    setUploadForm((previous) => ({ ...previous, ...changes }));
    setFormError(null);
  }

  function updateEditForm(
    changes: Partial<{ name: string; description: string }>
  ) {
    if (!['rename', 'edit'].includes(panelMode) || operationRef.current) return;
    setEditForm((previous) => ({ ...previous, ...changes }));
    setFormError(null);
  }

  function updateAccessForm(changes: Partial<FileAccess>) {
    if (panelMode !== 'share' || operationRef.current) return;
    setAccessForm((previous) => ({ ...previous, ...changes }));
    setFormError(null);
  }

  function addUploadFiles(files: FileList | File[]) {
    if (panelMode !== 'upload' || operationRef.current) return;
    const incoming = Array.from(files);
    const accepted: FilesUploadItem[] = [];
    const errors: string[] = [];
    for (const file of incoming) {
      try {
        validateUploadFile(file);
        accepted.push({
          id: crypto.randomUUID(),
          file,
          status: 'pending',
          progress: 0,
          error: null,
        });
      } catch (cause) {
        errors.push(
          file.name + ': ' + filesService.getFilesErrorMessage(cause)
        );
      }
    }

    const remaining = Math.max(0, FILE_BATCH_LIMIT - uploadItems.length);
    if (accepted.length > remaining)
      errors.push(
        'Możesz dodać maksymalnie ' + FILE_BATCH_LIMIT + ' plików jednocześnie.'
      );
    setUploadItems((previous) => [
      ...previous,
      ...accepted.slice(0, Math.max(0, FILE_BATCH_LIMIT - previous.length)),
    ]);
    setFormError(errors.length ? errors.join(' ') : null);
  }

  function removeUploadFile(id: string) {
    if (panelMode !== 'upload' || operationRef.current) return;
    setUploadItems((previous) => previous.filter((item) => item.id !== id));
    setFormError(null);
  }

  function openMoveFolder(nextParentId: string | null) {
    if (panelMode !== 'move' || operationRef.current) return;
    if (
      nextParentId !== null &&
      (!isFileId(nextParentId) || nextParentId === selectedEntry?.id)
    )
      return;
    setMoveParentId(nextParentId);
    setFormError(null);
  }

  async function loadMoreMoveFolders() {
    const current = activeMove.listing;
    if (
      !live() ||
      !moveKey ||
      !current?.nextCursor ||
      activeMove.loading ||
      moveMoreRef.current
    )
      return;
    const controller = new AbortController();
    moveMoreRef.current = controller;
    setMoveState((previous) =>
      previous.key === moveKey
        ? { ...previous, loadingMore: true, error: null }
        : previous
    );
    try {
      const result = await loadVisiblePage(
        filesService,
        { parentId: moveParentId, cursor: current.nextCursor },
        controller.signal
      );
      if (controller.signal.aborted || moveKeyRef.current !== moveKey) return;
      setMoveState((previous) =>
        previous.key === moveKey && previous.listing
          ? {
              ...previous,
              listing: combineListings(previous.listing, result),
              loadingMore: false,
              error: null,
            }
          : previous
      );
    } catch (cause) {
      if (!controller.signal.aborted && moveKeyRef.current === moveKey) {
        setMoveState((previous) => ({
          ...previous,
          loadingMore: false,
          error: filesService.getFilesErrorMessage(cause),
        }));
      }
    } finally {
      if (moveMoreRef.current === controller) moveMoreRef.current = null;
    }
  }

  function beginOperation(): Operation | null {
    if (!live() || operationRef.current) return null;
    const operation = { key: sessionKey, controller: new AbortController() };
    operationRef.current = operation;
    setBusy(true);
    setFormError(null);
    setNotice(null);
    return operation;
  }

  function operationLive(operation: Operation) {
    return live(operation.key) && operationRef.current === operation;
  }

  function finishOperation(operation: Operation) {
    if (!operationLive(operation)) return;
    operationRef.current = null;
    setBusy(false);
  }

  async function mutate(
    task: () => Promise<unknown>,
    message: string
  ): Promise<boolean> {
    const operation = beginOperation();
    if (!operation) return false;
    try {
      await task();
      if (!operationLive(operation)) return false;
      setPanel(EMPTY_PANEL);
      setFormError(null);
      setNotice(message);
      setVersion((previous) => previous + 1);
      return true;
    } catch (cause) {
      if (operationLive(operation)) {
        setFormError(filesService.getFilesErrorMessage(cause));
      }
      return false;
    } finally {
      finishOperation(operation);
    }
  }

  async function saveFolder() {
    if (panelMode !== 'createFolder' || !canCreateFolder || !dataReady)
      return false;
    return mutate(
      () =>
        filesService.createFileFolder({
          parentId,
          name: normalizeFileName(folderForm.name),
          description: normalizeFileDescription(folderForm.description),
          access: normalizeFileAccess(folderForm.access, parentId),
        }),
      'Utworzono folder.'
    );
  }

  async function saveEdit() {
    if (!selectedEntry || (panelMode !== 'rename' && panelMode !== 'edit'))
      return false;
    const cap = selectedEntry.capabilities;
    if (panelMode === 'rename' ? !cap.canRename : !cap.canEdit) return false;
    return mutate(
      () => {
        const changes: FileEditInput =
          panelMode === 'rename'
            ? { name: normalizeFileName(editForm.name) }
            : { description: normalizeFileDescription(editForm.description) };
        return filesService.updateFileEntry(selectedEntry.id, changes);
      },
      panelMode === 'rename' ? 'Zmieniono nazwę.' : 'Zapisano zmiany.'
    );
  }

  async function saveAccess() {
    if (
      panelMode !== 'share' ||
      !selectedEntry?.capabilities.canShare ||
      !selectedEntry.access
    )
      return false;
    return mutate(
      () =>
        filesService.updateFileAccess(
          selectedEntry.id,
          normalizeFileAccess(accessForm, selectedEntry.parentId)
        ),
      'Zapisano ustawienia dostępu.'
    );
  }

  async function saveMove() {
    if (
      panelMode !== 'move' ||
      !selectedEntry?.capabilities.canMove ||
      !activeMove.listing ||
      activeMove.loading
    )
      return false;
    if (moveParentId === selectedEntry.parentId) {
      setFormError('Wybierz inny folder docelowy.');
      return false;
    }
    if (
      activeMove.listing.breadcrumbs.some(
        (item) => item.id === selectedEntry.id
      )
    ) {
      setFormError('Nie można przenieść folderu do jego podfolderu.');
      return false;
    }
    return mutate(
      () => filesService.moveFileEntry(selectedEntry.id, moveParentId),
      'Przeniesiono element.'
    );
  }

  async function confirmTrash() {
    if (panelMode !== 'trash' || !selectedEntry?.capabilities.canTrash)
      return false;
    const closingFolder = selectedEntry.id === parentId;
    const destination = selectedEntry.parentId;
    const result = await mutate(
      () => filesService.trashFileEntry(selectedEntry.id),
      'Przeniesiono do kosza.'
    );
    if (result && closingFolder && live()) {
      setNavigation({ key: sessionKey, parentId: destination, trash: false });
    }
    return result;
  }

  async function confirmRestore() {
    if (panelMode !== 'restore' || !selectedEntry?.capabilities.canRestore)
      return false;
    return mutate(
      () => filesService.restoreFileEntry(selectedEntry.id),
      'Przywrócono element.'
    );
  }

  function openEmptyTrashConfirm() {
    if (!live() || !dataReady || !canEmptyTrash || operationRef.current) return;
    setFormError(null);
    setNotice(null);
    setPanel({ key: sessionKey, mode: 'emptyTrash', entry: null });
  }

  async function confirmDeletePermanent() {
    if (
      !trash ||
      panelMode !== 'deletePermanent' ||
      !selectedEntry ||
      !canDeletePermanent(selectedEntry)
    )
      return false;
    const result = await mutate(
      () => filesService.deleteFilePermanently(selectedEntry.id),
      'Usunięto element trwale.'
    );
    if (!result && live()) setStorageVersion((previous) => previous + 1);
    return result;
  }

  async function confirmEmptyTrash() {
    if (!trash || panelMode !== 'emptyTrash' || !dataReady || !canEmptyTrash)
      return false;
    const operation = beginOperation();
    if (!operation) return false;
    let completed = 0;
    let failed = 0;
    try {
      const candidates = new Map<string, FileEntry>();
      const seen = new Set<string>();
      let cursor: string | null = null;
      do {
        if (!operationLive(operation)) return false;
        const page = await filesService.listFiles(
          { parentId: null, trash: true, cursor },
          operation.controller.signal
        );
        for (const entry of page.items)
          if (canDeletePermanent(entry)) candidates.set(entry.id, entry);
        cursor = page.nextCursor;
        if (cursor && seen.has(cursor))
          throw new Error('Nieprawidłowa paginacja kosza.');
        if (cursor) seen.add(cursor);
      } while (cursor);
      for (const entry of candidates.values()) {
        if (!operationLive(operation)) return false;
        try {
          await filesService.deleteFilePermanently(entry.id);
          completed++;
        } catch {
          failed++;
        }
      }
      if (!operationLive(operation)) return false;
      setPanel(EMPTY_PANEL);
      setNotice(`Usunięto trwale: ${completed}.`);
      if (failed)
        setFormError(`Nie udało się usunąć ${failed} elementów. Sprawdź kosz.`);
      return failed === 0;
    } catch (cause) {
      if (operationLive(operation))
        setFormError(filesService.getFilesErrorMessage(cause));
      return false;
    } finally {
      if (operationLive(operation)) setVersion((previous) => previous + 1);
      finishOperation(operation);
    }
  }

  async function saveUpload() {
    if (panelMode !== 'upload' || !canUpload || !dataReady) return false;
    const queue = uploadItems.filter((item) => item.status === 'pending');
    if (!queue.length) {
      setFormError('Dodaj pliki do przesłania.');
      return false;
    }

    let input: FileUploadInput;
    try {
      input = {
        parentId,
        description: normalizeFileDescription(uploadForm.description),
        access: normalizeFileAccess(uploadForm.access, parentId),
      };
    } catch (cause) {
      setFormError(filesService.getFilesErrorMessage(cause));
      return false;
    }
    const operation = beginOperation();
    if (!operation) return false;
    let completed = 0;
    let failed = 0;
    try {
      for (const item of queue) {
        if (!operationLive(operation) || operation.controller.signal.aborted)
          break;
        setUploadItems((previous) =>
          previous.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  status: 'uploading',
                  progress: 0,
                  error: null,
                }
              : entry
          )
        );
        try {
          await filesService.uploadFile(
            item.file,
            input,
            (progress) => {
              if (!operationLive(operation)) return;
              setUploadItems((previous) =>
                previous.map((entry) =>
                  entry.id === item.id
                    ? {
                        ...entry,
                        progress: progress.percent,
                      }
                    : entry
                )
              );
            },
            operation.controller.signal
          );
          if (!operationLive(operation)) return false;
          completed++;
          setUploadItems((previous) =>
            previous.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'done',
                    progress: 100,
                    error: null,
                  }
                : entry
            )
          );
        } catch (cause) {
          if (!operationLive(operation)) return false;
          const cancelled =
            operation.controller.signal.aborted || isAbort(cause);
          setUploadItems((previous) =>
            previous.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: cancelled ? 'cancelled' : 'failed',
                    error: filesService.getFilesErrorMessage(cause),
                  }
                : entry
            )
          );
          if (cancelled) break;
          failed++;
        }
      }
      if (!operationLive(operation)) return false;
      setVersion((previous) => previous + 1);
      if (operation.controller.signal.aborted) {
        setFormError(
          'Przesyłanie przerwano. Sprawdź odświeżoną listę przed ponowieniem.'
        );
        return false;
      }
      if (failed) {
        setFormError(
          'Przesłano ' +
            completed +
            ' z ' +
            queue.length +
            ' plików. Sprawdź błędy przy plikach.'
        );
        return false;
      }
      setPanel(EMPTY_PANEL);
      setUploadItems([]);
      setNotice('Przesłano pliki: ' + completed + '.');
      return true;
    } finally {
      finishOperation(operation);
    }
  }

  function cancelUpload() {
    if (panelMode === 'upload') operationRef.current?.controller.abort();
  }

  async function download(entry: FileEntry) {
    if (
      !live() ||
      !has(FILE_PERMISSIONS.download) ||
      entry.kind !== 'file' ||
      !entry.capabilities.canDownload
    )
      return false;
    const current = entries.find((item) => item.id === entry.id);
    if (!current?.capabilities.canDownload) return false;
    const operation = beginOperation();
    if (!operation) return false;
    try {
      const result = await filesService.getFileDownloadUrl(entry.id);
      if (!operationLive(operation)) return false;
      const link = document.createElement('a');
      link.href = result.url;
      link.download = entry.name;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setNotice('Rozpoczęto pobieranie pliku.');
      return true;
    } catch (cause) {
      if (operationLive(operation))
        setFormError(filesService.getFilesErrorMessage(cause));
      return false;
    } finally {
      finishOperation(operation);
    }
  }

  const activeOptions =
    optionsKey && optionsState.key === optionsKey
      ? optionsState
      : EMPTY_OPTIONS;
  const sameSession = Boolean(sessionKey && navigation.key === sessionKey);
  const uploading = sameSession && panelMode === 'upload' && busy;
  const pendingUploads = uploadItems.filter(
    (item) => item.status === 'pending'
  ).length;
  const uploadProgress = uploadItems.length
    ? Math.round(
        uploadItems.reduce((sum, item) => sum + item.progress, 0) /
          uploadItems.length
      )
    : 0;

  return {
    mode,
    ready,
    canView,
    canManageAll: manageAll,
    canViewStorage,
    storageUsage: activeStorage.data,
    storageLoading: Boolean(
      storageKey && (storageState.key !== storageKey || activeStorage.loading)
    ),
    storageError: activeStorage.error,
    refreshStorage,
    canCreateFolder,
    canUpload,
    canViewTrash,
    canShareFolder:
      canView && (has(FILE_PERMISSIONS.share) || has('folders.share')),
    canShareFile: canView && has(FILE_PERMISSIONS.share),
    userId,
    dataReady,
    loading,
    loadingMore: currentList.loadingMore,
    error,
    busy: Boolean(
      sameSession && busy && operationRef.current?.key === sessionKey
    ),
    formError: sameSession ? formError : null,
    notice: sameSession ? notice : null,
    clearNotice: () => setNotice(null),
    clearFormError: () => setFormError(null),
    parentId,
    trash,
    folder: listing?.folder ?? null,
    breadcrumbs: listing?.breadcrumbs ?? [],
    entries,
    visibleEntries,
    totalLoaded: entries.length,
    hasMore: Boolean(listing?.nextCursor),
    search: sameSession ? search : '',
    setSearch,
    filter: sameSession ? filter : ('all' as FilesFilter),
    setFilter,
    sort: sameSession ? sort : ('nameAsc' as FilesSort),
    setSort,
    goRoot,
    goBack,
    navigate,
    openFolder,
    openTrash,
    refresh,
    loadMore,
    panelMode,
    selectedEntry,
    closePanel,
    openCreateFolder,
    openUpload,
    openDetails: (entry: FileEntry) => openEntryPanel('details', entry),
    openRename: (entry: FileEntry) => openEntryPanel('rename', entry),
    openEdit: (entry: FileEntry) => openEntryPanel('edit', entry),
    openShare: (entry: FileEntry) => openEntryPanel('share', entry),
    openMove: (entry: FileEntry) => openEntryPanel('move', entry),
    openTrashConfirm: (entry: FileEntry) => openEntryPanel('trash', entry),
    openRestoreConfirm: (entry: FileEntry) => openEntryPanel('restore', entry),
    openPreview: (entry: FileEntry) => openEntryPanel('preview', entry),
    folderForm:
      panelMode === 'createFolder' ? folderForm : initialFolder(parentId),
    updateFolderForm,
    saveFolder,
    uploadForm: panelMode === 'upload' ? uploadForm : initialUpload(parentId),
    updateUploadForm,
    uploadItems: panelMode === 'upload' ? uploadItems : [],
    pendingUploads: panelMode === 'upload' ? pendingUploads : 0,
    uploadProgress: panelMode === 'upload' ? uploadProgress : 0,
    uploading: Boolean(uploading),
    addUploadFiles,
    removeUploadFile,
    saveUpload,
    cancelUpload,
    editForm: ['rename', 'edit'].includes(panelMode)
      ? editForm
      : { name: '', description: '' },
    updateEditForm,
    saveEdit,
    accessForm:
      panelMode === 'share' ? accessForm : defaultFileAccess(parentId),
    updateAccessForm,
    saveAccess,
    accessOptions: activeOptions.data,
    accessOptionsLoading: Boolean(
      optionsKey && (optionsState.key !== optionsKey || activeOptions.loading)
    ),
    accessOptionsError: activeOptions.error,
    refreshAccessOptions: () => setOptionsVersion((previous) => previous + 1),
    moveParentId: panelMode === 'move' ? moveParentId : null,
    moveFolder: activeMove.listing?.folder ?? null,
    moveBreadcrumbs: activeMove.listing?.breadcrumbs ?? [],
    moveFolders:
      activeMove.listing?.items.filter(
        (entry) => entry.kind === 'folder' && entry.id !== selectedEntry?.id
      ) ?? [],
    moveLoading: Boolean(
      moveKey && (moveState.key !== moveKey || activeMove.loading)
    ),
    moveLoadingMore: activeMove.loadingMore,
    moveHasMore: Boolean(activeMove.listing?.nextCursor),
    moveError: activeMove.error,
    refreshMoveFolders: () => setMoveVersion((previous) => previous + 1),
    openMoveFolder,
    loadMoreMoveFolders,
    saveMove,
    confirmTrash,
    confirmRestore,
    canDeletePermanent,
    canEmptyTrash,
    openDeletePermanentConfirm: (entry: FileEntry) =>
      openEntryPanel('deletePermanent', entry),
    openEmptyTrashConfirm,
    confirmDeletePermanent,
    confirmEmptyTrash,
    previewLink: panelMode === 'preview' ? previewLink : null,
    previewLoading: panelMode === 'preview' && previewLoading,
    refreshPreview: () => setPreviewVersion((previous) => previous + 1),
    download,
  };
}

export type UseFilesReturn = ReturnType<typeof useFiles>;

export default useFiles;

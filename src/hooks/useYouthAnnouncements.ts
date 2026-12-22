import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useYouth } from './useYouth';
import {
  announcementsService,
  type AnnouncementConfirmationPage,
  type AnnouncementConfirmationState,
} from '../services/announcementsService';
import {
  ANNOUNCEMENT_PERMISSIONS,
  createAnnouncementInput,
  getAnnouncementStatus,
  sortAnnouncements,
  type AnnouncementRecord,
  type AnnouncementInput,
  type AnnouncementFilter,
  type AnnouncementAudienceOptions,
} from '../types/announcement';

export type AnnouncementPanelMode =
  | 'none'
  | 'create'
  | 'edit'
  | 'details'
  | 'publish'
  | 'archive'
  | 'delete'
  | 'confirmations';

const EMPTY_AUDIENCE: AnnouncementAudienceOptions = {
  users: [],
  roles: [],
};

export function useYouthAnnouncements() {
  const youth = useYouth();

  const canView = youth.access.announcements;

  const canManageAudience =
    youth.canManage &&
    canView &&
    youth.has('youth.announcements.manageAudience');
  const canManage = youth.management.announcements;

  const canCreate =
    youth.canManage &&
    canView &&
    (youth.has(ANNOUNCEMENT_PERMISSIONS.manage) ||
      youth.has(ANNOUNCEMENT_PERMISSIONS.create));

  const canEdit =
    youth.canManage &&
    canView &&
    (youth.has(ANNOUNCEMENT_PERMISSIONS.manage) ||
      youth.has(ANNOUNCEMENT_PERMISSIONS.edit));

  const canPublish =
    youth.canManage &&
    canView &&
    (youth.has(ANNOUNCEMENT_PERMISSIONS.manage) ||
      youth.has(ANNOUNCEMENT_PERMISSIONS.publish));

  const canArchive =
    youth.canManage &&
    canView &&
    (youth.has(ANNOUNCEMENT_PERMISSIONS.manage) ||
      youth.has(ANNOUNCEMENT_PERMISSIONS.archive));

  const canDelete =
    youth.canManage && canView && youth.has(ANNOUNCEMENT_PERMISSIONS.delete);

  const canConfirm = canView && youth.has(ANNOUNCEMENT_PERMISSIONS.confirm);

  const canViewConfirmations =
    youth.canManage &&
    canView &&
    youth.has(ANNOUNCEMENT_PERMISSIONS.confirmations);

  const [filter, setFilter] = useState<AnnouncementFilter>('all');

  const [search, setSearch] = useState('');

  const [manage, setManage] = useState(false);

  const [version, setVersion] = useState(0);

  const [now, setNow] = useState(Date.now());

  const [data, setData] = useState<{
    key: string;
    items: AnnouncementRecord[];
    cursor: string | null;
    hasMore: boolean;
    loading: boolean;
    error: string | null;
  }>({
    key: '',
    items: [],
    cursor: null,
    hasMore: false,
    loading: true,
    error: null,
  });

  const [loadingMore, setLoadingMore] = useState(false);

  const [panelMode, setPanelMode] = useState<AnnouncementPanelMode>('none');

  const [selectedEntry, setSelectedEntry] = useState<AnnouncementRecord | null>(
    null,
  );

  const [form, setForm] = useState<AnnouncementInput>(createAnnouncementInput);

  const [audienceOptions, setAudienceOptions] =
    useState<AnnouncementAudienceOptions>(EMPTY_AUDIENCE);

  const [audienceLoading, setAudienceLoading] = useState(false);

  const [audienceError, setAudienceError] = useState<string | null>(null);

  const [confirmation, setConfirmation] =
    useState<AnnouncementConfirmationState | null>(null);

  const [confirmationLoading, setConfirmationLoading] = useState(false);
  const [confirmationEntryId, setConfirmationEntryId] = useState<string | null>(
    null,
  );

  const [confirmations, setConfirmations] =
    useState<AnnouncementConfirmationPage | null>(null);

  const [confirmationsLoading, setConfirmationsLoading] = useState(false);

  const [busy, setBusy] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const busyRef = useRef(false);

  const moreRef = useRef(false);

  const moreController = useRef<AbortController | null>(null);

  const mountedRef = useRef(false);

  const activeManage = canManage && manage;

  const activeFilter =
    !activeManage && ['draft', 'upcoming', 'archived'].includes(filter)
      ? 'all'
      : filter;

  const sessionKey = canView ? `${youth.userId}:${youth.accountType}` : '';

  const dataKey = sessionKey
    ? `${sessionKey}:${activeManage}:${activeFilter}:${version}`
    : '';

  const sessionRef = useRef(sessionKey);

  const dataKeyRef = useRef(dataKey);

  sessionRef.current = sessionKey;
  dataKeyRef.current = dataKey;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      moreController.current?.abort();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setPanelMode('none');
    setSelectedEntry(null);
    setForm(createAnnouncementInput());
    setAudienceOptions(EMPTY_AUDIENCE);
    setConfirmation(null);
    setConfirmations(null);
    setFormError(null);
    setNotice(null);
    setSearch('');
    setFilter('all');
    setManage(false);
  }, [sessionKey]);

  useEffect(() => {
    if (!canManage) {
      setManage(false);
    }
  }, [canManage]);

  useEffect(() => {
    moreController.current?.abort();
    moreRef.current = false;
    setLoadingMore(false);

    if (!dataKey) {
      setData({
        key: '',
        items: [],
        cursor: null,
        hasMore: false,
        loading: false,
        error: null,
      });

      return;
    }

    const controller = new AbortController();

    setData({
      key: dataKey,
      items: [],
      cursor: null,
      hasMore: false,
      loading: true,
      error: null,
    });

    announcementsService
      .listAnnouncements(
        {
          filter: activeFilter,
          manage: activeManage,
        },
        controller.signal,
      )
      .then((page) => {
        if (controller.signal.aborted) return;

        setData({
          key: dataKey,
          items: page.items,
          cursor: page.nextCursor,
          hasMore: page.hasMore,
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setData({
          key: dataKey,
          items: [],
          cursor: null,
          hasMore: false,
          loading: false,
          error: announcementsService.getAnnouncementsErrorMessage(error),
        });
      });

    return () => {
      controller.abort();
      moreController.current?.abort();
    };
  }, [dataKey, activeFilter, activeManage]);

  const dataReady =
    canView && data.key === dataKey && !data.loading && !data.error;

  const entries = useMemo(
    () => (dataReady ? sortAnnouncements(data.items) : []),
    [dataReady, data.items],
  );

  const visibleEntries = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pl-PL');

    return entries.filter((entry) => {
      if (!activeManage && getAnnouncementStatus(entry, now) !== 'published') {
        return false;
      }

      if (!term) return true;

      return [entry.title, entry.description, entry.createdByName].some(
        (value) => value.toLocaleLowerCase('pl-PL').includes(term),
      );
    });
  }, [entries, search, activeManage, now]);

  const loading = canView && (data.key !== dataKey || data.loading);

  const error = canView && data.key === dataKey ? data.error : null;

  const hasMore = dataReady && data.hasMore;

  const refresh = useCallback(() => {
    setVersion((previous) => previous + 1);
  }, []);

  async function loadMore() {
    if (
      !dataReady ||
      !data.hasMore ||
      !data.cursor ||
      moreRef.current ||
      busyRef.current
    ) {
      return;
    }

    moreRef.current = true;

    const controller = new AbortController();

    moreController.current = controller;

    const key = dataKey;

    setLoadingMore(true);

    try {
      const page = await announcementsService.listAnnouncements(
        {
          filter: activeFilter,
          manage: activeManage,
          cursor: data.cursor,
        },
        controller.signal,
      );

      if (controller.signal.aborted || dataKeyRef.current !== key) {
        return;
      }

      setData((previous) => {
        if (previous.key !== key) return previous;

        const unique = new Map(
          previous.items.map((entry) => [entry.id, entry]),
        );

        page.items.forEach((entry) => {
          unique.set(entry.id, entry);
        });

        return {
          ...previous,
          items: sortAnnouncements(Array.from(unique.values())),
          cursor: page.nextCursor,
          hasMore: page.hasMore,
        };
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        setFormError(announcementsService.getAnnouncementsErrorMessage(error));
      }
    } finally {
      if (moreController.current === controller) {
        moreRef.current = false;
        moreController.current = null;

        if (mountedRef.current) {
          setLoadingMore(false);
        }
      }
    }
  }

  useEffect(() => {
    if (
      !canManageAudience ||
      !sessionKey ||
      !canView ||
      (panelMode !== 'create' && panelMode !== 'edit')
    ) {
      setAudienceLoading(false);
      setAudienceOptions(EMPTY_AUDIENCE);
      setAudienceError(null);
      return;
    }

    const controller = new AbortController();

    setAudienceLoading(true);
    setAudienceError(null);
    setAudienceOptions(EMPTY_AUDIENCE);

    announcementsService
      .getAnnouncementAudienceOptions(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setAudienceOptions(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setAudienceError(
            announcementsService.getAnnouncementsErrorMessage(error),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAudienceLoading(false);
        }
      });

    return () => controller.abort();
  }, [canManageAudience, sessionKey, canView, panelMode]);

  useEffect(() => {
    setConfirmation(null);
    setConfirmationEntryId(null);
    setConfirmationLoading(false);

    if (
      !sessionKey ||
      !selectedEntry ||
      !selectedEntry.requiresConfirmation ||
      getAnnouncementStatus(selectedEntry) !== 'published' ||
      !canConfirm ||
      panelMode !== 'details'
    ) {
      return;
    }

    const controller = new AbortController();

    setConfirmationLoading(true);

    announcementsService
      .getAnnouncementConfirmation(selectedEntry.id, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setConfirmation(result);
          setConfirmationEntryId(selectedEntry.id);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setFormError(
            announcementsService.getAnnouncementsErrorMessage(error),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setConfirmationLoading(false);
        }
      });

    return () => controller.abort();
  }, [sessionKey, selectedEntry, canConfirm, panelMode]);

  useEffect(() => {
    setConfirmations(null);
    setConfirmationsLoading(false);

    if (
      !sessionKey ||
      !selectedEntry ||
      !canViewConfirmations ||
      panelMode !== 'confirmations'
    ) {
      return;
    }

    const controller = new AbortController();

    setConfirmationsLoading(true);

    announcementsService
      .getAnnouncementConfirmations(selectedEntry.id, null, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setConfirmations(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setFormError(
            announcementsService.getAnnouncementsErrorMessage(error),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setConfirmationsLoading(false);
        }
      });

    return () => controller.abort();
  }, [sessionKey, selectedEntry, canViewConfirmations, panelMode]);

  function closePanel() {
    if (busyRef.current) return;

    setPanelMode('none');
    setSelectedEntry(null);
    setFormError(null);
    setConfirmation(null);
    setConfirmations(null);
  }

  function openCreate() {
    if (!canCreate || busyRef.current) return;

    setSelectedEntry(null);
    setForm(createAnnouncementInput());
    setFormError(null);
    setPanelMode('create');
  }

  function openDetails(entry: AnnouncementRecord) {
    if (!canView || busyRef.current) return;

    if (selectedEntry !== entry || panelMode !== 'details') {
      setConfirmation(null);
      setConfirmationEntryId(null);
    }
    setSelectedEntry(entry);
    setFormError(null);
    setPanelMode('details');
  }

  function openEdit(entry: AnnouncementRecord) {
    if (
      !canEdit ||
      busyRef.current ||
      !['draft', 'scheduled', 'published'].includes(
        getAnnouncementStatus(entry),
      )
    ) {
      return;
    }

    setSelectedEntry(entry);

    setForm({
      title: entry.title,
      description: entry.description,
      priority: entry.priority,
      audience: {
        ...entry.audience,
        accountTypes: [...entry.audience.accountTypes],
        userIds: [...entry.audience.userIds],
        roleIds: [...entry.audience.roleIds],
      },
      visibleFrom: entry.visibleFrom.toMillis(),
      visibleUntil: entry.visibleUntil?.toMillis() ?? null,
      deadline: entry.deadline?.toMillis() ?? null,
      pinned: entry.pinned,
      requiresConfirmation: entry.requiresConfirmation,
    });

    setFormError(null);
    setPanelMode('edit');
  }

  function openPublish(entry: AnnouncementRecord) {
    if (!canPublish || busyRef.current || entry.status !== 'draft') {
      return;
    }

    setSelectedEntry(entry);
    setFormError(null);
    setPanelMode('publish');
  }

  function openArchive(entry: AnnouncementRecord) {
    if (!canArchive || busyRef.current || entry.status === 'archived') {
      return;
    }

    setSelectedEntry(entry);
    setFormError(null);
    setPanelMode('archive');
  }

  function openDelete(entry: AnnouncementRecord) {
    if (!canDelete || busyRef.current) return;

    setSelectedEntry(entry);
    setFormError(null);
    setPanelMode('delete');
  }

  function openConfirmations(entry: AnnouncementRecord) {
    if (
      !canViewConfirmations ||
      !entry.requiresConfirmation ||
      busyRef.current
    ) {
      return;
    }

    setSelectedEntry(entry);
    setFormError(null);
    setPanelMode('confirmations');
  }

  function updateForm(values: Partial<AnnouncementInput>) {
    if ('audience' in values && !canManageAudience) return;
    setForm((previous) => ({
      ...previous,
      ...values,
    }));
  }

  async function runAction<T>(
    action: () => Promise<T>,
    onSuccess: (result: T) => void,
  ): Promise<boolean> {
    if (!sessionKey || !canView || busyRef.current) {
      return false;
    }

    const session = sessionKey;

    busyRef.current = true;
    setBusy(true);
    setFormError(null);
    setNotice(null);

    try {
      const result = await action();

      if (!mountedRef.current || sessionRef.current !== session) {
        return false;
      }

      onSuccess(result);

      return true;
    } catch (error) {
      if (mountedRef.current && sessionRef.current === session) {
        setFormError(announcementsService.getAnnouncementsErrorMessage(error));
      }

      return false;
    } finally {
      busyRef.current = false;

      if (mountedRef.current) {
        setBusy(false);
      }
    }
  }

  function finish(message: string, entry?: AnnouncementRecord) {
    setNotice(message);

    if (entry) {
      setSelectedEntry(entry);
      setPanelMode('details');
    } else {
      setSelectedEntry(null);
      setPanelMode('none');
    }

    refresh();
  }

  async function saveAnnouncement() {
    if (!canManageAudience) {
      const original =
        panelMode === 'edit'
          ? selectedEntry?.audience
          : createAnnouncementInput().audience;
      if (JSON.stringify(form.audience) !== JSON.stringify(original)) {
        setFormError(
          'Uprawnienia do odbiorców zmieniły się. Otwórz formularz ponownie.',
        );
        return false;
      }
    }
    if (panelMode === 'create' && canCreate) {
      return runAction(
        () => announcementsService.createAnnouncement(form),
        (entry) => {
          finish('Utworzono ogłoszenie.', entry);
        },
      );
    }

    if (panelMode === 'edit' && canEdit && selectedEntry) {
      const id = selectedEntry.id;

      return runAction(
        () => announcementsService.updateAnnouncement(id, form),
        (entry) => {
          finish('Zapisano zmiany ogłoszenia.', entry);
        },
      );
    }

    return false;
  }

  async function publishSelected() {
    if (!canPublish || !selectedEntry || selectedEntry.status !== 'draft') {
      return false;
    }

    const id = selectedEntry.id;

    return runAction(
      () => announcementsService.publishAnnouncement(id),
      (entry) => {
        finish('Opublikowano ogłoszenie.', entry);
      },
    );
  }

  async function publishNow() {
    if (
      !canPublish ||
      !canEdit ||
      !selectedEntry ||
      getAnnouncementStatus(selectedEntry) !== 'scheduled'
    )
      return false;
    const entry = selectedEntry;
    const now = Date.now();
    return runAction(
      () =>
        announcementsService.updateAnnouncement(entry.id, {
          title: entry.title,
          description: entry.description,
          priority: entry.priority,
          audience: entry.audience,
          visibleFrom: now,
          visibleUntil: entry.visibleUntil?.toMillis() ?? null,
          deadline: entry.deadline?.toMillis() ?? null,
          pinned: entry.pinned,
          requiresConfirmation: entry.requiresConfirmation,
        }),
      (updated) => finish('Opublikowano ogłoszenie.', updated),
    );
  }

  async function archiveSelected() {
    if (!canArchive || !selectedEntry) {
      return false;
    }

    const id = selectedEntry.id;

    return runAction(
      () => announcementsService.archiveAnnouncement(id),
      () => {
        finish('Zarchiwizowano ogłoszenie.');
      },
    );
  }

  async function deleteSelected() {
    if (!canDelete || !selectedEntry) {
      return false;
    }

    const id = selectedEntry.id;

    return runAction(
      () => announcementsService.deleteAnnouncement(id),
      () => {
        finish('Usunięto ogłoszenie.');
      },
    );
  }

  async function togglePinned(entry: AnnouncementRecord) {
    if (!canEdit) return false;

    return runAction(
      () => announcementsService.setAnnouncementPinned(entry.id, !entry.pinned),
      (updated) => {
        finish(
          updated.pinned ? 'Przypięto ogłoszenie.' : 'Odpięto ogłoszenie.',
          updated,
        );
      },
    );
  }

  async function confirmSelected() {
    if (
      !canConfirm ||
      !selectedEntry ||
      !selectedEntry.requiresConfirmation ||
      confirmationEntryId !== selectedEntry.id ||
      !confirmation ||
      confirmation.applicable === false ||
      confirmation.confirmed ||
      confirmationLoading ||
      getAnnouncementStatus(selectedEntry, Date.now()) !== 'published'
    ) {
      return false;
    }

    const id = selectedEntry.id;

    return runAction(
      () => announcementsService.confirmAnnouncement(id),
      (result) => {
        setConfirmation({
          applicable: true,
          confirmed: true,
          confirmedAt: result.confirmedAt,
        });

        setNotice('Potwierdzono zapoznanie się z ogłoszeniem.');
      },
    );
  }

  async function loadMoreConfirmations() {
    if (
      !canViewConfirmations ||
      !selectedEntry ||
      !confirmations?.hasMore ||
      !confirmations.nextCursor ||
      confirmationsLoading
    ) {
      return false;
    }

    const id = selectedEntry.id;
    const cursor = confirmations.nextCursor;

    return runAction(
      () => announcementsService.getAnnouncementConfirmations(id, cursor),
      (page) => {
        setConfirmations((previous) => {
          const unique = new Map(
            (previous?.items ?? []).map((item) => [item.id, item]),
          );

          page.items.forEach((item) => {
            unique.set(item.id, item);
          });

          return {
            ...page,
            items: Array.from(unique.values()),
          };
        });
      },
    );
  }

  function changeManage(value: boolean) {
    if (busyRef.current) return;

    setManage(canManage && value);
    setFilter('all');
    setSearch('');
    closePanel();
  }

  const confirmationApplicable =
    selectedEntry !== null &&
    confirmationEntryId === selectedEntry.id &&
    confirmation !== null &&
    confirmation.applicable !== false;

  return {
    youth,
    ready: youth.ready,
    canView,
    canManageAudience,
    canManage,
    canCreate,
    canEdit,
    canPublish,
    canArchive,
    canDelete,
    canConfirm:
      canConfirm &&
      (!selectedEntry || (confirmationApplicable && !confirmationLoading)),
    confirmationApplicable,
    canViewConfirmations,
    manage: activeManage,
    setManage: changeManage,
    filter: activeFilter,
    setFilter,
    search,
    setSearch,
    now,
    entries,
    visibleEntries,
    totalLoaded: entries.length,
    dataReady,
    loading,
    loadingMore,
    hasMore,
    error,
    refresh,
    loadMore,
    panelMode,
    selectedEntry: canView ? selectedEntry : null,
    form,
    setForm,
    updateForm,
    audienceOptions,
    audienceLoading,
    audienceError,
    confirmation,
    confirmationLoading,
    confirmations,
    confirmationsLoading,
    loadMoreConfirmations,
    busy,
    formError,
    notice,
    clearFormError: () => setFormError(null),
    clearNotice: () => setNotice(null),
    openCreate,
    openDetails,
    openEdit,
    openPublish,
    openArchive,
    openDelete,
    openConfirmations,
    closePanel,
    saveAnnouncement,
    publishSelected,
    publishNow,
    archiveSelected,
    deleteSelected,
    togglePinned,
    confirmSelected,
  };
}

export type UseYouthAnnouncementsReturn = ReturnType<
  typeof useYouthAnnouncements
>;

export default useYouthAnnouncements;

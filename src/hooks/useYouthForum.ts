import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useYouth } from './useYouth';
import { forumService, type ForumPage } from '../services/forumService';
import {
  FORUM_PERMISSIONS,
  createForumThreadInput,
  canEditForumThread,
  canEditForumReply,
  canDeleteForumReply,
  canReplyToForumThread,
  sortForumThreads,
  sortForumReplies,
  type ForumReactionEmoji,
  type ForumThread,
  type ForumReply,
  type ForumReport,
  type ForumThreadInput,
  type ForumReportInput,
  type ForumCapabilities,
  type ForumCategory,
  type ForumFilter,
  type ForumSort,
  type ForumReportStatus,
} from '../types/forum';

export type ForumPanelMode =
  | 'none'
  | 'create'
  | 'thread'
  | 'editThread'
  | 'deleteThread'
  | 'editReply'
  | 'deleteReply'
  | 'closeThread'
  | 'reopenThread'
  | 'archiveThread'
  | 'report'
  | 'reports';

interface ForumResource<T> {
  key: string;
  items: T[];
  cursor: string | null;
  hasMore: boolean;
  loading: boolean;
  error: string | null;
}

function emptyResource<T>(key = '', loading = false): ForumResource<T> {
  return {
    key,
    items: [],
    cursor: null,
    hasMore: false,
    loading,
    error: null,
  };
}

function mergeItems<T extends { id: string }>(
  previous: T[],
  incoming: T[],
): T[] {
  const unique = new Map(previous.map((item) => [item.id, item]));

  incoming.forEach((item) => {
    unique.set(item.id, item);
  });

  return Array.from(unique.values());
}

export function useYouthForum() {
  const youth = useYouth();

  const canView = youth.access.forum;

  const capabilities: ForumCapabilities = {
    canView,
    canCreate: canView && youth.has(FORUM_PERMISSIONS.create),
    canReply: canView && youth.has(FORUM_PERMISSIONS.reply),
    canEditOwn: canView && youth.has(FORUM_PERMISSIONS.editOwn),
    canDeleteOwn: canView && youth.has(FORUM_PERMISSIONS.deleteOwn),
    canArchive:
      canView && youth.canManage && youth.has(FORUM_PERMISSIONS.archive),
    canResolveReports:
      canView && youth.canManage && youth.has(FORUM_PERMISSIONS.resolveReports),
    canModerate:
      canView && youth.canManage && youth.has(FORUM_PERMISSIONS.moderate),
    canPin: canView && youth.canManage && youth.has(FORUM_PERMISSIONS.pin),
    canClose: canView && youth.canManage && youth.has(FORUM_PERMISSIONS.close),
    canDelete:
      canView && youth.canManage && youth.has(FORUM_PERMISSIONS.delete),
    canReport: canView && youth.has(FORUM_PERMISSIONS.report),
    canViewReports:
      canView && youth.canManage && youth.has(FORUM_PERMISSIONS.viewReports),
  };

  const [filter, setFilter] = useState<ForumFilter>('all');

  const [category, setCategory] = useState<ForumCategory | 'all'>('all');

  const [sort, setSort] = useState<ForumSort>('activity');

  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [version, setVersion] = useState(0);

  const [threadsData, setThreadsData] =
    useState<ForumResource<ForumThread>>(emptyResource);

  const [repliesData, setRepliesData] =
    useState<ForumResource<ForumReply>>(emptyResource);

  const [reportsData, setReportsData] =
    useState<ForumResource<ForumReport>>(emptyResource);

  const [panelMode, setPanelMode] = useState<ForumPanelMode>('none');

  const [selectedThread, setSelectedThread] = useState<ForumThread | null>(
    null,
  );

  const [selectedReply, setSelectedReply] = useState<ForumReply | null>(null);

  const [threadForm, setThreadForm] = useState<ForumThreadInput>(
    createForumThreadInput,
  );

  const [replyContent, setReplyContent] = useState('');

  const [editReplyContent, setEditReplyContent] = useState('');

  const [reportReason, setReportReason] = useState('');

  const [reportStatus, setReportStatus] = useState<ForumReportStatus | 'all'>(
    'pending',
  );

  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingMoreReplies, setLoadingMoreReplies] = useState(false);
  const [loadingMoreReports, setLoadingMoreReports] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const mounted = useRef(false);
  const busyRef = useRef(false);

  const moreLocks = useRef(new Set<string>());

  const moreControllers = useRef(new Map<string, AbortController>());

  const replySubmission = useRef<{
    id: string;
    content: string;
    threadId: string;
  } | null>(null);

  const sessionKey = canView
    ? `${youth.userId}:${youth.accountType}:${Object.values(capabilities).join(
        ':',
      )}`
    : '';

  const activeFilter =
    filter === 'archived' && !capabilities.canModerate ? 'all' : filter;

  const threadsKey = sessionKey
    ? JSON.stringify([
        sessionKey,
        activeFilter,
        category,
        sort,
        searchTerm,
        version,
      ])
    : '';

  const selectedThreadId = selectedThread?.id ?? '';

  const repliesKey =
    sessionKey && selectedThreadId
      ? `${sessionKey}:${selectedThreadId}:${version}`
      : '';

  const reportsKey =
    sessionKey && capabilities.canViewReports && panelMode === 'reports'
      ? `${sessionKey}:${reportStatus}:${version}`
      : '';

  const sessionRef = useRef(sessionKey);
  const threadsKeyRef = useRef(threadsKey);
  const repliesKeyRef = useRef(repliesKey);
  const reportsKeyRef = useRef(reportsKey);

  sessionRef.current = sessionKey;
  threadsKeyRef.current = threadsKey;
  repliesKeyRef.current = repliesKey;
  reportsKeyRef.current = reportsKey;

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;

      moreControllers.current.forEach((controller) => controller.abort());
    };
  }, []);

  useEffect(() => {
    setPanelMode('none');
    setSelectedThread(null);
    setSelectedReply(null);
    setThreadForm(createForumThreadInput());
    setReplyContent('');
    setEditReplyContent('');
    setReportReason('');
    setFormError(null);
    setNotice(null);
    setFilter('all');
    setCategory('all');
    setSort('activity');
    setSearch('');
    setSearchTerm('');

    replySubmission.current = null;
  }, [sessionKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchTerm(search.trim().slice(0, 200));
    }, 350);

    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    moreControllers.current.get('threads')?.abort();

    if (!threadsKey) {
      setThreadsData(emptyResource());
      return;
    }

    const controller = new AbortController();

    setThreadsData(emptyResource(threadsKey, true));

    forumService
      .listForumThreads(
        {
          filter: activeFilter,
          category,
          sort,
          search: searchTerm,
        },
        controller.signal,
      )
      .then((page) => {
        if (controller.signal.aborted) return;

        setThreadsData({
          key: threadsKey,
          items: page.items,
          cursor: page.nextCursor,
          hasMore: page.hasMore,
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setThreadsData({
          ...emptyResource<ForumThread>(threadsKey),
          error: forumService.getForumErrorMessage(error),
        });
      });

    return () => controller.abort();
  }, [threadsKey, activeFilter, category, sort, searchTerm]);

  useEffect(() => {
    moreControllers.current.get('replies')?.abort();

    if (!repliesKey || !selectedThreadId) {
      setRepliesData(emptyResource());
      return;
    }

    const controller = new AbortController();

    setRepliesData(emptyResource(repliesKey, true));

    Promise.all([
      forumService.getForumThread(selectedThreadId, controller.signal),
      forumService.listForumReplies(selectedThreadId, null, controller.signal),
    ])
      .then(([thread, page]) => {
        if (controller.signal.aborted) return;

        setSelectedThread(thread);

        setRepliesData({
          key: repliesKey,
          items: page.items,
          cursor: page.nextCursor,
          hasMore: page.hasMore,
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setRepliesData({
          ...emptyResource<ForumReply>(repliesKey),
          error: forumService.getForumErrorMessage(error),
        });
      });

    return () => controller.abort();
  }, [repliesKey, selectedThreadId]);

  useEffect(() => {
    moreControllers.current.get('reports')?.abort();

    if (!reportsKey) {
      setReportsData(emptyResource());
      return;
    }

    const controller = new AbortController();

    setReportsData(emptyResource(reportsKey, true));

    forumService
      .listForumReports(reportStatus, null, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;

        setReportsData({
          key: reportsKey,
          items: page.items,
          cursor: page.nextCursor,
          hasMore: page.hasMore,
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setReportsData({
          ...emptyResource<ForumReport>(reportsKey),
          error: forumService.getForumErrorMessage(error),
        });
      });

    return () => controller.abort();
  }, [reportsKey, reportStatus]);

  const dataReady =
    canView &&
    threadsData.key === threadsKey &&
    !threadsData.loading &&
    !threadsData.error;

  const repliesReady =
    canView &&
    Boolean(repliesKey) &&
    repliesData.key === repliesKey &&
    !repliesData.loading &&
    !repliesData.error;

  const reportsReady =
    capabilities.canViewReports &&
    Boolean(reportsKey) &&
    reportsData.key === reportsKey &&
    !reportsData.loading &&
    !reportsData.error;

  const threads = useMemo(
    () => (dataReady ? sortForumThreads(threadsData.items, sort) : []),
    [dataReady, threadsData.items, sort],
  );

  const replies = useMemo(
    () => (repliesReady ? sortForumReplies(repliesData.items) : []),
    [repliesReady, repliesData.items],
  );

  const reports = reportsReady ? reportsData.items : [];

  const refresh = useCallback(() => {
    setVersion((previous) => previous + 1);
  }, []);

  async function loadPage<T extends { id: string }>(
    name: string,
    resource: ForumResource<T>,
    key: string,
    keyRef: { current: string },
    request: (cursor: string, signal: AbortSignal) => Promise<ForumPage<T>>,
    update: React.Dispatch<React.SetStateAction<ForumResource<T>>>,
    setLoading: (value: boolean) => void,
  ): Promise<boolean> {
    if (
      !key ||
      resource.key !== key ||
      resource.loading ||
      resource.error ||
      !resource.hasMore ||
      !resource.cursor ||
      moreLocks.current.has(name) ||
      busyRef.current
    ) {
      return false;
    }

    const controller = new AbortController();

    moreLocks.current.add(name);
    moreControllers.current.set(name, controller);
    setLoading(true);

    try {
      const page = await request(resource.cursor, controller.signal);

      if (controller.signal.aborted || keyRef.current !== key) {
        return false;
      }

      if (page.hasMore && page.nextCursor === resource.cursor) {
        throw new Error('Nieprawidłowa paginacja.');
      }

      update((previous) =>
        previous.key !== key
          ? previous
          : {
              ...previous,
              items: mergeItems(previous.items, page.items),
              cursor: page.nextCursor,
              hasMore: page.hasMore,
            },
      );

      return true;
    } catch (error) {
      if (!controller.signal.aborted && keyRef.current === key) {
        setFormError(forumService.getForumErrorMessage(error));
      }

      return false;
    } finally {
      if (moreControllers.current.get(name) === controller) {
        moreControllers.current.delete(name);
        moreLocks.current.delete(name);

        if (mounted.current) {
          setLoading(false);
        }
      }
    }
  }

  function loadMore() {
    return loadPage(
      'threads',
      threadsData,
      threadsKey,
      threadsKeyRef,
      (cursor, signal) =>
        forumService.listForumThreads(
          {
            filter: activeFilter,
            category,
            sort,
            search: searchTerm,
            cursor,
          },
          signal,
        ),
      setThreadsData,
      setLoadingMore,
    );
  }

  function loadMoreReplies() {
    return loadPage(
      'replies',
      repliesData,
      repliesKey,
      repliesKeyRef,
      (cursor, signal) =>
        forumService.listForumReplies(selectedThreadId, cursor, signal),
      setRepliesData,
      setLoadingMoreReplies,
    );
  }

  function loadMoreReports() {
    return loadPage(
      'reports',
      reportsData,
      reportsKey,
      reportsKeyRef,
      (cursor, signal) =>
        forumService.listForumReports(reportStatus, cursor, signal),
      setReportsData,
      setLoadingMoreReports,
    );
  }

  function closePanel() {
    if (busyRef.current) return;

    setPanelMode('none');
    setSelectedThread(null);
    setSelectedReply(null);
    setReplyContent('');
    setEditReplyContent('');
    setReportReason('');
    setFormError(null);

    replySubmission.current = null;
  }

  function openCreate() {
    if (!capabilities.canCreate || busyRef.current) {
      return;
    }

    setSelectedThread(null);
    setSelectedReply(null);
    setThreadForm(createForumThreadInput());
    setFormError(null);
    setPanelMode('create');
  }

  function openThread(thread: ForumThread) {
    if (!canView || busyRef.current) return;

    if (thread.status === 'archived' && !capabilities.canModerate) {
      return;
    }

    setSelectedThread(thread);
    setSelectedReply(null);
    setReplyContent('');
    setFormError(null);
    setPanelMode('thread');

    replySubmission.current = null;
  }

  function canEditThread(thread: ForumThread) {
    return canEditForumThread(thread, youth.userId, capabilities);
  }

  function canDeleteThread(thread: ForumThread) {
    return (
      canView &&
      (capabilities.canDelete ||
        capabilities.canModerate ||
        (capabilities.canDeleteOwn &&
          thread.author.id === youth.userId &&
          thread.status === 'open'))
    );
  }

  function canEditReply(reply: ForumReply) {
    return (
      selectedThread !== null &&
      canEditForumReply(reply, selectedThread, youth.userId, capabilities)
    );
  }

  function canDeleteReply(reply: ForumReply) {
    return (
      selectedThread !== null &&
      canDeleteForumReply(reply, selectedThread, youth.userId, capabilities)
    );
  }

  function openEditThread(thread: ForumThread) {
    if (!canEditThread(thread) || busyRef.current) {
      return;
    }

    setSelectedThread(thread);

    setThreadForm({
      title: thread.title,
      content: thread.content,
      category: thread.category,
    });

    setFormError(null);
    setPanelMode('editThread');
  }

  function openDeleteThread(thread: ForumThread) {
    if (!canDeleteThread(thread) || busyRef.current) {
      return;
    }

    setSelectedThread(thread);
    setFormError(null);
    setPanelMode('deleteThread');
  }

  function openEditReply(reply: ForumReply) {
    if (!canEditReply(reply) || busyRef.current) {
      return;
    }

    setSelectedReply(reply);
    setEditReplyContent(reply.content);
    setFormError(null);
    setPanelMode('editReply');
  }

  function openDeleteReply(reply: ForumReply) {
    if (!canDeleteReply(reply) || busyRef.current) {
      return;
    }

    setSelectedReply(reply);
    setFormError(null);
    setPanelMode('deleteReply');
  }

  function openCloseThread(thread: ForumThread) {
    if (!capabilities.canClose || thread.status !== 'open' || busyRef.current) {
      return;
    }

    setSelectedThread(thread);
    setFormError(null);
    setPanelMode('closeThread');
  }

  function openReopenThread(thread: ForumThread) {
    if (
      !capabilities.canClose ||
      thread.status !== 'closed' ||
      busyRef.current
    ) {
      return;
    }

    setSelectedThread(thread);
    setFormError(null);
    setPanelMode('reopenThread');
  }

  function openArchiveThread(thread: ForumThread) {
    if (
      !capabilities.canArchive ||
      thread.status === 'archived' ||
      busyRef.current
    ) {
      return;
    }

    setSelectedThread(thread);
    setFormError(null);
    setPanelMode('archiveThread');
  }

  function openReport(thread: ForumThread, reply: ForumReply | null = null) {
    if (
      !capabilities.canReport ||
      busyRef.current ||
      (reply && reply.threadId !== thread.id)
    ) {
      return;
    }

    setSelectedThread(thread);
    setSelectedReply(reply);
    setReportReason('');
    setFormError(null);
    setPanelMode('report');
  }

  function openReports() {
    if (!capabilities.canViewReports || busyRef.current) {
      return;
    }

    setSelectedThread(null);
    setSelectedReply(null);
    setReportStatus('pending');
    setFormError(null);
    setPanelMode('reports');
  }

  function backToThread() {
    if (busyRef.current || !selectedThread) {
      return;
    }

    setSelectedReply(null);
    setFormError(null);
    setPanelMode('thread');
  }

  function updateThreadForm(values: Partial<ForumThreadInput>) {
    setThreadForm((previous) => ({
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

      if (!mounted.current || sessionRef.current !== session) {
        return false;
      }

      onSuccess(result);

      return true;
    } catch (error) {
      if (mounted.current && sessionRef.current === session) {
        setFormError(forumService.getForumErrorMessage(error));
      }

      return false;
    } finally {
      busyRef.current = false;

      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  function finishThread(thread: ForumThread, message: string) {
    setSelectedThread(thread);
    setSelectedReply(null);
    setPanelMode('thread');
    setNotice(message);
    refresh();
  }

  function finishList(message: string) {
    setSelectedThread(null);
    setSelectedReply(null);
    setPanelMode('none');
    setNotice(message);
    refresh();
  }

  async function saveThread() {
    if (panelMode === 'create' && capabilities.canCreate) {
      return runAction(
        () => forumService.createForumThread(threadForm),
        (thread) => {
          finishThread(thread, 'Utworzono nowy wątek.');
        },
      );
    }

    if (
      panelMode === 'editThread' &&
      selectedThread &&
      canEditThread(selectedThread)
    ) {
      const id = selectedThread.id;

      return runAction(
        () => forumService.updateForumThread(id, threadForm),
        (thread) => {
          finishThread(thread, 'Zapisano zmiany wątku.');
        },
      );
    }

    return false;
  }

  async function sendReply() {
    if (
      !selectedThread ||
      panelMode !== 'thread' ||
      !repliesReady ||
      busyRef.current ||
      !canReplyToForumThread(selectedThread, capabilities)
    ) {
      return false;
    }

    const thread = selectedThread;
    const content = replyContent.trim();

    if (!content || content.length > 5000) {
      setFormError('Odpowiedź musi zawierać od 1 do 5000 znaków.');

      return false;
    }

    const previous = replySubmission.current;

    if (
      previous &&
      (previous.threadId !== thread.id || previous.content !== content)
    ) {
      setFormError('Ponów przesłanie tej samej odpowiedzi.');

      return false;
    }

    const submission = previous ?? {
      id: crypto.randomUUID(),
      threadId: thread.id,
      content,
    };

    replySubmission.current = submission;

    return runAction(
      () => forumService.createForumReply(thread.id, content, submission.id),
      (reply) => {
        setRepliesData((previousData) => ({
          ...previousData,
          items: sortForumReplies(mergeItems(previousData.items, [reply])),
        }));

        replySubmission.current = null;

        setReplyContent('');
        setNotice('Dodano odpowiedź.');
        refresh();
      },
    );
  }

  function changeReplyContent(value: string) {
    if (busyRef.current || replySubmission.current) {
      return;
    }

    setReplyContent(value);
  }

  async function saveEditedReply() {
    if (
      !selectedThread ||
      !selectedReply ||
      panelMode !== 'editReply' ||
      !canEditReply(selectedReply)
    ) {
      return false;
    }

    const threadId = selectedThread.id;
    const replyId = selectedReply.id;

    return runAction(
      () => forumService.updateForumReply(threadId, replyId, editReplyContent),
      (reply) => {
        setRepliesData((previous) => ({
          ...previous,
          items: mergeItems(previous.items, [reply]),
        }));

        setSelectedReply(null);
        setEditReplyContent('');
        setPanelMode('thread');
        setNotice('Zapisano zmiany odpowiedzi.');
        refresh();
      },
    );
  }

  async function deleteSelectedReply() {
    if (
      !selectedThread ||
      !selectedReply ||
      panelMode !== 'deleteReply' ||
      !canDeleteReply(selectedReply)
    ) {
      return false;
    }

    const threadId = selectedThread.id;
    const replyId = selectedReply.id;

    return runAction(
      () => forumService.deleteForumReply(threadId, replyId),
      () => {
        setSelectedReply(null);
        setPanelMode('thread');
        setNotice('Usunięto odpowiedź.');
        refresh();
      },
    );
  }

  async function deleteSelectedThread() {
    if (
      !selectedThread ||
      panelMode !== 'deleteThread' ||
      !canDeleteThread(selectedThread)
    ) {
      return false;
    }

    const id = selectedThread.id;

    return runAction(
      () => forumService.deleteForumThread(id),
      () => {
        finishList('Usunięto wątek.');
      },
    );
  }

  async function togglePinned(thread: ForumThread) {
    if (!capabilities.canPin || thread.status === 'archived') {
      return false;
    }

    return runAction(
      () => forumService.setForumThreadPinned(thread.id, !thread.pinned),
      (updated) => {
        setThreadsData((previous) => ({
          ...previous,
          items: mergeItems(previous.items, [updated]),
        }));

        if (selectedThread?.id === updated.id) {
          setSelectedThread(updated);
        }

        setNotice(updated.pinned ? 'Przypięto wątek.' : 'Odpięto wątek.');

        refresh();
      },
    );
  }

  async function closeSelectedThread() {
    if (
      !capabilities.canClose ||
      selectedThread?.status !== 'open' ||
      panelMode !== 'closeThread'
    ) {
      return false;
    }

    const id = selectedThread.id;

    return runAction(
      () => forumService.closeForumThread(id),
      (thread) => {
        finishThread(thread, 'Zamknięto dyskusję.');
      },
    );
  }

  async function reopenSelectedThread() {
    if (
      !capabilities.canClose ||
      selectedThread?.status !== 'closed' ||
      panelMode !== 'reopenThread'
    ) {
      return false;
    }

    const id = selectedThread.id;

    return runAction(
      () => forumService.reopenForumThread(id),
      (thread) => {
        finishThread(thread, 'Ponownie otwarto dyskusję.');
      },
    );
  }

  async function archiveSelectedThread() {
    if (
      !capabilities.canArchive ||
      !selectedThread ||
      panelMode !== 'archiveThread'
    ) {
      return false;
    }

    const id = selectedThread.id;

    return runAction(
      () => forumService.archiveForumThread(id),
      () => {
        finishList('Zarchiwizowano wątek.');
      },
    );
  }

  async function submitReport() {
    if (!capabilities.canReport || !selectedThread || panelMode !== 'report') {
      return false;
    }

    const input: ForumReportInput = {
      threadId: selectedThread.id,
      replyId: selectedReply?.id ?? null,
      reason: reportReason,
    };

    return runAction(
      () => forumService.reportForumContent(input),
      () => {
        setSelectedReply(null);
        setReportReason('');
        setPanelMode('thread');
        setNotice('Zgłoszenie zostało przekazane moderatorom.');
      },
    );
  }

  async function resolveReport(
    reportId: string,
    status: 'resolved' | 'dismissed',
    resolution: string,
  ) {
    if (
      !capabilities.canResolveReports ||
      !capabilities.canViewReports ||
      panelMode !== 'reports'
    ) {
      return false;
    }

    return runAction(
      () => forumService.resolveForumReport(reportId, status, resolution),
      () => {
        setNotice('Rozpatrzono zgłoszenie.');
        refresh();
      },
    );
  }

  async function reactToContent(
    threadId: string,
    replyId: string | null,
    emoji: ForumReactionEmoji,
    active: boolean,
  ) {
    const thread =
      selectedThread?.id === threadId
        ? selectedThread
        : threads.find((item) => item.id === threadId);
    if (!thread || !capabilities.canReply || thread.status !== 'open') {
      throw new Error('Nie możesz reagować na tę treść.');
    }
    if (
      replyId !== null &&
      (selectedThread?.id !== threadId ||
        !replies.some((item) => item.id === replyId && !item.deleted))
    ) {
      throw new Error('Odpowiedź jest niedostępna.');
    }
    const session = sessionKey;
    const result = await forumService.setForumReaction({
      threadId,
      replyId,
      emoji,
      active,
    });
    if (!mounted.current || sessionRef.current !== session) return;
    if (replyId === null) {
      setThreadsData((previous) => ({
        ...previous,
        items: previous.items.map((item) =>
          item.id === threadId
            ? { ...item, reactions: result.reactions }
            : item,
        ),
      }));
      setSelectedThread((previous) =>
        previous?.id === threadId
          ? { ...previous, reactions: result.reactions }
          : previous,
      );
    } else {
      setRepliesData((previous) => ({
        ...previous,
        items: previous.items.map((item) =>
          item.id === replyId && item.threadId === threadId
            ? { ...item, reactions: result.reactions }
            : item,
        ),
      }));
    }
  }

  const canReplySelected =
    repliesReady &&
    selectedThread !== null &&
    canReplyToForumThread(selectedThread, capabilities);

  return {
    youth,
    ready: youth.ready,
    canView,
    capabilities,
    userId: youth.userId,
    filter: activeFilter,
    setFilter,
    category,
    setCategory,
    sort,
    setSort,
    search,
    setSearch,
    searchTerm,
    threads,
    visibleThreads: threads,
    totalLoaded: threads.length,
    replies,
    reports,
    dataReady,
    repliesReady,
    reportsReady,
    loading: canView && (threadsData.key !== threadsKey || threadsData.loading),
    repliesLoading:
      Boolean(repliesKey) &&
      (repliesData.key !== repliesKey || repliesData.loading),
    reportsLoading:
      Boolean(reportsKey) &&
      (reportsData.key !== reportsKey || reportsData.loading),
    error: canView && threadsData.key === threadsKey ? threadsData.error : null,
    repliesError: repliesData.key === repliesKey ? repliesData.error : null,
    reportsError: reportsData.key === reportsKey ? reportsData.error : null,
    hasMore: dataReady && threadsData.hasMore,
    hasMoreReplies: repliesReady && repliesData.hasMore,
    hasMoreReports: reportsReady && reportsData.hasMore,
    loadingMore,
    loadingMoreReplies,
    loadingMoreReports,
    loadMore,
    loadMoreReplies,
    loadMoreReports,
    refresh,
    panelMode,
    selectedThread: canView ? selectedThread : null,
    selectedReply: canView ? selectedReply : null,
    threadForm,
    setThreadForm,
    updateThreadForm,
    replyContent,
    setReplyContent: changeReplyContent,
    replySubmissionLocked: replySubmission.current !== null,
    editReplyContent,
    setEditReplyContent,
    reportReason,
    setReportReason,
    reportStatus,
    setReportStatus,
    busy,
    formError,
    notice,
    clearNotice: () => setNotice(null),
    clearFormError: () => setFormError(null),
    reactToContent,
    canReplySelected,
    canEditThread,
    canDeleteThread,
    canEditReply,
    canDeleteReply,
    openCreate,
    openThread,
    openEditThread,
    openDeleteThread,
    openEditReply,
    openDeleteReply,
    openCloseThread,
    openReopenThread,
    openArchiveThread,
    openReport,
    openReports,
    closePanel,
    backToThread,
    saveThread,
    sendReply,
    saveEditedReply,
    deleteSelectedReply,
    deleteSelectedThread,
    togglePinned,
    closeSelectedThread,
    reopenSelectedThread,
    archiveSelectedThread,
    submitReport,
    resolveReport,
  };
}

export type UseYouthForumReturn = ReturnType<typeof useYouthForum>;

export default useYouthForum;

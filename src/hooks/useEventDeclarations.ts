import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS } from '../config/permissions';
import {
  getEventAudience,
  isEventAudienceUser,
  type EventRecord,
} from '../types/event';
import {
  calculateEventDeclarationDetailedStatistics,
  filterEventDeclarationMembers,
  getEventDeclarationStatus,
  isEventDeclarationStatus,
  isEventDeclarationFilter,
  isEventDeclarationGroupFilter,
  type EventDeclaration,
  type EventDeclarationStatus,
  type EventDeclarationFilter,
  type EventDeclarationGroupFilter,
} from '../types/eventDeclaration';
import {
  canDeclareEventParticipation,
  isEligibleEventDeclarationMember,
  isEventDeclarationRecipient,
  isEventDeclarationClosed,
  getEventDeclarationDeadline,
  subscribeOwnEventDeclaration,
  subscribeEventDeclarations,
  saveEventDeclaration,
  withdrawEventDeclaration,
  buildEventDeclarationMembers,
  type EventDeclarationRecipient,
  type EventDeclarationUser,
} from '../services/eventDeclarationsService';

interface UseEventDeclarationsOptions {
  event: EventRecord | null;
  recipients?: readonly EventDeclarationRecipient[];
  enabled?: boolean;
}

interface DeclarationState {
  key: string;
  own: EventDeclaration | null;
  declarations: EventDeclaration[];
  loading: boolean;
  error: string | null;
}

interface OperationState {
  key: string;
  busy: boolean;
  error: string | null;
  success: string | null;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Nie udało się wykonać operacji.';
}

export function useEventDeclarations({
  event,
  recipients,
  enabled = true,
}: UseEventDeclarationsOptions) {
  const {
    user,
    firebaseUser,
    initialized,
    loading: authLoading,
    isAuthenticated,
    isActive,
    isEmailVerified,
    requiresEmailVerification,
    requiresOnboarding,
    error: authError,
  } = useAuth();

  const {
    permissions,
    isAdministrator,
    loading: permissionsLoading,
    error: permissionsError,
  } = usePermissions();

  const [now, setNow] = useState(() => new Date());

  const [search, setSearch] = useState('');

  const [filter, setFilterState] = useState<EventDeclarationFilter>('all');

  const [groupFilter, setGroupFilterState] =
    useState<EventDeclarationGroupFilter>('all');

  const [refreshVersion, setRefreshVersion] = useState(0);

  const [state, setState] = useState<DeclarationState>({
    key: '',
    own: null,
    declarations: [],
    loading: false,
    error: null,
  });

  const [operation, setOperation] = useState<OperationState>({
    key: '',
    busy: false,
    error: null,
    success: null,
  });

  const mounted = useRef(false);
  const operationVersion = useRef(0);
  const operationLock = useRef(false);
  const activeKey = useRef('');

  const userId = user?.id ?? '';
  const eventId = event?.id ?? '';

  const ready = initialized && !authLoading && !permissionsLoading;

  const sessionValid = Boolean(
    ready &&
      isAuthenticated &&
      isActive &&
      isEmailVerified &&
      !requiresEmailVerification &&
      !requiresOnboarding &&
      !authError &&
      !permissionsError &&
      user &&
      firebaseUser &&
      user.id === firebaseUser.uid &&
      user.status === 'active' &&
      user.mustChangePassword === false
  );

  const declarationUser = useMemo<EventDeclarationUser | null>(() => {
    if (!user) {
      return null;
    }

    return {
      id: user.id,
      accountType: user.accountType,
      status: user.status,
      protected: user.protected,
      mustChangePassword: user.mustChangePassword,
      roleIds: user.roleIds,
      individualPermissions: user.individualPermissions,
    };
  }, [user]);

  const declarationsEnabled = event?.declarationsEnabled === true;

  const isPublished = event?.publicationStatus === 'published';

  const isCancelled = event?.publicationStatus === 'cancelled';

  const deadline = useMemo(
    () => (event ? getEventDeclarationDeadline(event) : null),
    [event]
  );

  const hasValidDeadline = deadline !== null;

  const deadlinePassed = Boolean(
    deadline && now.getTime() >= deadline.getTime()
  );

  const hasEventsPermission =
    isAdministrator || permissions.includes(PERMISSIONS.EVENTS_VIEW);

  const hasCalendarPermission =
    isAdministrator ||
    permissions.includes(PERMISSIONS.CALENDAR_VIEW) ||
    ((user?.accountType === 'mdp' || user?.accountType === 'osp_management') &&
      permissions.includes(PERMISSIONS.YOUTH_VIEW) &&
      permissions.includes(PERMISSIONS.YOUTH_CALENDAR_VIEW));

  const isAuthor = Boolean(event && userId && event.createdBy === userId);

  const isRecipient = Boolean(
    event &&
      declarationUser &&
      isEventAudienceUser(getEventAudience(event), declarationUser)
  );

  const isEligibleMember = Boolean(
    declarationUser && isEligibleEventDeclarationMember(declarationUser)
  );

  const isEligibleRecipient = Boolean(
    event &&
      declarationUser &&
      isEventDeclarationRecipient(event, declarationUser)
  );

  const isMdpMember = Boolean(
    isEligibleMember && declarationUser?.accountType === 'mdp'
  );

  const canViewStatistics = Boolean(
    enabled &&
      sessionValid &&
      event &&
      declarationsEnabled &&
      hasEventsPermission &&
      (isAuthor || isAdministrator)
  );

  const canViewOwnDeclaration = Boolean(
    enabled &&
      sessionValid &&
      event &&
      declarationsEnabled &&
      isPublished &&
      isEligibleRecipient &&
      hasCalendarPermission
  );

  const canDeclare = Boolean(
    canViewOwnDeclaration &&
      event &&
      declarationUser &&
      canDeclareEventParticipation(event, declarationUser, now)
  );

  const canView = canViewStatistics || canViewOwnDeclaration;

  const isClosed = Boolean(
    event && declarationsEnabled && isEventDeclarationClosed(event, now)
  );

  const recipientsAvailable = recipients !== undefined;

  const subscriptionKey = JSON.stringify([
    userId,
    eventId,
    sessionValid,
    canViewStatistics,
    canViewOwnDeclaration,
    refreshVersion,
  ]);

  const sessionKey = JSON.stringify([
    userId,
    eventId,
    sessionValid,
    canViewStatistics,
    canViewOwnDeclaration,
  ]);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      operationVersion.current += 1;
      operationLock.current = false;
    };
  }, []);

  useEffect(() => {
    activeKey.current = sessionKey;

    operationVersion.current += 1;

    operationLock.current = false;

    setOperation({
      key: sessionKey,
      busy: false,
      error: null,
      success: null,
    });

    setSearch('');
    setFilterState('all');
    setGroupFilterState('all');
  }, [sessionKey]);

  useEffect(() => {
    if (!enabled || !eventId || !declarationsEnabled || !canView) {
      return;
    }

    setNow(new Date());

    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setNow(new Date());
      }
    };

    const handleFocus = () => {
      setNow(new Date());
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(timer);

      document.removeEventListener('visibilitychange', handleVisibilityChange);

      window.removeEventListener('focus', handleFocus);
    };
  }, [enabled, eventId, declarationsEnabled, canView]);

  useEffect(() => {
    let active = true;

    const subscriptions: (() => void)[] = [];

    let own: EventDeclaration | null = null;

    let declarations: EventDeclaration[] = [];

    let ownReady = !canViewOwnDeclaration;

    let statisticsReady = !canViewStatistics;

    const stop = () => {
      active = false;

      for (const unsubscribe of subscriptions) {
        unsubscribe();
      }

      subscriptions.length = 0;
    };

    if (!canView || !eventId) {
      setState({
        key: subscriptionKey,
        own: null,
        declarations: [],
        loading: false,
        error: null,
      });

      return stop;
    }

    setState({
      key: subscriptionKey,
      own: null,
      declarations: [],
      loading: true,
      error: null,
    });

    const publishState = () => {
      if (!active) {
        return;
      }

      setState({
        key: subscriptionKey,
        own,
        declarations,
        loading: !ownReady || !statisticsReady,
        error: null,
      });
    };

    const handleError = (error: unknown) => {
      if (!active) {
        return;
      }

      stop();

      setState({
        key: subscriptionKey,
        own: null,
        declarations: [],
        loading: false,
        error: getErrorMessage(error),
      });
    };

    try {
      if (canViewOwnDeclaration) {
        const unsubscribe = subscribeOwnEventDeclaration(
          eventId,
          (declaration) => {
            if (!active) {
              return;
            }

            own = declaration;
            ownReady = true;

            publishState();
          },
          handleError
        );

        if (active) {
          subscriptions.push(unsubscribe);
        } else {
          unsubscribe();
        }
      }

      if (active && canViewStatistics) {
        const unsubscribe = subscribeEventDeclarations(
          eventId,
          (items) => {
            if (!active) {
              return;
            }

            declarations = items;
            statisticsReady = true;

            publishState();
          },
          handleError
        );

        if (active) {
          subscriptions.push(unsubscribe);
        } else {
          unsubscribe();
        }
      }
    } catch (error) {
      handleError(error);
    }

    return stop;
  }, [
    eventId,
    canView,
    canViewOwnDeclaration,
    canViewStatistics,
    subscriptionKey,
  ]);

  const stateCurrent = state.key === subscriptionKey;

  const operationCurrent = operation.key === sessionKey;

  const loading = Boolean(canView && (!stateCurrent || state.loading));

  const error = canView && stateCurrent ? state.error : null;

  const busy = operationCurrent && operation.busy;

  const operationError = operationCurrent ? operation.error : null;

  const success = operationCurrent ? operation.success : null;

  const ownDeclaration =
    canViewOwnDeclaration && stateCurrent && !error ? state.own : null;

  const declarations = useMemo(() => {
    if (!canViewStatistics || !stateCurrent || error) {
      return [];
    }

    return state.declarations;
  }, [canViewStatistics, stateCurrent, state.declarations, error]);

  const ownStatus = getEventDeclarationStatus(ownDeclaration);

  const statisticsReady = Boolean(
    canViewStatistics && recipientsAvailable && !loading && !error
  );

  const statisticsUnavailable = Boolean(
    canViewStatistics && !loading && !error && !recipientsAvailable
  );

  const members = useMemo(() => {
    if (!event || !statisticsReady || recipients === undefined) {
      return [];
    }

    return buildEventDeclarationMembers(event, declarations, recipients);
  }, [event, statisticsReady, declarations, recipients]);

  const statistics = useMemo(
    () => calculateEventDeclarationDetailedStatistics(members),
    [members]
  );

  const groupStatistics = statistics.groups;

  const filteredMembers = useMemo(
    () => filterEventDeclarationMembers(members, search, filter, groupFilter),
    [members, search, filter, groupFilter]
  );

  const respondedMembers = useMemo(
    () => members.filter((member) => isEventDeclarationStatus(member.status)),
    [members]
  );

  const unansweredMembers = useMemo(
    () => members.filter((member) => member.status === 'none'),
    [members]
  );

  const yesMembers = useMemo(
    () => members.filter((member) => member.status === 'yes'),
    [members]
  );

  const noMembers = useMemo(
    () => members.filter((member) => member.status === 'no'),
    [members]
  );

  const canRespond = Boolean(canDeclare && !loading && !error && !busy);

  const canWithdraw = Boolean(canRespond && ownDeclaration !== null);

  const hasOwnDeclaration = ownDeclaration !== null;

  const hasActiveFilters = Boolean(
    search.trim() || filter !== 'all' || groupFilter !== 'all'
  );

  const filters = useMemo(
    () => ({
      search,
      status: filter,
      accountType: groupFilter,
    }),
    [search, filter, groupFilter]
  );

  const closedReason = useMemo(() => {
    if (!declarationsEnabled) {
      return 'Deklaracje udziału są wyłączone.';
    }

    if (isCancelled) {
      return 'Wydarzenie zostało odwołane.';
    }

    if (!isPublished) {
      return 'Deklaracje będą dostępne po opublikowaniu wydarzenia.';
    }

    if (!hasValidDeadline) {
      return 'Nie ustawiono prawidłowego terminu składania deklaracji.';
    }

    if (deadlinePassed) {
      return 'Termin składania deklaracji udziału został zakończony.';
    }

    return null;
  }, [
    declarationsEnabled,
    isCancelled,
    isPublished,
    hasValidDeadline,
    deadlinePassed,
  ]);

  const setFilter = useCallback((value: EventDeclarationFilter) => {
    if (isEventDeclarationFilter(value)) {
      setFilterState(value);
    }
  }, []);

  const setGroupFilter = useCallback((value: EventDeclarationGroupFilter) => {
    if (isEventDeclarationGroupFilter(value)) {
      setGroupFilterState(value);
    }
  }, []);

  const clearMessages = useCallback(() => {
    setOperation((previous) => ({
      ...previous,
      error: null,
      success: null,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setSearch('');
    setFilterState('all');
    setGroupFilterState('all');
  }, []);

  const refresh = useCallback(() => {
    if (!canView || operationLock.current) {
      return;
    }

    clearMessages();

    setNow(new Date());

    setRefreshVersion((previous) => previous + 1);
  }, [canView, clearMessages]);

  const runOperation = useCallback(
    async (
      action: () => Promise<void>,
      successMessage: string
    ): Promise<boolean> => {
      if (
        !mounted.current ||
        operationLock.current ||
        activeKey.current !== sessionKey
      ) {
        return false;
      }

      operationLock.current = true;

      const version = ++operationVersion.current;

      const isCurrent = () =>
        mounted.current &&
        operationVersion.current === version &&
        activeKey.current === sessionKey;

      setOperation({
        key: sessionKey,
        busy: true,
        error: null,
        success: null,
      });

      try {
        await action();

        if (!isCurrent()) {
          return false;
        }

        setOperation({
          key: sessionKey,
          busy: false,
          error: null,
          success: successMessage,
        });

        return true;
      } catch (cause) {
        if (!isCurrent()) {
          return false;
        }

        setNow(new Date());

        setOperation({
          key: sessionKey,
          busy: false,
          error: getErrorMessage(cause),
          success: null,
        });

        return false;
      } finally {
        if (isCurrent()) {
          operationLock.current = false;
        }
      }
    },
    [sessionKey]
  );

  const respond = useCallback(
    async (status: EventDeclarationStatus): Promise<boolean> => {
      if (
        !event ||
        !declarationUser ||
        !canRespond ||
        !isEventDeclarationStatus(status)
      ) {
        return false;
      }

      const currentTime = new Date();

      if (!canDeclareEventParticipation(event, declarationUser, currentTime)) {
        setNow(currentTime);

        return false;
      }

      if (ownStatus === status) {
        return true;
      }

      return runOperation(
        () =>
          saveEventDeclaration({
            eventId: event.id,
            status,
          }),
        status === 'yes'
          ? 'Zapisano deklarację: Będę.'
          : 'Zapisano deklarację: Nie będzie mnie.'
      );
    },
    [event, declarationUser, canRespond, ownStatus, runOperation]
  );

  const withdraw = useCallback(async (): Promise<boolean> => {
    if (!event || !declarationUser || !canWithdraw) {
      return false;
    }

    const currentTime = new Date();

    if (!canDeclareEventParticipation(event, declarationUser, currentTime)) {
      setNow(currentTime);

      return false;
    }

    return runOperation(
      () => withdrawEventDeclaration(event.id),
      'Deklaracja udziału została wycofana.'
    );
  }, [event, declarationUser, canWithdraw, runOperation]);

  const declareYes = useCallback(() => respond('yes'), [respond]);

  const declareNo = useCallback(() => respond('no'), [respond]);

  return {
    ready,
    sessionValid,
    eventId,
    userId,
    now,
    enabled: declarationsEnabled,
    declarationsEnabled,
    isPublished,
    isCancelled,
    isAuthor,
    isAdministrator,
    isRecipient,
    isEligibleMember,
    isEligibleRecipient,
    isMdpMember,
    isClosed,
    closedReason,
    deadline,
    hasValidDeadline,
    deadlinePassed,
    canView,
    canViewStatistics,
    canViewOwnDeclaration,
    canDeclare,
    canRespond,
    canWithdraw,
    hasOwnDeclaration,
    recipientsAvailable,
    statisticsReady,
    statisticsUnavailable,
    loading,
    busy,
    error,
    operationError,
    success,
    ownDeclaration,
    ownStatus,
    declarations,
    members,
    filteredMembers,
    respondedMembers,
    unansweredMembers,
    yesMembers,
    noMembers,
    statistics,
    groupStatistics,
    search,
    filter,
    groupFilter,
    filters,
    hasActiveFilters,
    setSearch,
    setFilter,
    setGroupFilter,
    resetFilters,
    clearMessages,
    refresh,
    respond,
    declareYes,
    declareNo,
    withdraw,
  };
}

export type UseEventDeclarationsResult = ReturnType<
  typeof useEventDeclarations
>;

export default useEventDeclarations;

import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { PERMISSIONS } from '../config/permissions';
import {
  subscribeEvents,
  subscribeEventMembers,
  getEventAuthor,
  createEvent,
  updateEvent,
  publishEvent,
  cancelEvent,
} from '../services/eventsService';
import type { Member } from '../types/member';
import {
  type EventRecord,
  type EventAuthor,
  type EventMode,
  type EventTab,
  type EventFilters,
  type EventFormValues,
  type EventWizardStep,
  type EventParticipantFilters,
  type EventAudience,
  type EventAudienceGroup,
  DEFAULT_EVENT_FILTERS,
  DEFAULT_EVENT_PARTICIPANT_FILTERS,
  EVENT_LIMITS,
  createEventForm,
  eventToForm,
  filterEvents,
  calculateEventStatistics,
  validateEventDetails,
  validateEventParticipants,
  validateEventForm,
  getEventMonthLabel,
  getEventAudience,
  getEventAudienceLabel,
  normalizeEventAudience,
  areEventAudiencesEqual,
  isEventAudienceUser,
  setEventAudienceWholeUnit,
  setEventAudienceGroup,
  setEventAudienceUser,
  clearEventAudienceUsers,
} from '../types/event';

export function useEvents() {
  const auth = useAuth();
  const permissions = usePermissions();

  const ready =
    auth.initialized &&
    !auth.loading &&
    !permissions.loading &&
    auth.isAuthenticated &&
    auth.isActive &&
    !auth.error &&
    !permissions.error;

  const canView = ready && permissions.hasPermission(PERMISSIONS.EVENTS_VIEW);

  const isAdministrator = ready && permissions.isAdministrator;

  const canReadMembers =
    canView && permissions.hasPermission(PERMISSIONS.USERS_VIEW);

  const canManageAudience =
    canReadMembers &&
    permissions.hasPermission(PERMISSIONS.EVENTS_MANAGE_AUDIENCE);

  const canCreate =
    canManageAudience && permissions.hasPermission(PERMISSIONS.EVENTS_CREATE);

  const canEdit =
    canReadMembers && permissions.hasPermission(PERMISSIONS.EVENTS_EDIT);

  const canPublish =
    canView && permissions.hasPermission(PERMISSIONS.EVENTS_PUBLISH);

  const canCancel =
    canView && permissions.hasPermission(PERMISSIONS.EVENTS_CANCEL);

  const canExport =
    canView && permissions.hasPermission(PERMISSIONS.EVENTS_EXPORT);

  const userId = canView ? auth.user?.id ?? '' : '';

  const [mode, setMode] = useState<EventMode>('list');
  const [tab, setTab] = useState<EventTab>('all');
  const [step, setStep] = useState<EventWizardStep>(1);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [author, setAuthor] = useState<EventAuthor | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventFormValues>(createEventForm);

  const [filters, setFilters] = useState<EventFilters>({
    ...DEFAULT_EVENT_FILTERS,
  });

  const [participantFilters, setParticipantFilters] =
    useState<EventParticipantFilters>({
      ...DEFAULT_EVENT_PARTICIPANT_FILTERS,
    });

  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [membersError, setMembersError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [version, setVersion] = useState(0);
  const [loadedUserId, setLoadedUserId] = useState('');
  const [membersUserId, setMembersUserId] = useState('');
  const [now, setNow] = useState(() => new Date());

  const [scrollVersion, setScrollVersion] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const main = document.querySelector<HTMLElement>('.main');
      main?.scrollTo({ top: 0, behavior: 'instant' });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [mode, step, scrollVersion]);

  const operation = useRef(false);
  const operationVersion = useRef(0);
  const sessionUserId = useRef(userId);

  sessionUserId.current = userId;

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    operationVersion.current += 1;
    operation.current = false;

    setSaving(false);
    setMode('list');
    setStep(1);
    setTab('all');
    setSelectedId(null);
    setEditingId(null);
    setForm(createEventForm());
    setFormError('');
    setSuccess('');
    setFilters({ ...DEFAULT_EVENT_FILTERS });
    setParticipantFilters({
      ...DEFAULT_EVENT_PARTICIPANT_FILTERS,
    });

    return () => {
      operationVersion.current += 1;
    };
  }, [userId]);

  useEffect(() => {
    setEvents([]);
    setLoadedUserId('');
    setError('');
    setLoading(Boolean(userId));

    if (!userId || !canView) return;

    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeEvents(
        (data) => {
          if (!active) return;

          setEvents(data);
          setLoadedUserId(userId);
          setLoading(false);
          setError('');
        },
        (cause) => {
          if (!active) return;

          setEvents([]);
          setLoadedUserId('');
          setError(cause.message);
          setLoading(false);
        }
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Nie udało się pobrać wydarzeń.'
      );

      setLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [userId, canView, version]);

  useEffect(() => {
    setMembers([]);
    setMembersUserId('');
    setMembersError('');
    setMembersLoading(Boolean(userId && canReadMembers));

    if (!userId || !canReadMembers) return;

    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeEventMembers(
        (data) => {
          if (!active) return;

          setMembers(data);
          setMembersUserId(userId);
          setMembersLoading(false);
          setMembersError('');
        },
        (cause) => {
          if (!active) return;

          setMembers([]);
          setMembersUserId('');
          setMembersError(cause.message);
          setMembersLoading(false);
        }
      );
    } catch (cause) {
      setMembersError(
        cause instanceof Error
          ? cause.message
          : 'Nie udało się pobrać członków.'
      );

      setMembersLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [userId, canReadMembers, version]);

  useEffect(() => {
    setAuthor(null);

    if (!userId) return;

    let active = true;

    getEventAuthor()
      .then((data) => {
        if (active && data.id === userId) {
          setAuthor(data);
        }
      })
      .catch((cause) => {
        if (!active) return;

        setFormError(
          cause instanceof Error
            ? cause.message
            : 'Nie udało się pobrać danych autora.'
        );
      });

    return () => {
      active = false;
    };
  }, [userId, version]);

  const safeEvents = useMemo(
    () => (canView && userId && loadedUserId === userId ? events : []),
    [canView, userId, loadedUserId, events]
  );

  const safeMembers = useMemo(
    () => (canReadMembers && userId && membersUserId === userId ? members : []),
    [canReadMembers, userId, membersUserId, members]
  );

  const safeAuthor = author?.id === userId ? author : null;

  const selectedEvent =
    safeEvents.find((event) => event.id === selectedId) ?? null;

  const editingEvent =
    safeEvents.find((event) => event.id === editingId) ?? null;

  const filteredEvents = useMemo(
    () => filterEvents(safeEvents, filters, tab, userId, now),
    [safeEvents, filters, tab, userId, now]
  );

  const statistics = useMemo(
    () => calculateEventStatistics(safeEvents, now),
    [safeEvents, now]
  );

  const monthLabel = getEventMonthLabel(now);

  const locations = useMemo(
    () =>
      [...new Set(safeEvents.map((event) => event.location))].sort((a, b) =>
        a.localeCompare(b, 'pl')
      ),
    [safeEvents]
  );

  const authors = useMemo(() => {
    const result = new Map<string, string>();

    safeEvents.forEach((event) => {
      result.set(event.createdBy, event.createdByName);
    });

    return [...result.entries()]
      .map(([value, label]) => ({
        value,
        label,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pl'));
  }, [safeEvents]);

  const participantOptions = useMemo(() => {
    const result = new Map<
      string,
      {
        id: string;
        firstName: string;
        lastName: string;
        accountType: Member['accountType'];
        photoURL: string | null;
        active: boolean;
      }
    >();

    safeMembers.forEach((member) => {
      result.set(member.id, {
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        accountType: member.accountType,
        photoURL: member.photoURL ?? null,
        active: true,
      });
    });

    editingEvent?.participants.forEach((participant) => {
      if (!result.has(participant.memberId)) {
        result.set(participant.memberId, {
          id: participant.memberId,
          firstName: participant.firstName,
          lastName: participant.lastName,
          accountType: participant.accountType,
          photoURL: null,
          active: false,
        });
      }
    });

    return [...result.values()].sort(
      (a, b) =>
        a.lastName.localeCompare(b.lastName, 'pl') ||
        a.firstName.localeCompare(b.firstName, 'pl')
    );
  }, [safeMembers, editingEvent]);

  const audience = useMemo(
    () => normalizeEventAudience(form.audience),
    [form.audience]
  );

  const audienceChanged = useMemo(() => {
    if (!editingEvent) {
      return true;
    }

    return !areEventAudiencesEqual(getEventAudience(editingEvent), audience);
  }, [editingEvent, audience]);

  const selectedParticipants = useMemo(() => {
    if (mode === 'edit' && editingEvent && !audienceChanged) {
      return participantOptions.filter((member) =>
        editingEvent.participantIds.includes(member.id)
      );
    }

    return participantOptions.filter(
      (member) =>
        (member.active || audience.userIds.includes(member.id)) &&
        isEventAudienceUser(audience, member)
    );
  }, [participantOptions, audience, mode, editingEvent, audienceChanged]);

  const selectedParticipantIds = useMemo(
    () => selectedParticipants.map((member) => member.id),
    [selectedParticipants]
  );

  const selectedParticipantIdSet = useMemo(
    () => new Set(selectedParticipantIds),
    [selectedParticipantIds]
  );

  const selectedAudienceMembers = useMemo(
    () =>
      participantOptions.filter(
        (member) =>
          (member.active || audience.userIds.includes(member.id)) &&
          isEventAudienceUser(audience, member)
      ),
    [participantOptions, audience]
  );

  const selectedAudienceCount = selectedAudienceMembers.length;

  const selectedCount = selectedParticipants.length;

  const selectedCustomCount = audience.userIds.length;

  const audienceLabel = getEventAudienceLabel(audience);

  const audienceStatistics = useMemo(
    () => ({
      total: selectedAudienceMembers.length,
      mdp: selectedAudienceMembers.filter(
        (member) => member.accountType === 'mdp'
      ).length,
      osp: selectedAudienceMembers.filter(
        (member) => member.accountType === 'osp'
      ).length,
      ospManagement: selectedAudienceMembers.filter(
        (member) => member.accountType === 'osp_management'
      ).length,
      custom: audience.userIds.length,
    }),
    [selectedAudienceMembers, audience.userIds]
  );

  const availableAudienceStatistics = useMemo(
    () => ({
      total: safeMembers.length,
      mdp: safeMembers.filter((member) => member.accountType === 'mdp').length,
      osp: safeMembers.filter((member) => member.accountType === 'osp').length,
      ospManagement: safeMembers.filter(
        (member) => member.accountType === 'osp_management'
      ).length,
    }),
    [safeMembers]
  );

  const filteredParticipants = useMemo(() => {
    const search = participantFilters.search.trim().toLocaleLowerCase('pl');

    return participantOptions.filter((member) => {
      const selected = isEventAudienceUser(audience, member);

      if (
        !member.active &&
        !audience.userIds.includes(member.id) &&
        !selectedParticipantIdSet.has(member.id)
      ) {
        return false;
      }

      if (
        search &&
        !`${member.firstName} ${member.lastName} ${member.lastName} ${member.firstName}`
          .toLocaleLowerCase('pl')
          .includes(search)
      ) {
        return false;
      }

      if (
        participantFilters.accountType !== 'all' &&
        member.accountType !== participantFilters.accountType
      ) {
        return false;
      }

      if (participantFilters.selection === 'selected' && !selected) {
        return false;
      }

      if (participantFilters.selection === 'unselected' && selected) {
        return false;
      }

      return true;
    });
  }, [
    participantOptions,
    participantFilters,
    audience,
    selectedParticipantIdSet,
  ]);

  const effectiveForm = useMemo<EventFormValues>(
    () => ({
      ...form,
      declarationsEnabled: form.declarationsEnabled === true,
      audience,
      participantIds: selectedParticipantIds,
    }),
    [form, audience, selectedParticipantIds]
  );

  function ownsEvent(event: EventRecord): boolean {
    return isAdministrator || event.createdBy === userId;
  }

  function canEditEvent(event: EventRecord): boolean {
    return (
      canEdit && ownsEvent(event) && event.publicationStatus !== 'cancelled'
    );
  }

  function canPublishEvent(event: EventRecord): boolean {
    return (
      canPublish && ownsEvent(event) && event.publicationStatus === 'draft'
    );
  }

  function canCancelEvent(event: EventRecord): boolean {
    return (
      canCancel && ownsEvent(event) && event.publicationStatus !== 'cancelled'
    );
  }

  function canModifyForm(): boolean {
    if (mode === 'create') return canCreate;
    if (mode === 'edit' && editingEvent) return canEditEvent(editingEvent);
    return false;
  }

  function canChangeAudience(): boolean {
    return (
      canManageAudience &&
      !membersLoading &&
      !membersError &&
      !operation.current &&
      canModifyForm()
    );
  }

  function isCurrentOperation(token: number, actorId: string): boolean {
    return (
      operationVersion.current === token && sessionUserId.current === actorId
    );
  }

  function beginOperation(): number {
    operation.current = true;
    operationVersion.current += 1;

    setSaving(true);
    setFormError('');

    return operationVersion.current;
  }

  function finishOperation(token: number, actorId: string) {
    if (!isCurrentOperation(token, actorId)) {
      return;
    }

    operation.current = false;
    setSaving(false);
  }

  function refresh() {
    if (operation.current) return;

    setVersion((previous) => previous + 1);
  }

  function resetFilters() {
    setFilters({
      ...DEFAULT_EVENT_FILTERS,
    });

    setTab('all');
  }

  function showDetails(id: string) {
    if (
      !canView ||
      loading ||
      error ||
      !userId ||
      loadedUserId !== userId ||
      operation.current ||
      mode !== 'list' ||
      typeof id !== 'string' ||
      !id.trim()
    ) {
      return;
    }

    const eventId = id.trim();

    if (safeEvents.some((event) => event.id === eventId)) {
      setSelectedId(eventId);
    }
  }

  function closeDetails() {
    if (operation.current) return;

    setSelectedId(null);
  }

  function startCreate() {
    if (
      !canCreate ||
      !safeAuthor ||
      membersLoading ||
      membersError ||
      operation.current
    ) {
      return;
    }

    setForm(createEventForm());
    setEditingId(null);
    setSelectedId(null);
    setFormError('');
    setSuccess('');

    setParticipantFilters({
      ...DEFAULT_EVENT_PARTICIPANT_FILTERS,
    });

    setStep(1);
    setMode('create');
  }

  function startEdit(id: string) {
    const event = safeEvents.find((item) => item.id === id);

    if (!event || !canEditEvent(event) || !safeAuthor || operation.current) {
      return;
    }

    setForm({
      ...eventToForm(event),
      declarationsEnabled: event.declarationsEnabled === true,
      audience: normalizeEventAudience(getEventAudience(event)),
      participantIds: [...event.participantIds],
    });

    setEditingId(event.id);
    setSelectedId(null);
    setFormError('');
    setSuccess('');

    setParticipantFilters({
      ...DEFAULT_EVENT_PARTICIPANT_FILTERS,
    });

    setStep(1);
    setMode('edit');
  }

  function closeWizard() {
    if (operation.current) return;

    setMode('list');
    setStep(1);
    setEditingId(null);
    setForm(createEventForm());
    setFormError('');

    setParticipantFilters({
      ...DEFAULT_EVENT_PARTICIPANT_FILTERS,
    });
  }

  function resolveAudienceParticipantIds(
    nextAudience: EventAudience
  ): string[] {
    const normalized = normalizeEventAudience(nextAudience);

    if (
      mode === 'edit' &&
      editingEvent &&
      areEventAudiencesEqual(getEventAudience(editingEvent), normalized)
    ) {
      return [...editingEvent.participantIds];
    }

    return Array.from(
      new Set(
        participantOptions
          .filter(
            (member) =>
              (member.active || normalized.userIds.includes(member.id)) &&
              isEventAudienceUser(normalized, member)
          )
          .map((member) => member.id)
      )
    );
  }

  function updateForm(changes: Partial<EventFormValues>) {
    if (operation.current || !canModifyForm()) {
      return;
    }

    if (
      changes.declarationsEnabled !== undefined &&
      typeof changes.declarationsEnabled !== 'boolean'
    ) {
      setFormError('Nieprawidłowe ustawienie deklaracji udziału.');
      return;
    }

    const hasAudienceChange =
      changes.audience !== undefined || changes.participantIds !== undefined;

    if (hasAudienceChange && !canChangeAudience()) {
      setFormError('Nie masz uprawnień do zmiany odbiorców wydarzenia.');

      return;
    }

    if (hasAudienceChange) {
      const nextAudience = normalizeEventAudience(
        changes.audience ?? {
          ...audience,
          userIds: changes.participantIds ?? audience.userIds,
        }
      );

      const participantIds = resolveAudienceParticipantIds(nextAudience);

      if (nextAudience.userIds.length > EVENT_LIMITS.audienceUsers) {
        setFormError(
          `Możesz wybrać maksymalnie ${EVENT_LIMITS.audienceUsers} spersonalizowanych odbiorców.`
        );

        return;
      }

      if (participantIds.length > EVENT_LIMITS.participants) {
        setFormError(
          `Możesz przypisać maksymalnie ${EVENT_LIMITS.participants} uczestników.`
        );

        return;
      }

      setForm((previous) => ({
        ...previous,
        ...changes,
        audience: nextAudience,
        participantIds,
      }));

      setFormError('');

      return;
    }

    setForm((previous) => ({
      ...previous,
      ...changes,
    }));

    setFormError('');
  }

  function updateAudience(nextAudience: EventAudience) {
    if (!canChangeAudience()) {
      return;
    }

    updateForm({
      audience: normalizeEventAudience(nextAudience),
    });
  }

  function toggleWholeUnit(checked?: boolean) {
    if (!canChangeAudience()) {
      return;
    }

    updateAudience(
      setEventAudienceWholeUnit(audience, checked ?? !audience.wholeUnit)
    );
  }

  function toggleAudienceGroup(group: EventAudienceGroup, checked?: boolean) {
    if (!canChangeAudience()) {
      return;
    }

    updateAudience(
      setEventAudienceGroup(
        audience,
        group,
        checked ?? !audience.accountTypes.includes(group)
      )
    );
  }

  function isParticipantSelected(id: string): boolean {
    const member = participantOptions.find((item) => item.id === id);

    if (!member) {
      return audience.userIds.includes(id);
    }

    return isEventAudienceUser(audience, member);
  }

  function isParticipantSelectedByGroup(id: string): boolean {
    const member = participantOptions.find((item) => item.id === id);

    if (!member) return false;

    return (
      audience.wholeUnit || audience.accountTypes.includes(member.accountType)
    );
  }

  function toggleParticipant(id: string, checked?: boolean) {
    if (!canChangeAudience()) {
      return;
    }

    const member = participantOptions.find((item) => item.id === id);

    if (!member) return;

    const selected = audience.userIds.includes(id);

    const nextChecked = checked ?? !selected;

    if (nextChecked && !member.active && !selected) {
      setFormError('Nie można przypisać nieaktywnego członka.');

      return;
    }

    if (
      audience.wholeUnit ||
      audience.accountTypes.includes(member.accountType)
    ) {
      return;
    }

    updateAudience(setEventAudienceUser(audience, id, nextChecked));
  }

  function selectParticipants(source: typeof participantOptions) {
    if (!canChangeAudience()) {
      return;
    }

    const userIds = new Set(audience.userIds);

    for (const member of source) {
      if (!member.active) {
        continue;
      }

      if (
        audience.wholeUnit ||
        audience.accountTypes.includes(member.accountType)
      ) {
        continue;
      }

      userIds.add(member.id);
    }

    if (userIds.size > EVENT_LIMITS.audienceUsers) {
      setFormError(
        `Możesz wybrać maksymalnie ${EVENT_LIMITS.audienceUsers} spersonalizowanych odbiorców.`
      );

      return;
    }

    updateAudience({
      ...audience,
      userIds: Array.from(userIds),
    });
  }

  function selectVisibleParticipants() {
    selectParticipants(filteredParticipants);
  }

  function selectAllParticipants() {
    selectParticipants(participantOptions);
  }

  function clearCustomParticipants() {
    if (!canChangeAudience()) {
      return;
    }

    updateAudience(clearEventAudienceUsers(audience));
  }

  function clearAudience() {
    if (!canChangeAudience()) {
      return;
    }

    updateAudience({
      wholeUnit: false,
      accountTypes: [],
      userIds: [],
    });
  }

  function clearParticipants() {
    clearAudience();
  }

  function resetParticipantFilters() {
    setParticipantFilters({
      ...DEFAULT_EVENT_PARTICIPANT_FILTERS,
    });
  }

  function validateAudienceSelection(): string | null {
    if (mode === 'edit' && editingEvent && !audienceChanged) {
      return validateEventParticipants(effectiveForm);
    }

    if (!canManageAudience) {
      return 'Nie masz uprawnień do zmiany odbiorców wydarzenia.';
    }

    if (membersLoading) {
      return 'Poczekaj na pobranie listy członków.';
    }

    if (membersError) {
      return membersError;
    }

    if (
      !audience.wholeUnit &&
      audience.accountTypes.length === 0 &&
      audience.userIds.length === 0
    ) {
      return 'Wybierz przynajmniej jedną grupę lub spersonalizowanego odbiorcę.';
    }

    if (audience.userIds.length > EVENT_LIMITS.audienceUsers) {
      return `Możesz wybrać maksymalnie ${EVENT_LIMITS.audienceUsers} spersonalizowanych odbiorców.`;
    }

    if (effectiveForm.participantIds.length > EVENT_LIMITS.participants) {
      return `Możesz przypisać maksymalnie ${EVENT_LIMITS.participants} uczestników.`;
    }

    const unknownUser = audience.userIds.some(
      (id) => !participantOptions.some((member) => member.id === id)
    );

    if (unknownUser) {
      return 'Lista zawiera nieprawidłowego odbiorcę.';
    }

    return validateEventParticipants(effectiveForm);
  }

  function nextStep() {
    if (operation.current || !canModifyForm()) {
      return;
    }

    if (step === 3) {
      return;
    }

    const validation =
      step === 1
        ? validateEventDetails(effectiveForm)
        : validateAudienceSelection();

    if (validation) {
      setFormError(validation);
      return;
    }

    setFormError('');

    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  }

  function previousStep() {
    if (operation.current) return;

    setFormError('');

    if (step === 3) {
      setStep(2);
    } else if (step === 2) {
      setStep(1);
    }
  }

  function goToStep(target: EventWizardStep) {
    if (operation.current) return;

    if (target < step) {
      setStep(target);
      setFormError('');
    }
  }

  async function save(
    publicationStatus: 'draft' | 'published'
  ): Promise<boolean> {
    if (operation.current || !safeAuthor || !userId) {
      return false;
    }

    if (mode !== 'create' && mode !== 'edit') {
      return false;
    }

    if (mode === 'create' && !canCreate) {
      setFormError('Nie masz uprawnień do tworzenia wydarzeń.');

      return false;
    }

    if (mode === 'edit' && (!editingEvent || !canEditEvent(editingEvent))) {
      setFormError('Nie masz uprawnień do edycji wydarzenia.');

      return false;
    }

    if (
      publicationStatus === 'published' &&
      editingEvent?.publicationStatus !== 'published' &&
      !canPublish
    ) {
      setFormError('Nie masz uprawnień do publikacji.');

      return false;
    }

    if (
      editingEvent?.publicationStatus === 'published' &&
      publicationStatus === 'draft'
    ) {
      setFormError('Nie można cofnąć publikacji wydarzenia.');

      return false;
    }

    if (editingEvent && audienceChanged && !canManageAudience) {
      setFormError('Nie masz uprawnień do zmiany odbiorców wydarzenia.');

      return false;
    }

    const validation =
      validateEventDetails(effectiveForm) ||
      validateAudienceSelection() ||
      validateEventForm(effectiveForm);

    if (validation) {
      setFormError(validation);

      return false;
    }

    const actorId = userId;
    const token = beginOperation();

    try {
      let id: string;
      let message: string;

      const input = {
        ...effectiveForm,
        audience: normalizeEventAudience(effectiveForm.audience),
        participantIds: [...effectiveForm.participantIds],
        publicationStatus,
      };

      if (mode === 'edit' && editingId) {
        await updateEvent({
          ...input,
          id: editingId,
        });

        id = editingId;

        message = 'Wydarzenie zostało zaktualizowane.';
      } else {
        id = await createEvent(input);

        message =
          publicationStatus === 'published'
            ? 'Wydarzenie zostało dodane i opublikowane.'
            : 'Wydarzenie zapisano jako wersję roboczą.';
      }

      if (!isCurrentOperation(token, actorId)) {
        return false;
      }

      setSuccess(message);
      setScrollVersion((previous) => previous + 1);
      setMode('list');
      setStep(1);
      setEditingId(null);
      setSelectedId(id);
      setForm(createEventForm());

      setParticipantFilters({
        ...DEFAULT_EVENT_PARTICIPANT_FILTERS,
      });

      return true;
    } catch (cause) {
      if (isCurrentOperation(token, actorId)) {
        setFormError(
          cause instanceof Error
            ? cause.message
            : 'Nie udało się zapisać wydarzenia.'
        );
      }

      return false;
    } finally {
      finishOperation(token, actorId);
    }
  }

  async function publish(id: string): Promise<boolean> {
    const event = safeEvents.find((item) => item.id === id);

    if (!event || !canPublishEvent(event) || operation.current || !userId) {
      return false;
    }

    const actorId = userId;
    const token = beginOperation();

    try {
      await publishEvent(id);

      if (!isCurrentOperation(token, actorId)) {
        return false;
      }

      setSuccess('Wydarzenie zostało opublikowane.');
      setScrollVersion((previous) => previous + 1);

      return true;
    } catch (cause) {
      if (isCurrentOperation(token, actorId)) {
        setFormError(
          cause instanceof Error
            ? cause.message
            : 'Nie udało się opublikować wydarzenia.'
        );
      }

      return false;
    } finally {
      finishOperation(token, actorId);
    }
  }

  async function cancel(id: string, reason: string): Promise<boolean> {
    const event = safeEvents.find((item) => item.id === id);

    if (!event || !canCancelEvent(event) || operation.current || !userId) {
      return false;
    }

    const cancellationReason = reason.trim();

    if (
      cancellationReason.length < 2 ||
      cancellationReason.length > EVENT_LIMITS.cancellationReason
    ) {
      setFormError('Wprowadź poprawny powód odwołania wydarzenia.');

      return false;
    }

    const actorId = userId;
    const token = beginOperation();

    try {
      await cancelEvent(id, cancellationReason);

      if (!isCurrentOperation(token, actorId)) {
        return false;
      }

      setSuccess('Wydarzenie zostało odwołane.');
      setScrollVersion((previous) => previous + 1);

      return true;
    } catch (cause) {
      if (isCurrentOperation(token, actorId)) {
        setFormError(
          cause instanceof Error
            ? cause.message
            : 'Nie udało się odwołać wydarzenia.'
        );
      }

      return false;
    } finally {
      finishOperation(token, actorId);
    }
  }

  return {
    ready,
    userId,
    accountType: auth.user?.accountType ?? null,
    isAdministrator,
    canView,
    canCreate,
    canEdit,
    canPublish,
    canCancel,
    canExport,
    canReadMembers,
    canManageAudience,
    canEditEvent,
    canPublishEvent,
    canCancelEvent,
    canChangeAudience,
    mode,
    tab,
    setTab,
    step,
    now,
    events: safeEvents,
    members: safeMembers,
    declarationRecipients:
      canReadMembers &&
      !membersLoading &&
      !membersError &&
      membersUserId === userId
        ? safeMembers
        : undefined,
    author: safeAuthor,
    selectedEvent,
    editingEvent,
    filteredEvents,
    statistics,
    monthLabel,
    locations,
    authors,
    form: effectiveForm,
    audience,
    audienceChanged,
    audienceLabel,
    audienceStatistics,
    availableAudienceStatistics,
    selectedCount,
    selectedAudienceCount,
    selectedCustomCount,
    selectedAudienceMembers,
    selectedParticipantIds,
    filters,
    setFilters,
    participantFilters,
    setParticipantFilters,
    participantOptions,
    filteredParticipants,
    selectedParticipants,
    loading:
      loading ||
      Boolean(canView && userId && loadedUserId !== userId && !error),
    membersLoading,
    saving,
    error,
    membersError,
    formError,
    success,
    setSuccess,
    setFormError,
    refresh,
    resetFilters,
    resetParticipantFilters,
    showDetails,
    closeDetails,
    startCreate,
    startEdit,
    closeWizard,
    updateForm,
    updateAudience,
    toggleWholeUnit,
    toggleAudienceGroup,
    toggleParticipant,
    isParticipantSelected,
    isParticipantSelectedByGroup,
    selectVisibleParticipants,
    selectAllParticipants,
    clearCustomParticipants,
    clearAudience,
    clearParticipants,
    validateAudienceSelection,
    nextStep,
    previousStep,
    goToStep,
    save,
    publish,
    cancel,
  };
}

export default useEvents;

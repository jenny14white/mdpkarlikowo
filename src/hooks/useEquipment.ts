import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../lib/firebase';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import equipmentService from '../services/equipmentService';
import {
  createEquipmentMemberFilters,
  createEquipmentExportOptions,
  createEquipmentAssignForm,
  equipmentAssignmentToForm,
  filterEquipmentMembers,
  getEquipmentMemberAssignments,
  getEquipmentItemNames,
  isActiveEquipmentAssignment,
  validateEquipmentAssignForm,
  validateEquipmentEditAssignmentForm,
  getEquipmentValidationMessage,
  EQUIPMENT_TABS,
  type EquipmentAuthor,
  type EquipmentMember,
  type EquipmentAssignment,
  type EquipmentStockItem,
  type EquipmentOperation,
  type EquipmentTab,
  type EquipmentPanelMode,
  type EquipmentMemberFilters,
  type EquipmentAssignFormValues,
  type EquipmentEditAssignmentValues,
  type EquipmentExportOptions,
  type EquipmentFormErrors,
  type EquipmentValidationResult,
} from '../types/equipment';
import type {
  CreateEquipmentStockInput,
  ReceiveEquipmentStockInput,
} from '../services/equipmentService';

type EquipmentResource<T> = {
  key: string;
  data: T[];
  loading: boolean;
  error: string | null;
};

type EquipmentSubscription<T> = (
  onData: (data: T[]) => void,
  onError: (message: string) => void
) => () => void;

type EquipmentNotice = {
  message: string;
  tone: 'success' | 'info' | 'danger';
};

function useEquipmentResource<T>(
  enabled: boolean,
  userId: string,
  refreshVersion: number,
  subscribe: EquipmentSubscription<T>
) {
  const key = enabled ? `${userId}:${refreshVersion}` : '';

  const [resource, setResource] = useState<EquipmentResource<T>>({
    key: '',
    data: [],
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!enabled || !userId) {
      setResource({
        key: '',
        data: [],
        loading: false,
        error: null,
      });

      return;
    }

    let active = true;
    let unsubscribe: (() => void) | undefined;

    setResource({
      key,
      data: [],
      loading: true,
      error: null,
    });

    try {
      unsubscribe = subscribe(
        (data) => {
          if (!active) {
            return;
          }

          setResource({
            key,
            data,
            loading: false,
            error: null,
          });
        },
        (message) => {
          if (!active) {
            return;
          }

          setResource({
            key,
            data: [],
            loading: false,
            error: message,
          });
        }
      );
    } catch (error) {
      if (active) {
        setResource({
          key,
          data: [],
          loading: false,
          error: equipmentService.getErrorMessage(error),
        });
      }
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [enabled, userId, key, subscribe]);

  const current = enabled && resource.key === key;

  return {
    data: current ? resource.data : [],
    loading: enabled && (!current || resource.loading),
    error: current ? resource.error : null,
    ready: current && !resource.loading && !resource.error,
  };
}

function getCurrentAuthor(): EquipmentAuthor | null {
  const user = auth?.currentUser;

  if (!user || !user.uid || !user.emailVerified) {
    return null;
  }

  const displayName = user.displayName?.trim() || user.email?.trim() || '';

  if (!displayName) {
    return null;
  }

  const names = displayName.split(/\s+/).filter(Boolean);

  return {
    id: user.uid,
    firstName: names[0] || '',
    lastName: names.slice(1).join(' '),
    displayName,
  };
}

export function useEquipment() {
  const session = useAuth();
  const permissions = usePermissions();
  const userId = auth?.currentUser?.uid || '';
  const ready =
    session.initialized &&
    !session.loading &&
    !permissions.loading &&
    session.isAuthenticated &&
    session.isActive &&
    !session.error &&
    !permissions.error &&
    Boolean(userId && session.user?.id === userId);
  const canView = ready && permissions.hasPermission('equipment.view');
  const canReadMembers = canView && permissions.hasPermission('users.view');
  const canAssign =
    canReadMembers && permissions.hasPermission('equipment.assign');
  const canEdit = canView && permissions.hasPermission('equipment.edit');
  const canReturn =
    canReadMembers && permissions.hasPermission('equipment.return');
  const canDelete = canView && permissions.hasPermission('equipment.delete');
  const canExport =
    canReadMembers && permissions.hasPermission('equipment.export');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const membersResource = useEquipmentResource<EquipmentMember>(
    canReadMembers,
    userId,
    refreshVersion,
    equipmentService.subscribeMembers
  );
  const assignmentsResource = useEquipmentResource<EquipmentAssignment>(
    canView,
    userId,
    refreshVersion,
    equipmentService.subscribeAssignments
  );
  const stockResource = useEquipmentResource<EquipmentStockItem>(
    canView,
    userId,
    refreshVersion,
    equipmentService.subscribeStock
  );
  const operationsResource = useEquipmentResource<EquipmentOperation>(
    canView && permissions.hasPermission('equipment.viewHistory'),
    userId,
    refreshVersion,
    equipmentService.subscribeOperations
  );
  const members = membersResource.data;
  const assignments = assignmentsResource.data;
  const stock = stockResource.data;
  const operations = operationsResource.data;
  const canViewHistory =
    canView && permissions.hasPermission('equipment.viewHistory');
  const membersReady = canReadMembers && membersResource.ready;
  const dataReady =
    canView && assignmentsResource.ready && (!canReadMembers || membersReady);
  const loading = membersResource.loading || assignmentsResource.loading;
  const error = membersResource.error || assignmentsResource.error;
  const [tab, setTab] = useState<EquipmentTab>('members');
  const [panelMode, setPanelMode] = useState<EquipmentPanelMode>('none');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [memberFilters, setMemberFilters] = useState(
    createEquipmentMemberFilters
  );
  const [assignForm, setAssignForm] = useState(() =>
    createEquipmentAssignForm()
  );
  const [editAssignmentForm, setEditAssignmentForm] =
    useState<EquipmentEditAssignmentValues>(() => {
      const { memberId, ...values } = createEquipmentAssignForm();
      return values;
    });
  const [exportOptions, setExportOptions] = useState(
    createEquipmentExportOptions
  );
  const [exportOpen, setExportOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<EquipmentFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<EquipmentNotice | null>(null);
  const [operation, setOperation] = useState<
    | 'assign'
    | 'updateAssignment'
    | 'exchangeSize'
    | 'removeAssignment'
    | 'stockCreate'
    | 'stockReceive'
    | null
  >(null);
  const operationRef = useRef(false);
  const mountedRef = useRef(true);
  const sessionRef = useRef(userId);
  sessionRef.current = canView ? userId : '';
  const busy = operation !== null;
  const author = canView ? getCurrentAuthor() : null;
  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active'),
    [members]
  );
  const activeAssignments = useMemo(
    () => assignments.filter(isActiveEquipmentAssignment),
    [assignments]
  );
  const itemNames = useMemo(
    () => getEquipmentItemNames(activeAssignments),
    [activeAssignments]
  );
  const filteredMembers = useMemo(
    () => filterEquipmentMembers(members, assignments, memberFilters),
    [members, assignments, memberFilters]
  );
  const selectedMember = members.find((m) => m.id === selectedMemberId) ?? null;
  const selectedAssignment =
    assignments.find((a) => a.id === selectedAssignmentId) ?? null;
  const selectedMemberAssignments = getEquipmentMemberAssignments(
    selectedMemberId,
    assignments,
    false
  );
  const selectedMemberActiveAssignments = selectedMemberAssignments.filter(
    isActiveEquipmentAssignment
  );
  const assignMember =
    members.find((m) => m.id === assignForm.memberId) ?? null;
  const visibleTabs = EQUIPMENT_TABS.filter((t) =>
    t.value === 'members'
      ? canReadMembers
      : t.value === 'add'
      ? canAssign
      : canEdit || canDelete || canReturn
  );
  const clearFormErrors = useCallback(() => {
    setFormErrors({});
    setFormError(null);
  }, []);
  const clearNotice = useCallback(() => setNotice(null), []);
  const resetSelection = useCallback(() => {
    setSelectedMemberId('');
    setSelectedAssignmentId('');
    setPanelMode('none');
    setAssignForm(createEquipmentAssignForm());
    const { memberId, ...values } = createEquipmentAssignForm();
    setEditAssignmentForm(values);
    clearFormErrors();
  }, [clearFormErrors]);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    resetSelection();
    setTab('members');
    setMemberFilters(createEquipmentMemberFilters());
    setExportOpen(false);
    setNotice(null);
  }, [userId, canView, resetSelection]);
  useEffect(() => {
    if (!canExport) setExportOpen(false);
  }, [canExport]);
  useEffect(() => {
    if (
      (panelMode === 'assign' && !canAssign) ||
      (panelMode === 'editAssignment' && !canEdit) ||
      (panelMode === 'member' && !canReadMembers)
    ) {
      resetSelection();
    }
  }, [panelMode, canAssign, canEdit, canReadMembers, resetSelection]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (visibleTabs.length && !visibleTabs.some((t) => t.value === tab))
      setTab(visibleTabs[0].value);
  }, [visibleTabs, tab]);
  const closePanel = () => {
    if (!operationRef.current) resetSelection();
  };
  const changeTab = (next: EquipmentTab | 'warehouse' | 'history') => {
    if (operationRef.current) return;

    // Widoki magazynu i historii są osobnymi ekranami Equipment.tsx,
    // nie należą do wewnętrznych zakładek formularza członków.
    if (next === 'warehouse' || next === 'history') {
      resetSelection();
      return;
    }

    if (visibleTabs.some((t) => t.value === next)) {
      resetSelection();
      setTab(next);
    }
  };
  const refresh = () => {
    if (canView && !operationRef.current) {
      setRefreshVersion((v) => v + 1);
      clearFormErrors();
    }
  };
  const updateMemberFilters = (values: Partial<EquipmentMemberFilters>) =>
    setMemberFilters((current) => ({ ...current, ...values }));
  const resetMemberFilters = () =>
    setMemberFilters(createEquipmentMemberFilters());
  const showMember = (id: string) => {
    if (
      !membersReady ||
      operationRef.current ||
      !members.some((m) => m.id === id)
    )
      return;
    resetSelection();
    setSelectedMemberId(id);
    setPanelMode('member');
  };
  const startAssign = (memberId = '', itemName = '') => {
    if (
      !canAssign ||
      !dataReady ||
      operationRef.current ||
      (memberId && !activeMembers.some((m) => m.id === memberId))
    )
      return;
    resetSelection();
    setSelectedMemberId(memberId);
    setAssignForm(createEquipmentAssignForm(memberId, itemName));
    setPanelMode('assign');
  };
  const startEditAssignment = (id: string) => {
    const assignment = activeAssignments.find((a) => a.id === id);
    if (!canEdit || !dataReady || operationRef.current || !assignment) return;
    resetSelection();
    setSelectedMemberId(assignment.memberId);
    setSelectedAssignmentId(id);
    setEditAssignmentForm(equipmentAssignmentToForm(assignment));
    setPanelMode('editAssignment');
  };
  const updateAssignForm = (values: Partial<EquipmentAssignFormValues>) => {
    if (canAssign && panelMode === 'assign' && !operationRef.current) {
      setAssignForm((current) => ({ ...current, ...values }));
      clearFormErrors();
    }
  };
  const updateEditAssignmentForm = (
    values: Partial<EquipmentEditAssignmentValues>
  ) => {
    if (canEdit && panelMode === 'editAssignment' && !operationRef.current) {
      setEditAssignmentForm((current) => ({ ...current, ...values }));
      clearFormErrors();
    }
  };
  const applyValidation = (result: EquipmentValidationResult) => {
    setFormErrors(result.errors);
    setFormError(result.valid ? null : getEquipmentValidationMessage(result));
    return result.valid;
  };
  const execute = async (
    action: NonNullable<typeof operation>,
    allowed: boolean,
    callback: (actor: EquipmentAuthor) => Promise<unknown>,
    message: string,
    memberId: string
  ) => {
    if (operationRef.current || !allowed || !dataReady) return false;
    const actor = getCurrentAuthor();
    if (!actor || actor.id !== userId) {
      setFormError('Nie udało się ustalić autora operacji.');
      return false;
    }
    operationRef.current = true;
    setOperation(action);
    clearFormErrors();
    setNotice(null);
    const current = () =>
      mountedRef.current &&
      sessionRef.current === actor.id &&
      auth?.currentUser?.uid === actor.id;
    try {
      await callback(actor);
      if (current()) {
        resetSelection();
        if (canReadMembers) {
          setSelectedMemberId(memberId);
          setPanelMode('member');
        }
        setNotice({ message, tone: 'success' });
      }
      return true;
    } catch (error) {
      if (current()) {
        const message = equipmentService.getErrorMessage(error);
        setFormError(message);
        setNotice({ message, tone: 'danger' });
      }
      return false;
    } finally {
      operationRef.current = false;
      if (mountedRef.current) setOperation(null);
    }
  };
  const saveAssign = async (values = assignForm) => {
    if (
      !canAssign ||
      operationRef.current ||
      !applyValidation(validateEquipmentAssignForm(values, activeMembers))
    )
      return false;
    return execute(
      'assign',
      canAssign,
      (actor) => equipmentService.assign(values, actor),
      'Dodano wyposażenie członkowi.',
      values.memberId
    );
  };
  const submitAssignmentEdit = async (
    id: string,
    values: EquipmentEditAssignmentValues
  ) => {
    const assignment = activeAssignments.find((a) => a.id === id);
    if (
      !canEdit ||
      !assignment ||
      operationRef.current ||
      !applyValidation(validateEquipmentEditAssignmentForm(values))
    )
      return false;
    return execute(
      'updateAssignment',
      canEdit,
      (actor) => equipmentService.updateAssignment(id, values, actor),
      'Zapisano zmiany wyposażenia.',
      assignment.memberId
    );
  };
  const saveEditAssignment = (values = editAssignmentForm) =>
    submitAssignmentEdit(selectedAssignmentId, values);
  const canExchange = canAssign && canReturn;
  const exchangeSize = (assignment: EquipmentAssignment, size: string) =>
    execute(
      'exchangeSize',
      canExchange && !!assignment.stockItemId,
      (actor) => equipmentService.exchangeSize(assignment, size, actor),
      'Wymieniono rozmiar: ' +
        assignment.size +
        ' → ' +
        size +
        ' · ' +
        assignment.quantity +
        ' szt.',
      assignment.memberId
    );
  const removeAssignment = (id: string, amount?: number) => {
    const assignment = activeAssignments.find((a) => a.id === id);
    return assignment
      ? execute(
          'removeAssignment',
          assignment.stockItemId ? canReturn : canDelete,
          (actor) =>
            equipmentService.removeAssignment(
              id,
              actor,
              Boolean(assignment.stockItemId),
              amount,
              assignment.quantity,
              assignment.size
            ),
          assignment.stockItemId
            ? 'Zwrócono do magazynu: ' +
                (amount ?? assignment.quantity) +
                ' szt. U członka pozostało: ' +
                (assignment.quantity - (amount ?? assignment.quantity)) +
                ' szt.'
            : 'Usunięto wyposażenie z ewidencji członka.',
          assignment.memberId
        )
      : Promise.resolve(false);
  };
  const canManageStock =
    canView && permissions.hasPermission('equipment.create');
  const saveNewStockItem = async (input: CreateEquipmentStockInput) => {
    if (!canManageStock || operationRef.current) return false;
    operationRef.current = true;
    setOperation('stockCreate');
    clearFormErrors();
    try {
      const actor = getCurrentAuthor();
      if (!actor || actor.id !== userId)
        throw new Error('Nie udało się ustalić autora operacji.');
      await equipmentService.createStockItem(input, actor);
      if (mountedRef.current && sessionRef.current === actor.id) {
        setRefreshVersion((v) => v + 1);
        setNotice({
          message: 'Dodano wyposażenie do magazynu.',
          tone: 'success',
        });
      }
      return true;
    } catch (error) {
      if (mountedRef.current)
        setFormError(equipmentService.getErrorMessage(error));
      return false;
    } finally {
      operationRef.current = false;
      if (mountedRef.current) setOperation(null);
    }
  };
  const receiveStock = async (input: ReceiveEquipmentStockInput) => {
    if (!canManageStock || operationRef.current) return false;
    operationRef.current = true;
    setOperation('stockReceive');
    clearFormErrors();
    try {
      const actor = getCurrentAuthor();
      if (!actor || actor.id !== userId)
        throw new Error('Nie udało się ustalić autora operacji.');
      await equipmentService.receiveStock(input, actor);
      if (mountedRef.current && sessionRef.current === actor.id) {
        setRefreshVersion((v) => v + 1);
        setNotice({
          message: 'Przyjęto wyposażenie na stan.',
          tone: 'success',
        });
      }
      return true;
    } catch (error) {
      if (mountedRef.current)
        setFormError(equipmentService.getErrorMessage(error));
      return false;
    } finally {
      operationRef.current = false;
      if (mountedRef.current) setOperation(null);
    }
  };
  const openExport = (
    scope: EquipmentExportOptions['scope'],
    memberId = selectedMemberId
  ) => {
    if (
      !canExport ||
      !dataReady ||
      operationRef.current ||
      (scope === 'member' && !members.some((m) => m.id === memberId))
    )
      return;
    setExportOptions({
      ...createEquipmentExportOptions(),
      scope,
      memberId: scope === 'member' ? memberId : '',
      title:
        scope === 'member'
          ? 'Karta wyposażenia członka'
          : 'Ewidencja wyposażenia członków',
    });
    setExportOpen(true);
  };
  const updateExportOptions = (values: Partial<EquipmentExportOptions>) => {
    if (!canExport || !exportOpen) return;
    setExportOptions((current) => ({
      ...current,
      ...values,
      scope: current.scope,
      memberId: current.memberId,
    }));
  };
  const panelTitle = {
    none: '',
    member: 'Wyposażenie członka',
    assign: 'Dodaj wyposażenie',
    editAssignment: 'Edytuj wyposażenie',
  }[panelMode];
  return {
    ready,
    userId,
    author,
    authorReady: Boolean(author),
    canView,
    canViewStock: canView,
    canExportStock: canView && permissions.hasPermission('equipment.export'),
    canManageStock,
    saveNewStockItem,
    receiveStock,
    stock,
    stockLoading: stockResource.loading,
    stockError: stockResource.error,
    canViewHistory,
    operations,
    operationsLoading: operationsResource.loading,
    operationsError: operationsResource.error,
    canReadMembers,
    canAssign,
    canCreate: canAssign,
    canEdit,
    canDelete,
    canReturn,
    canExchange,
    exchangeSize,
    canExport,
    loading,
    saving: busy,
    busy,
    operation,
    error,
    dataReady,
    membersReady,
    membersLoading: membersResource.loading,
    assignmentsLoading: assignmentsResource.loading,
    membersError: membersResource.error,
    assignmentsError: assignmentsResource.error,
    members,
    assignments,
    activeMembers,
    activeAssignments,
    itemNames,
    filteredMembers,
    tab,
    visibleTabs,
    changeTab,
    panelMode,
    panelTitle,
    isPanelOpen: canView && panelMode !== 'none',
    selectedMemberId,
    selectedAssignmentId,
    selectedMember,
    selectedAssignment,
    selectedMemberAssignments,
    selectedMemberActiveAssignments,
    memberFilters,
    updateMemberFilters,
    resetMemberFilters,
    resetAllFilters: resetMemberFilters,
    assignForm,
    editAssignmentForm,
    assignMember,
    updateAssignForm,
    updateEditAssignmentForm,
    showMember,
    startAssign,
    startEditAssignment,
    saveAssign,
    submitAssignment: saveAssign,
    saveEditAssignment,
    submitAssignmentEdit,
    removeAssignment,
    deleteAssignment: removeAssignment,
    canEditAssignment: (a: EquipmentAssignment) =>
      canEdit && isActiveEquipmentAssignment(a),
    canDeleteAssignment: (a: EquipmentAssignment) =>
      canDelete && !a.stockItemId && isActiveEquipmentAssignment(a),
    getMember: (id: string) => members.find((m) => m.id === id) ?? null,
    getAssignment: (id: string) => assignments.find((a) => a.id === id) ?? null,
    getMemberAssignments: (id: string, activeOnly = true) =>
      getEquipmentMemberAssignments(id, assignments, activeOnly),
    exportOpen: canExport && exportOpen,
    exportOptions,
    openExport,
    closeExport: () => setExportOpen(false),
    updateExportOptions,
    formErrors,
    formError,
    notice,
    clearFormErrors,
    clearNotice,
    closePanel,
    backToMember: () =>
      selectedMemberId ? showMember(selectedMemberId) : closePanel(),
    refresh,
  };
}

export type UseEquipmentReturn = ReturnType<typeof useEquipment>;
export default useEquipment;

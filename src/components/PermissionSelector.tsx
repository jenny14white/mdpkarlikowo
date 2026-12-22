import {
  catalogGroups as permissionGroups,
  displayId,
  legacyAliases,
} from '../config/permissionCatalog';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import {
  Search,
  Shield,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  CheckSquare,
  Square,
  LockKeyhole,
  AlertTriangle,
  X,
  Info,
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  ClipboardCheck,
  Users,
  UsersRound,
  UserRound,
  Package,
  FolderOpen,
  FileText,
  Megaphone,
  MessagesSquare,
  ClipboardList,
  Flame,
  History,
  Settings,
  Bell,
  ChartNoAxesCombined,
  KeyRound,
} from 'lucide-react';

import { PERMISSIONS, normalizePermissions } from '../config/permissions';

import type {
  Permission,
  PermissionDefinition,
  PermissionGroup,
  PermissionList,
} from '../types/permission';

import { Dropdown } from './Dropdown';
import './PermissionSelector.css';

export type PermissionSelectorProps = {
  value: readonly Permission[];
  onChange?: (permissions: PermissionList) => void;
  allowedPermissions?: readonly Permission[];
  canGrantPermission?: (permission: Permission) => boolean;
  disabled?: boolean;
  readOnly?: boolean;
  showSearch?: boolean;
  showDescriptions?: boolean;
  showSensitiveWarning?: boolean;
  defaultExpanded?: boolean;
  title?: string;
  description?: string;
  className?: string;
};

type PermissionFilter =
  'all' | 'selected' | 'unselected' | 'sensitive' | 'unavailable';

type PermissionCheckboxProps = {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
};

type VisiblePermissionGroup = {
  group: PermissionGroup;
  permissions: PermissionDefinition[];
};

const FILTER_OPTIONS: {
  value: PermissionFilter;
  label: string;
}[] = [
  {
    value: 'all',
    label: 'Wszystkie',
  },
  {
    value: 'selected',
    label: 'Wybrane',
  },
  {
    value: 'unselected',
    label: 'Niewybrane',
  },
  {
    value: 'sensitive',
    label: 'Wrażliwe',
  },
  {
    value: 'unavailable',
    label: 'Niedostępne',
  },
];

const GROUP_ICONS: Record<string, typeof Shield> = {
  home: LayoutDashboard,
  calendar: CalendarDays,
  events: CalendarCheck,
  attendance: ClipboardCheck,
  members: UsersRound,
  equipment: Package,
  files: FileText,
  folders: FolderOpen,
  youth: Flame,
  youthAnnouncements: Megaphone,
  youthSurveys: ClipboardList,
  youthForum: MessagesSquare,
  youthFiles: FolderOpen,
  announcements: Megaphone,
  auditLogs: History,
  settings: Settings,
  users: Users,
  permissions: KeyRound,
  profile: UserRound,
  notifications: Bell,
  reports: ChartNoAxesCombined,
};

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l');
}

function getGroupIcon(groupId: string) {
  return GROUP_ICONS[groupId] ?? Shield;
}

function PermissionCheckbox({
  checked,
  indeterminate = false,
  disabled = false,
  label,
  onChange,
}: PermissionCheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={inputRef}
      type="checkbox"
      className="permission-selector__checkbox"
      checked={checked}
      disabled={disabled}
      aria-label={label}
      aria-checked={indeterminate ? 'mixed' : checked}
      onChange={onChange}
    />
  );
}

export function PermissionSelector({
  value,
  onChange,
  allowedPermissions,
  canGrantPermission,
  disabled = false,
  readOnly = false,
  showSearch = true,
  showDescriptions = true,
  showSensitiveWarning = true,
  defaultExpanded = false,
  title = 'Uprawnienia',
  description = 'Wybierz operacje dostępne dla tej roli lub użytkownika.',
  className = '',
}: PermissionSelectorProps) {
  const componentId = useId();

  const [search, setSearch] = useState('');

  const [filter, setFilter] = useState<PermissionFilter>('all');

  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () =>
      new Set(defaultExpanded ? permissionGroups.map((group) => group.id) : []),
  );

  const [collapsedSearchGroups, setCollapsedSearchGroups] = useState<
    Set<string>
  >(() => new Set());

  const selectedPermissions = useMemo(
    () => normalizePermissions(value),
    [value],
  );

  const selectedSet = useMemo(
    () => new Set(selectedPermissions.map(displayId)),
    [selectedPermissions],
  );

  const hasFullAccess = selectedSet.has(PERMISSIONS.ALL);

  const isReadOnly = readOnly || hasFullAccess || !onChange;

  const isLocked = disabled || isReadOnly;

  const groups = useMemo(
    () =>
      permissionGroups
        .map((group) => ({
          ...group,
          permissions: group.permissions.filter(
            (permission) => permission.id !== PERMISSIONS.ALL,
          ),
        }))
        .filter((group) => group.permissions.length > 0),
    [],
  );

  const allDefinitions = useMemo(
    () => groups.flatMap((group) => group.permissions),
    [groups],
  );

  const allPermissionIds = useMemo(
    () =>
      Array.from(new Set(allDefinitions.map((permission) => permission.id))),
    [allDefinitions],
  );

  const allowedSet = useMemo(
    () =>
      allowedPermissions === undefined
        ? null
        : new Set(normalizePermissions(allowedPermissions)),
    [allowedPermissions],
  );

  const grantableSet = useMemo(() => {
    return new Set(
      allPermissionIds.filter((permission) => {
        if (permission === PERMISSIONS.ALL) {
          return false;
        }

        const stored = selectedPermissions.filter(
          (id) => displayId(id) === permission,
        );
        return (stored.length ? stored : [permission]).every(
          (id) =>
            (!allowedSet ||
              allowedSet.has(PERMISSIONS.ALL) ||
              allowedSet.has(id)) &&
            (!canGrantPermission || canGrantPermission(id)),
        );
      }),
    );
  }, [allPermissionIds, allowedSet, canGrantPermission, selectedPermissions]);

  const isSelected = (permission: Permission): boolean =>
    hasFullAccess || selectedSet.has(permission);

  const isGrantable = (permission: Permission): boolean =>
    grantableSet.has(permission);

  const selectedCount = hasFullAccess
    ? allPermissionIds.length
    : allPermissionIds.filter((permission) => selectedSet.has(permission))
        .length;

  const totalCount = allPermissionIds.length;

  const availableCount = grantableSet.size;

  const unavailableCount = totalCount - availableCount;

  const sensitiveCount = allDefinitions.filter(
    (permission) => permission.sensitive && isSelected(permission.id),
  ).length;

  const selectedAvailableCount = allPermissionIds.filter(
    (permission) => isGrantable(permission) && isSelected(permission),
  ).length;

  const lockedSelectedCount = allPermissionIds.filter(
    (permission) => !isGrantable(permission) && isSelected(permission),
  ).length;

  const selectionPercentage =
    totalCount > 0 ? Math.round((selectedCount / totalCount) * 100) : 0;

  const normalizedSearch = normalizeSearch(search);

  const hasActiveFilters = normalizedSearch.length > 0 || filter !== 'all';

  const visibleGroups = useMemo<VisiblePermissionGroup[]>(() => {
    return groups
      .map((group) => {
        const groupMatchesSearch = normalizeSearch(
          `${group.label} ${group.id}`,
        ).includes(normalizedSearch);

        const permissions = group.permissions.filter((permission) => {
          const selected = hasFullAccess || selectedSet.has(permission.id);

          const grantable = grantableSet.has(permission.id);

          const matchesSearch =
            !normalizedSearch ||
            groupMatchesSearch ||
            normalizeSearch(
              [
                permission.label,
                permission.description,
                permission.id,
                legacyAliases[permission.id],
              ].join(' '),
            ).includes(normalizedSearch);

          if (!matchesSearch) {
            return false;
          }

          switch (filter) {
            case 'selected':
              return selected;

            case 'unselected':
              return !selected;

            case 'sensitive':
              return permission.sensitive === true;

            case 'unavailable':
              return !grantable;

            default:
              return true;
          }
        });

        return {
          group,
          permissions,
        };
      })
      .filter((item) => item.permissions.length > 0);
  }, [
    groups,
    normalizedSearch,
    filter,
    selectedSet,
    grantableSet,
    hasFullAccess,
  ]);

  const visibleCount = visibleGroups.reduce(
    (total, item) => total + item.permissions.length,
    0,
  );

  const visiblePermissionIds = Array.from(
    new Set(
      visibleGroups.flatMap((item) =>
        item.permissions.map((permission) => permission.id),
      ),
    ),
  );

  const visibleGrantableIds = visiblePermissionIds.filter(isGrantable);

  const visibleSelectedCount = visibleGrantableIds.filter(isSelected).length;

  const allVisibleSelected =
    visibleGrantableIds.length > 0 &&
    visibleSelectedCount === visibleGrantableIds.length;

  const allAvailableSelected =
    availableCount > 0 && selectedAvailableCount === availableCount;

  const isGroupExpanded = (groupId: string): boolean => {
    if (hasActiveFilters) {
      return !collapsedSearchGroups.has(groupId);
    }

    return expandedGroups.has(groupId);
  };

  const allGroupsExpanded =
    visibleGroups.length > 0 &&
    visibleGroups.every(({ group }) => isGroupExpanded(group.id));

  const emitChange = (permissions: Iterable<Permission>) => {
    if (isLocked || !onChange) {
      return;
    }

    onChange(normalizePermissions(Array.from(permissions)));
  };

  const setPermissionsSelected = (
    permissionIds: readonly Permission[],
    selected: boolean,
  ) => {
    if (isLocked) {
      return;
    }

    const nextPermissions = new Set(selectedPermissions);

    for (const permission of permissionIds) {
      if (!isGrantable(permission)) {
        continue;
      }

      if (selected) {
        if (!isSelected(permission)) nextPermissions.add(permission);
      } else {
        nextPermissions.delete(permission);
        const old = legacyAliases[permission];
        if (old) nextPermissions.delete(old);
      }
    }

    emitChange(nextPermissions);
  };

  const togglePermission = (id: Permission) =>
    setPermissionsSelected([id], !isSelected(id));
  const toggleGroupPermissions = (
    permissions: readonly PermissionDefinition[],
  ) => {
    if (isLocked) {
      return;
    }

    const grantablePermissions = permissions
      .map((permission) => permission.id)
      .filter(isGrantable);

    if (grantablePermissions.length === 0) {
      return;
    }

    const allSelected = grantablePermissions.every(isSelected);

    setPermissionsSelected(grantablePermissions, !allSelected);
  };

  const selectAllPermissions = () => {
    setPermissionsSelected(allPermissionIds, true);
  };

  const deselectAllPermissions = () => {
    setPermissionsSelected(allPermissionIds, false);
  };

  const toggleVisiblePermissions = () => {
    setPermissionsSelected(visibleGrantableIds, !allVisibleSelected);
  };

  const toggleGroup = (groupId: string) => {
    if (hasActiveFilters) {
      setCollapsedSearchGroups((previous) => {
        const next = new Set(previous);

        if (next.has(groupId)) {
          next.delete(groupId);
        } else {
          next.add(groupId);
        }

        return next;
      });

      return;
    }

    setExpandedGroups((previous) => {
      const next = new Set(previous);

      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }

      return next;
    });
  };

  const expandAllGroups = () => {
    if (hasActiveFilters) {
      setCollapsedSearchGroups(new Set());

      return;
    }

    setExpandedGroups(new Set(groups.map((group) => group.id)));
  };

  const collapseAllGroups = () => {
    if (hasActiveFilters) {
      setCollapsedSearchGroups(
        new Set(visibleGroups.map(({ group }) => group.id)),
      );

      return;
    }

    setExpandedGroups(new Set());
  };

  const clearFilters = () => {
    setSearch('');
    setFilter('all');

    setCollapsedSearchGroups(new Set());
  };

  const changeSearch = (nextSearch: string) => {
    setSearch(nextSearch);

    setCollapsedSearchGroups(new Set());
  };

  const changeFilter = (nextFilter: PermissionFilter) => {
    setFilter(nextFilter);

    setCollapsedSearchGroups(new Set());
  };

  const classes = [
    'permission-selector',
    isReadOnly ? 'permission-selector--readonly' : '',
    disabled ? 'permission-selector--disabled' : '',
    hasFullAccess ? 'permission-selector--full-access' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      className={classes}
      aria-labelledby={`${componentId}-title`}
      aria-disabled={disabled || undefined}
    >
      <div className="permission-selector__header">
        <div className="permission-selector__heading">
          <div className="permission-selector__heading-icon">
            <ShieldCheck size={21} aria-hidden="true" />
          </div>

          <div className="permission-selector__heading-content">
            <h3
              id={`${componentId}-title`}
              className="permission-selector__title"
            >
              {title}
            </h3>

            {description && (
              <p className="permission-selector__description">{description}</p>
            )}
          </div>
        </div>

        <div className="permission-selector__counter" aria-live="polite">
          <strong>{selectedCount}</strong>

          <span>/ {totalCount}</span>

          <span className="permission-selector__counter-label">wybranych</span>
        </div>
      </div>

      <div className="permission-selector__summary">
        <div className="permission-selector__progress-header">
          <span>Zakres uprawnień</span>

          <strong>{selectionPercentage}%</strong>
        </div>

        <div
          className="permission-selector__progress"
          role="progressbar"
          aria-label="Zakres wybranych uprawnień"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={selectionPercentage}
        >
          <div
            className="permission-selector__progress-fill"
            style={{
              width: `${selectionPercentage}%`,
            }}
          />
        </div>

        <div className="permission-selector__statistics">
          <div className="permission-selector__stat">
            <span className="permission-selector__stat-dot permission-selector__stat-dot--selected" />

            <span>Wybrane</span>

            <strong>{selectedCount}</strong>
          </div>

          <div className="permission-selector__stat">
            <span className="permission-selector__stat-dot permission-selector__stat-dot--unselected" />

            <span>Niewybrane</span>

            <strong>{totalCount - selectedCount}</strong>
          </div>

          <div className="permission-selector__stat">
            <span className="permission-selector__stat-dot permission-selector__stat-dot--sensitive" />

            <span>Wrażliwe</span>

            <strong>{sensitiveCount}</strong>
          </div>

          {!hasFullAccess && unavailableCount > 0 && (
            <div className="permission-selector__stat">
              <LockKeyhole size={12} aria-hidden="true" />

              <span>Niedostępne</span>

              <strong>{unavailableCount}</strong>
            </div>
          )}
        </div>
      </div>

      {hasFullAccess && (
        <div className="permission-selector__notice permission-selector__notice--administrator">
          <ShieldCheck size={20} aria-hidden="true" />

          <div>
            <strong>Pełny dostęp do systemu</strong>

            <p>
              Uprawnienie specjalne zapewnia dostęp do wszystkich obecnych i
              przyszłych modułów systemu. Nie można zmieniać go za pomocą tego
              selektora.
            </p>
          </div>

          <LockKeyhole size={16} aria-hidden="true" />
        </div>
      )}

      {isReadOnly && !hasFullAccess && (
        <div className="permission-selector__notice permission-selector__notice--info">
          <LockKeyhole size={18} aria-hidden="true" />

          <div>
            <strong>Tryb tylko do odczytu</strong>

            <p>
              Możesz przeglądać uprawnienia, ale nie możesz ich modyfikować.
            </p>
          </div>
        </div>
      )}

      {!isReadOnly && unavailableCount > 0 && (
        <div className="permission-selector__notice permission-selector__notice--info">
          <Info size={18} aria-hidden="true" />

          <div>
            <strong>Ograniczony zakres zarządzania</strong>

            <p>
              Możesz zmieniać wyłącznie uprawnienia, do których nadawania
              posiadasz dostęp. Pozostałe uprawnienia są zablokowane.
            </p>
          </div>
        </div>
      )}

      {showSensitiveWarning && sensitiveCount > 0 && !hasFullAccess && (
        <div className="permission-selector__notice permission-selector__notice--warning">
          <AlertTriangle size={19} aria-hidden="true" />

          <div>
            <strong>Wybrane uprawnienia wrażliwe: {sensitiveCount}</strong>

            <p>
              Uprawnienia wrażliwe mogą umożliwiać dostęp do danych chronionych
              lub wykonywanie istotnych operacji administracyjnych.
            </p>
          </div>
        </div>
      )}

      <div className="permission-selector__toolbar">
        {showSearch && (
          <div className="permission-selector__search">
            <Search
              size={17}
              className="permission-selector__search-icon"
              aria-hidden="true"
            />

            <input
              type="search"
              value={search}
              placeholder="Szukaj uprawnień..."
              aria-label="Szukaj uprawnień"
              autoComplete="off"
              onChange={(event) => changeSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                className="permission-selector__search-clear"
                title="Wyczyść wyszukiwanie"
                aria-label="Wyczyść wyszukiwanie"
                onClick={() => changeSearch('')}
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}

        <div className="permission-selector__filter">
          <Dropdown
            label="Filtruj uprawnienia"
            value={filter}
            options={FILTER_OPTIONS}
            onChange={(value) => changeFilter(value as PermissionFilter)}
          />
        </div>
      </div>

      <div className="permission-selector__actions">
        <div className="permission-selector__selection-actions">
          {!isReadOnly && (
            <>
              <button
                type="button"
                className="permission-selector__action"
                disabled={
                  isLocked || availableCount === 0 || allAvailableSelected
                }
                onClick={selectAllPermissions}
              >
                <CheckSquare size={15} />

                <span>Zaznacz wszystkie</span>
              </button>

              <button
                type="button"
                className="permission-selector__action"
                disabled={isLocked || selectedAvailableCount === 0}
                onClick={deselectAllPermissions}
              >
                <Square size={15} />

                <span>Odznacz wszystkie</span>
              </button>
            </>
          )}
        </div>

        <div className="permission-selector__expand-actions">
          <button
            type="button"
            className="permission-selector__action"
            disabled={visibleGroups.length === 0}
            onClick={allGroupsExpanded ? collapseAllGroups : expandAllGroups}
          >
            {allGroupsExpanded ? (
              <ChevronsUp size={16} />
            ) : (
              <ChevronsDown size={16} />
            )}

            <span>
              {allGroupsExpanded ? 'Zwiń wszystkie' : 'Rozwiń wszystkie'}
            </span>
          </button>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="permission-selector__filter-summary">
          <span>
            Wyświetlono <strong>{visibleCount}</strong> z {totalCount} uprawnień
          </span>

          <div className="permission-selector__filter-actions">
            {!isReadOnly && visibleGrantableIds.length > 0 && (
              <button
                type="button"
                className="permission-selector__text-button"
                disabled={isLocked}
                onClick={toggleVisiblePermissions}
              >
                {allVisibleSelected ? 'Odznacz widoczne' : 'Zaznacz widoczne'}
              </button>
            )}

            <button
              type="button"
              className="permission-selector__text-button"
              onClick={clearFilters}
            >
              <X size={13} />
              Wyczyść filtry
            </button>
          </div>
        </div>
      )}

      <div className="permission-selector__groups">
        {visibleGroups.map(({ group, permissions }) => {
          const GroupIcon = getGroupIcon(group.id);

          const expanded = isGroupExpanded(group.id);

          const groupSelectedCount = group.permissions.filter((permission) =>
            isSelected(permission.id),
          ).length;

          const groupTotalCount = group.permissions.length;

          const groupSensitiveCount = group.permissions.filter(
            (permission) => permission.sensitive && isSelected(permission.id),
          ).length;

          const grantablePermissions = permissions.filter((permission) =>
            isGrantable(permission.id),
          );

          const grantableSelectedCount = grantablePermissions.filter(
            (permission) => isSelected(permission.id),
          ).length;

          const groupChecked = isReadOnly
            ? permissions.every((permission) => isSelected(permission.id))
            : grantablePermissions.length > 0 &&
              grantableSelectedCount === grantablePermissions.length;

          const groupIndeterminate =
            !groupChecked &&
            (isReadOnly
              ? permissions.some((permission) => isSelected(permission.id))
              : grantableSelectedCount > 0);

          const groupComplete = groupSelectedCount === groupTotalCount;

          const groupContentId = `${componentId}-${group.id}-content`;

          const groupClasses = [
            'permission-selector__group',
            expanded ? 'permission-selector__group--expanded' : '',
            groupComplete ? 'permission-selector__group--complete' : '',
            groupSelectedCount > 0 && !groupComplete
              ? 'permission-selector__group--partial'
              : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div key={group.id} className={groupClasses}>
              <div className="permission-selector__group-header">
                <div className="permission-selector__group-checkbox">
                  <PermissionCheckbox
                    checked={groupChecked}
                    indeterminate={groupIndeterminate}
                    disabled={isLocked || grantablePermissions.length === 0}
                    label={`Zmień wybór uprawnień w grupie ${group.label}`}
                    onChange={() => toggleGroupPermissions(permissions)}
                  />
                </div>

                <button
                  type="button"
                  className="permission-selector__group-toggle"
                  aria-expanded={expanded}
                  aria-controls={groupContentId}
                  onClick={() => toggleGroup(group.id)}
                >
                  <span className="permission-selector__group-icon">
                    <GroupIcon size={19} aria-hidden="true" />
                  </span>

                  <span className="permission-selector__group-name">
                    {group.label}
                  </span>

                  <span className="permission-selector__group-meta">
                    {groupSensitiveCount > 0 && (
                      <span
                        className="permission-selector__group-sensitive"
                        title={`${groupSensitiveCount} wybranych uprawnień wrażliwych`}
                      >
                        <ShieldAlert size={14} aria-hidden="true" />

                        {groupSensitiveCount}
                      </span>
                    )}

                    <span className="permission-selector__group-count">
                      {groupSelectedCount}
                      {' / '}
                      {groupTotalCount}
                    </span>

                    <ChevronDown
                      size={17}
                      className="permission-selector__group-chevron"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </div>

              <div
                id={groupContentId}
                className="permission-selector__group-content"
                hidden={!expanded}
              >
                {permissions.map((permission) => {
                  const checked = isSelected(permission.id);

                  const grantable = isGrantable(permission.id);

                  const permissionLocked = isLocked || !grantable;

                  const itemClasses = [
                    'permission-selector__permission',
                    checked ? 'permission-selector__permission--selected' : '',
                    permission.sensitive
                      ? 'permission-selector__permission--sensitive'
                      : '',
                    permissionLocked
                      ? 'permission-selector__permission--locked'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <label key={permission.id} className={itemClasses}>
                      <PermissionCheckbox
                        checked={checked}
                        disabled={permissionLocked}
                        label={permission.label}
                        onChange={() => togglePermission(permission.id)}
                      />

                      <span className="permission-selector__permission-content">
                        <span className="permission-selector__permission-heading">
                          <span className="permission-selector__permission-name">
                            {permission.label}
                          </span>

                          {permission.sensitive && (
                            <span className="permission-selector__sensitive-label">
                              <ShieldAlert size={12} aria-hidden="true" />
                              Wrażliwe
                            </span>
                          )}
                        </span>

                        {showDescriptions && permission.description && (
                          <span className="permission-selector__permission-description">
                            {permission.description}
                          </span>
                        )}
                      </span>

                      {!grantable && !hasFullAccess && (
                        <span
                          className="permission-selector__permission-lock"
                          title="Nie możesz zmieniać tego uprawnienia"
                        >
                          <LockKeyhole size={15} aria-hidden="true" />

                          <span className="permission-selector__sr-only">
                            Uprawnienie zablokowane
                          </span>
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}

        {visibleGroups.length === 0 && (
          <div className="permission-selector__empty">
            <div className="permission-selector__empty-icon">
              <Search size={27} aria-hidden="true" />
            </div>

            <h4>Nie znaleziono uprawnień</h4>

            <p>Zmień wyszukiwaną frazę lub wybrane filtry.</p>

            {hasActiveFilters && (
              <button
                type="button"
                className="permission-selector__action"
                onClick={clearFilters}
              >
                Wyczyść filtry
              </button>
            )}
          </div>
        )}
      </div>

      <div className="permission-selector__footer">
        <div className="permission-selector__footer-info">
          <ShieldCheck size={16} aria-hidden="true" />

          <span>
            Wybrano <strong>{selectedCount}</strong> z {totalCount} uprawnień.
          </span>
        </div>

        {lockedSelectedCount > 0 && !hasFullAccess && (
          <div className="permission-selector__footer-locked">
            <LockKeyhole size={14} aria-hidden="true" />

            <span>Zablokowane wybrane: {lockedSelectedCount}</span>
          </div>
        )}

        {hasFullAccess && (
          <div className="permission-selector__footer-full-access">
            <ShieldCheck size={15} aria-hidden="true" />
            Pełny dostęp
          </div>
        )}
      </div>
    </section>
  );
}

export default PermissionSelector;

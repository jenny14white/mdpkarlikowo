import type { CSSProperties } from 'react';

import {
  ShieldCheck,
  Shield,
  LockKeyhole,
  Archive,
  CircleOff,
  X,
} from 'lucide-react';

import type { RoleStatus } from '../types/role';

import './RoleBadge.css';

export type RoleBadgeSize = 'sm' | 'md' | 'lg';

export type RoleBadgeVariant = 'soft' | 'outline' | 'solid';

export type RoleBadgeData = {
  id: string;
  name: string;
  color: string;
  status?: RoleStatus;
  type?: 'system' | 'custom';
  protected?: boolean;
};

type RoleBadgeProps = {
  role: RoleBadgeData;
  size?: RoleBadgeSize;
  variant?: RoleBadgeVariant;
  showIcon?: boolean;
  showStatus?: boolean;
  showProtection?: boolean;
  removable?: boolean;
  disabled?: boolean;
  className?: string;
  onClick?: (role: RoleBadgeData) => void;
  onRemove?: (role: RoleBadgeData) => void;
};

type RoleBadgeListProps = {
  roles: readonly RoleBadgeData[];
  size?: RoleBadgeSize;
  variant?: RoleBadgeVariant;
  maxVisible?: number;
  showIcon?: boolean;
  showStatus?: boolean;
  showProtection?: boolean;
  removable?: boolean;
  disabled?: boolean;
  emptyLabel?: string;
  className?: string;
  onRoleClick?: (role: RoleBadgeData) => void;
  onRoleRemove?: (role: RoleBadgeData) => void;
};

const DEFAULT_COLOR = '#64748b';

const STATUS_LABELS: Record<RoleStatus, string> = {
  active: 'Aktywna',
  inactive: 'Nieaktywna',
  archived: 'Zarchiwizowana',
};

function normalizeColor(color: string): string {
  if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)) {
    return color.toLowerCase();
  }

  return DEFAULT_COLOR;
}

function hexToRgb(color: string) {
  const normalized = normalizeColor(color);

  return {
    red: parseInt(normalized.slice(1, 3), 16),
    green: parseInt(normalized.slice(3, 5), 16),
    blue: parseInt(normalized.slice(5, 7), 16),
  };
}

function getContrastColor(color: string): string {
  const { red, green, blue } = hexToRgb(color);

  const linearize = (value: number) => {
    const channel = value / 255;

    return channel <= 0.04045
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4);
  };

  const luminance =
    0.2126 * linearize(red) +
    0.7152 * linearize(green) +
    0.0722 * linearize(blue);

  return luminance > 0.179 ? '#080b0f' : '#ffffff';
}

function isProtectedRole(role: RoleBadgeData): boolean {
  return (
    role.id === 'administrator' ||
    role.type === 'system' ||
    role.protected === true
  );
}

function getRoleStyles(color: string): CSSProperties {
  const normalized = normalizeColor(color);

  const { red, green, blue } = hexToRgb(normalized);

  return {
    '--role-color': normalized,
    '--role-color-rgb': `${red}, ${green}, ${blue}`,
    '--role-background': `rgba(${red}, ${green}, ${blue}, 0.12)`,
    '--role-border': `rgba(${red}, ${green}, ${blue}, 0.28)`,
    '--role-hover-background': `rgba(${red}, ${green}, ${blue}, 0.2)`,
    '--role-solid-text': getContrastColor(normalized),
  } as CSSProperties;
}

function getRoleIcon(role: RoleBadgeData) {
  if (role.id === 'administrator') {
    return ShieldCheck;
  }

  if (role.status === 'archived') {
    return Archive;
  }

  if (role.status === 'inactive') {
    return CircleOff;
  }

  return Shield;
}

function getRoleTitle(role: RoleBadgeData): string {
  const parts = [role.name.trim() || 'Rola bez nazwy'];

  if (role.status) {
    parts.push(STATUS_LABELS[role.status]);
  }

  if (isProtectedRole(role)) {
    parts.push('Rola chroniona');
  }

  return parts.join(' • ');
}

export function RoleBadge({
  role,
  size = 'md',
  variant = 'soft',
  showIcon = true,
  showStatus = false,
  showProtection = true,
  removable = false,
  disabled = false,
  className = '',
  onClick,
  onRemove,
}: RoleBadgeProps) {
  const protectedRole = isProtectedRole(role);

  const RoleIcon = getRoleIcon(role);

  const roleName = role.name.trim() || 'Rola bez nazwy';

  const roleTitle = getRoleTitle(role);

  const canRemove =
    removable && !protectedRole && typeof onRemove === 'function';

  const classes = [
    'role-badge',
    `role-badge--${size}`,
    `role-badge--${variant}`,
    role.status ? `role-badge--${role.status}` : '',
    protectedRole ? 'role-badge--protected' : '',
    onClick ? 'role-badge--interactive' : '',
    disabled ? 'role-badge--disabled' : '',
    canRemove ? 'role-badge--removable' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      {showIcon && <RoleIcon className="role-badge__icon" aria-hidden="true" />}

      <span className="role-badge__name">{roleName}</span>

      {showProtection && protectedRole && (
        <LockKeyhole className="role-badge__protection" aria-hidden="true" />
      )}

      {showStatus && role.status && (
        <span
          className={[
            'role-badge__status',
            `role-badge__status--${role.status}`,
          ].join(' ')}
        >
          <span className="role-badge__status-dot" aria-hidden="true" />

          <span className="role-badge__status-label">
            {STATUS_LABELS[role.status]}
          </span>
        </span>
      )}
    </>
  );

  return (
    <span
      className={classes}
      style={getRoleStyles(role.color)}
      title={roleTitle}
    >
      {onClick ? (
        <button
          type="button"
          className="role-badge__content role-badge__button"
          disabled={disabled}
          aria-label={`Wyświetl rolę: ${roleName}`}
          onClick={() => onClick(role)}
        >
          {content}
        </button>
      ) : (
        <span className="role-badge__content">{content}</span>
      )}

      {canRemove && (
        <button
          type="button"
          className="role-badge__remove"
          disabled={disabled}
          title={`Usuń rolę: ${roleName}`}
          aria-label={`Usuń rolę: ${roleName}`}
          onClick={(event) => {
            event.stopPropagation();

            onRemove?.(role);
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

export function RoleBadgeList({
  roles,
  size = 'md',
  variant = 'soft',
  maxVisible,
  showIcon = true,
  showStatus = false,
  showProtection = true,
  removable = false,
  disabled = false,
  emptyLabel = 'Brak przypisanych ról',
  className = '',
  onRoleClick,
  onRoleRemove,
}: RoleBadgeListProps) {
  const uniqueRoles = Array.from(
    new Map(roles.map((role) => [role.id, role])).values()
  );

  const sortedRoles = [...uniqueRoles].sort((first, second) => {
    if (first.id === 'administrator') {
      return second.id === 'administrator' ? 0 : -1;
    }

    if (second.id === 'administrator') {
      return 1;
    }

    const firstProtected = isProtectedRole(first);
    const secondProtected = isProtectedRole(second);

    if (firstProtected !== secondProtected) {
      return firstProtected ? -1 : 1;
    }

    return first.name.localeCompare(second.name, 'pl', {
      sensitivity: 'base',
    });
  });

  const visibleLimit =
    typeof maxVisible === 'number' && Number.isFinite(maxVisible)
      ? Math.max(0, Math.floor(maxVisible))
      : sortedRoles.length;

  const visibleRoles = sortedRoles.slice(0, visibleLimit);

  const hiddenRoles = sortedRoles.slice(visibleLimit);

  const classes = ['role-badge-list', `role-badge-list--${size}`, className]
    .filter(Boolean)
    .join(' ');

  if (sortedRoles.length === 0) {
    return (
      <span className={[classes, 'role-badge-list--empty'].join(' ')}>
        <span className="role-badge-list__empty">{emptyLabel}</span>
      </span>
    );
  }

  return (
    <span className={classes} role="list" aria-label="Przypisane role">
      {visibleRoles.map((role) => (
        <span key={role.id} className="role-badge-list__item" role="listitem">
          <RoleBadge
            role={role}
            size={size}
            variant={variant}
            showIcon={showIcon}
            showStatus={showStatus}
            showProtection={showProtection}
            removable={removable}
            disabled={disabled}
            onClick={onRoleClick}
            onRemove={onRoleRemove}
          />
        </span>
      ))}

      {hiddenRoles.length > 0 && (
        <span
          role="listitem"
          className="role-badge-list__overflow"
          title={hiddenRoles.map((role) => role.name).join(', ')}
          aria-label={`Pozostałe role: ${hiddenRoles
            .map((role) => role.name)
            .join(', ')}`}
        >
          +{hiddenRoles.length}
        </span>
      )}
    </span>
  );
}

export default RoleBadge;

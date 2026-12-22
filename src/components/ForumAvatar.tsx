import { useEffect, useId, useRef, useState } from 'react';
import './ForumAvatar.css';

type Props = {
  name: string;
  accountType?: string;
  management?: boolean;
  small?: boolean;
  roleLabel?: string;
};

export function ForumAvatar({
  name,
  accountType,
  management = false,
  small = false,
  roleLabel,
}: Props) {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const type = accountType ?? (management ? 'osp_management' : '');
  const label =
    roleLabel ||
    (
      {
        mdp: 'Druh MDP',
        osp_management: 'Opiekun MDP',
        administrator: 'Administrator',
        osp: 'Druh OSP',
      } as Record<string, string>
    )[type] ||
    'Użytkownik';
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] ?? '')
      .join('')
      .toLocaleUpperCase('pl-PL') || '?';

  useEffect(() => {
    if (!open) return;
    const anchor = ref.current;
    const popup = tip.current;
    if (!anchor || !popup) return;
    const native = typeof popup.showPopover === 'function';
    if (native) popup.showPopover();
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const width = popup.offsetWidth;
      const height = popup.offsetHeight;
      setPosition({
        left: Math.max(
          8,
          Math.min(
            rect.left + rect.width / 2 - width / 2,
            window.innerWidth - width - 8
          )
        ),
        top: rect.top >= height + 12 ? rect.top - height - 8 : rect.bottom + 8,
      });
    };
    place();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !anchor.contains(event.target))
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      if (native && popup.matches(':popover-open')) popup.hidePopover();
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  return (
    <span
      ref={ref}
      className="forum-avatar-anchor"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className={`youth-forum-avatar forum-avatar-trigger ${
          type === 'osp_management' ? 'is-management' : ''
        } ${type === 'administrator' ? 'is-administrator' : ''} ${
          small ? 'is-small' : ''
        }`}
        aria-label={`${name}, ${label}`}
        aria-describedby={open ? id : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        {initials}
      </button>
      {open && (
        <span
          ref={tip}
          id={id}
          role="tooltip"
          popover="manual"
          className={`forum-avatar-tooltip forum-avatar-${type}`}
          style={position}
        >
          <span className="forum-avatar-tooltip-initials" aria-hidden="true">
            {initials}
          </span>
          <span className="forum-avatar-tooltip-info">
            <strong>{name || 'Użytkownik'}</strong>
            <span>{label}</span>
          </span>
        </span>
      )}
    </span>
  );
}

export default ForumAvatar;

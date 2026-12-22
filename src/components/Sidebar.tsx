import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { UserRound, ChevronsLeft, ChevronsRight, LogOut } from 'lucide-react';

import { getVisibleNavigation, appRoutes } from '../config/navigation';

import './Sidebar.css';

type SidebarProps = {
  collapsed: boolean;
  onToggle: () => void;
  user: string | null;
  onLogout: () => void;
  role?: string | null;
  permissions?: readonly string[];
};

// Keep the desktop collapse preference separate from the touch drawer.
const compactQuery =
  '(max-width: 760px), (max-width: 1366px) and (pointer: coarse)';

export function Sidebar(props: SidebarProps) {
  const [compact, setCompact] = useState(
    () => window.matchMedia(compactQuery).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(compactQuery);
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  return compact ? <MobileMenu {...props} /> : <Navigation {...props} />;
}

function MobileMenu(props: SidebarProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const close = () => {
    dialog.current?.close();
    setOpen(false);
  };
  useEffect(() => {
    dialog.current?.close();
    setOpen(false);
  }, [location.key]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  return (
    <>
      <header className="mdp-mobile-bar">
        <button
          type="button"
          aria-label="Otwórz menu"
          aria-haspopup="dialog"
          aria-controls="mdp-menu"
          aria-expanded={open}
          onClick={() => {
            dialog.current?.showModal();
            setOpen(true);
            dialog.current
              ?.querySelector('a.active')
              ?.scrollIntoView({ block: 'nearest' });
          }}
        >
          <Menu size={23} />
        </button>
        <strong>
          <span>MDP</span> KARLIKOWO
        </strong>
        <img src="/images/logo-mdp.png" alt="" />
      </header>
      <dialog
        ref={dialog}
        id="mdp-menu"
        className="mdp-drawer"
        aria-label="Nawigacja"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (
            e.target === e.currentTarget ||
            (e.target instanceof Element && e.target.closest('a'))
          )
            close();
        }}
      >
        <Navigation
          {...props}
          collapsed={false}
          onToggle={close}
          mobile
          onLogout={() => {
            close();
            props.onLogout();
          }}
        />
      </dialog>
    </>
  );
}

function Navigation({
  mobile = false,
  collapsed,
  onToggle,
  user,
  onLogout,
  role,
  permissions,
}: SidebarProps & { mobile?: boolean }) {
  const visibleSections = getVisibleNavigation(permissions ?? []);

  const toggleLabel = mobile
    ? 'Zamknij menu'
    : collapsed
      ? 'Rozwiń menu'
      : 'Zwiń menu';

  const userLabel = user ?? 'Brak zalogowanego użytkownika';

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>
      <div className="brand">
        <img src="/images/logo-mdp.png" alt="MDP Karlikowo" draggable={false} />

        <button
          type="button"
          aria-label={toggleLabel}
          aria-expanded={mobile ? undefined : !collapsed}
          title={toggleLabel}
          onClick={onToggle}
        >
          {mobile ? (
            <X size={22} />
          ) : collapsed ? (
            <ChevronsRight size={17} />
          ) : (
            <ChevronsLeft size={17} />
          )}
        </button>
      </div>

      <nav aria-label="Menu główne">
        {visibleSections.map((section) => (
          <section key={section.id}>
            <small>{section.title}</small>

            {section.items.map(({ id, path, label, icon: Icon }) => (
              <NavLink
                key={id}
                end={path === appRoutes.home}
                to={path}
                title={label}
                aria-label={label}
              >
                <Icon size={17} aria-hidden="true" />

                <span>{label}</span>
              </NavLink>
            ))}
          </section>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div
          className="profile"
          title={role ? `${userLabel} — ${role}` : userLabel}
        >
          <UserRound size={21} aria-hidden="true" />

          <span>
            {userLabel}

            {role && <small className="profile-role">{role}</small>}
          </span>
        </div>

        <button
          type="button"
          disabled={!user}
          onClick={onLogout}
          title="Wyloguj"
          aria-label="Wyloguj"
        >
          <LogOut size={17} aria-hidden="true" />

          <span>Wyloguj</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;

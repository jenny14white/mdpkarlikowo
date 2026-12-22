import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Megaphone,
  MessagesSquare,
  FolderOpen,
  ChartNoAxesCombined,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  LockKeyhole,
  AlertCircle,
  type LucideIcon,
} from 'lucide-react';
import {
  useYouth,
  type YouthModule,
  type YouthModuleId,
} from '../../hooks/useYouth';
import './Youth.css';

const MODULE_ICONS: Record<YouthModuleId, LucideIcon> = {
  calendar: CalendarDays,
  announcements: Megaphone,
  forum: MessagesSquare,
  files: FolderOpen,
  surveyResults: ChartNoAxesCombined,
  moderation: ShieldCheck,
};

function YouthModuleCard({ module }: { module: YouthModule }) {
  const Icon = MODULE_ICONS[module.id];

  return (
    <Link
      data-module={module.id}
      to={module.path}
      className={
        'panel youth-module-card' +
        (module.management ? ' youth-module-management' : '')
      }
      aria-label={`Otwórz moduł: ${module.title}`}
    >
      <div className="youth-module-top">
        <span className="youth-module-icon">
          <Icon size={29} strokeWidth={1.7} />
        </span>

        <div className="youth-module-indicators">
          {module.management && <LockKeyhole size={15} />}
          <ArrowRight size={20} className="youth-module-arrow" />
        </div>
      </div>

      <div className="youth-module-content">
        <h3>{module.title}</h3>
        <p>{module.description}</p>
      </div>
    </Link>
  );
}

function YouthState({
  icon: Icon,
  title,
  description,
  loading = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  loading?: boolean;
}) {
  return (
    <section
      className="panel youth-state"
      role={loading ? 'status' : undefined}
      aria-live={loading ? 'polite' : undefined}
    >
      <span className="youth-state-icon">
        <Icon size={32} className={loading ? 'youth-spin' : undefined} />
      </span>

      <h2>{title}</h2>

      {description && <p>{description}</p>}
    </section>
  );
}

export function Youth() {
  const h = useYouth();

  if (!h.ready) {
    return (
      <div className="youth-page">
        <header className="youth-heading">
          <div>
            <h1>Dla druhów MDP</h1>
            <p>Twoja przestrzeń w MDP Karlikowo</p>
          </div>
        </header>

        <YouthState
          icon={Loader2}
          title="Sprawdzanie dostępu"
          description="Trwa wczytywanie Twoich uprawnień."
          loading
        />
      </div>
    );
  }

  if (h.error) {
    return (
      <div className="youth-page">
        <header className="youth-heading">
          <div>
            <h1>Dla druhów MDP</h1>
            <p>Twoja przestrzeń w MDP Karlikowo</p>
          </div>
        </header>

        <YouthState
          icon={AlertCircle}
          title="Nie udało się sprawdzić dostępu"
          description="Odśwież aplikację lub skontaktuj się z administratorem."
        />
      </div>
    );
  }

  if (!h.canView) {
    return (
      <div className="youth-page">
        <header className="youth-heading">
          <div>
            <h1>Dla druhów MDP</h1>
            <p>Twoja przestrzeń w MDP Karlikowo</p>
          </div>
        </header>

        <YouthState
          icon={ShieldAlert}
          title="Brak dostępu do strefy MDP"
          description="Nie masz wymaganych uprawnień do korzystania z tego modułu."
        />
      </div>
    );
  }

  return (
    <div className="youth-page youth-dashboard">
      <header className="youth-heading">
        <div>
          <span className="youth-eyebrow">MDP KARLIKOWO</span>

          <h1>Dla druhów MDP</h1>

          <p>Witaj{h.firstName ? `, ${h.firstName}` : ''}!</p>
        </div>

        <div className="panel youth-user-card">
          <span className="youth-avatar" aria-hidden="true">
            {h.initials}
          </span>

          <div className="youth-user-info">
            <strong>{h.displayName || 'Użytkownik'}</strong>

            <span>
              {h.canManage && <ShieldCheck size={14} />}
              {h.roleLabel}
            </span>
          </div>
        </div>
      </header>

      {h.mainModules.length > 0 && (
        <section
          className="youth-section"
          aria-labelledby="youth-modules-title"
        >
          <div className="youth-section-heading">
            <h2 id="youth-modules-title">Dostępne moduły</h2>

            <span>
              {h.mainModules.length}{' '}
              {h.mainModules.length === 1 ? 'moduł' : 'moduły'}
            </span>
          </div>

          <div className="youth-modules-grid">
            {h.mainModules.map((module) => (
              <YouthModuleCard key={module.id} module={module} />
            ))}
          </div>
        </section>
      )}

      {h.managementModules.length > 0 && (
        <section
          className="youth-section"
          aria-labelledby="youth-management-title"
        >
          <div className="youth-section-heading">
            <h2 id="youth-management-title">
              <ShieldCheck size={18} />
              Strefa zarządzających
            </h2>

            <span>Dostęp ograniczony</span>
          </div>

          <div className="youth-management-grid">
            {h.managementModules.map((module) => (
              <YouthModuleCard key={module.id} module={module} />
            ))}
          </div>
        </section>
      )}

      {!h.modules.length && (
        <YouthState
          icon={LockKeyhole}
          title="Brak dostępnych podmodułów"
          description="Skontaktuj się z administratorem w celu nadania odpowiednich uprawnień."
        />
      )}
    </div>
  );
}

export default Youth;

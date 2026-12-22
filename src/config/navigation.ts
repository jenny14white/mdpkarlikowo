import {
  House,
  CalendarDays,
  Flag,
  Users,
  UserRound,
  Box,
  ClipboardList,
  Settings,
  ShieldCheck,
  Flame,
  FolderOpen,
  type LucideIcon,
} from 'lucide-react';

export type NavigationItem = {
  id: string;
  path: string;
  label: string;
  icon: LucideIcon;
  permission: string;
};

export type NavigationSection = {
  id: string;
  title: string;
  items: NavigationItem[];
};

export const appRoutes = {
  home: '/',
  calendar: '/kalendarz',

  youth: '/dla-druhow-mdp',
  youthCalendar: '/dla-druhow-mdp/kalendarz',
  youthAnnouncements: '/dla-druhow-mdp/ogloszenia',
  youthForum: '/dla-druhow-mdp/forum',
  youthFiles: '/dla-druhow-mdp/pliki',
  youthSurveyResults: '/dla-druhow-mdp/wyniki-ankiet',

  events: '/wydarzenia',
  attendance: '/obecnosci',
  members: '/czlonkowie',
  equipment: '/wyposazenie',
  files: '/pliki',
  auditLogs: '/dziennik-zdarzen',
  settings: '/ustawienia',
  users: '/uzytkownicy',
  permissions: '/uprawnienia',
  profile: '/profil',
  login: '/logowanie',
  accessDenied: '/brak-dostepu',
  notFound: '*',
} as const;

export type AppRoute = keyof typeof appRoutes;

export const navigationSections: NavigationSection[] = [
  {
    id: 'main',
    title: 'GŁÓWNE',
    items: [
      {
        id: 'home',
        path: appRoutes.home,
        label: 'Panel główny',
        icon: House,
        permission: 'home.view',
      },
      {
        id: 'calendar',
        path: appRoutes.calendar,
        label: 'Kalendarz',
        icon: CalendarDays,
        permission: 'calendar.view',
      },
    ],
  },
  {
    id: 'youth',
    title: 'STREFA MDP',
    items: [
      {
        id: 'youth',
        path: appRoutes.youth,
        label: 'Dla druhów MDP',
        icon: Flame,
        permission: 'youth.view',
      },
    ],
  },
  {
    id: 'activity',
    title: 'AKTYWNOŚĆ',
    items: [
      {
        id: 'events',
        path: appRoutes.events,
        label: 'Wydarzenia',
        icon: Flag,
        permission: 'events.view',
      },
      {
        id: 'attendance',
        path: appRoutes.attendance,
        label: 'Obecności',
        icon: Users,
        permission: 'attendance.view',
      },
      {
        id: 'members',
        path: appRoutes.members,
        label: 'Członkowie',
        icon: UserRound,
        permission: 'members.view',
      },
    ],
  },
  {
    id: 'resources',
    title: 'ZASOBY',
    items: [
      {
        id: 'equipment',
        path: appRoutes.equipment,
        label: 'Wyposażenie',
        icon: Box,
        permission: 'equipment.view',
      },
      {
        id: 'files',
        path: appRoutes.files,
        label: 'Pliki',
        icon: FolderOpen,
        permission: 'files.view',
      },
    ],
  },
  {
    id: 'system',
    title: 'SYSTEM',
    items: [
      {
        id: 'auditLogs',
        path: appRoutes.auditLogs,
        label: 'Dziennik zdarzeń',
        icon: ClipboardList,
        permission: 'auditLogs.view',
      },
      {
        id: 'settings',
        path: appRoutes.settings,
        label: 'Ustawienia',
        icon: Settings,
        permission: 'settings.view',
      },
    ],
  },
  {
    id: 'administration',
    title: 'ADMINISTRACJA',
    items: [
      {
        id: 'users',
        path: appRoutes.users,
        label: 'Użytkownicy',
        icon: Users,
        permission: 'users.view',
      },
      {
        id: 'permissions',
        path: appRoutes.permissions,
        label: 'Uprawnienia',
        icon: ShieldCheck,
        permission: 'permissions.view',
      },
    ],
  },
];

export const navigationItems: NavigationItem[] = navigationSections.flatMap(
  (section) => section.items
);

export const youthRoutes = [
  appRoutes.youth,
  appRoutes.youthCalendar,
  appRoutes.youthAnnouncements,
  appRoutes.youthForum,
  appRoutes.youthFiles,
  appRoutes.youthSurveyResults,
] as const;

const pageTitles: Readonly<Record<string, string>> = {
  [appRoutes.youth]: 'Dla druhów MDP',
  [appRoutes.youthCalendar]: 'Kalendarz MDP',
  [appRoutes.youthAnnouncements]: 'Ogłoszenia i ankiety',
  [appRoutes.youthForum]: 'Forum MDP',
  [appRoutes.youthFiles]: 'Pliki MDP',
  [appRoutes.youthSurveyResults]: 'Wyniki ankiet',
  [appRoutes.profile]: 'Mój profil',
  [appRoutes.login]: 'Logowanie',
  [appRoutes.accessDenied]: 'Brak dostępu',
};

export function normalizeNavigationPath(path: string): string {
  return path.split(/[?#]/)[0].replace(/\/+$/, '').toLowerCase() || '/';
}

export function isYouthRoute(path: string): boolean {
  const normalized = normalizeNavigationPath(path);

  return (
    normalized === appRoutes.youth ||
    normalized.startsWith(`${appRoutes.youth}/`)
  );
}

export function hasPermission(
  permissions: readonly string[],
  permission: string
): boolean {
  return permissions.includes('*') || permissions.includes(permission);
}

export function getVisibleNavigation(
  permissions: readonly string[]
): NavigationSection[] {
  return navigationSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        hasPermission(permissions, item.permission)
      ),
    }))
    .filter((section) => section.items.length > 0);
}

export function getNavigationByPath(path: string): NavigationItem | undefined {
  const normalized = normalizeNavigationPath(path);

  const exactItem = navigationItems.find(
    (item) => normalizeNavigationPath(item.path) === normalized
  );

  if (exactItem) {
    return exactItem;
  }

  if (isYouthRoute(normalized)) {
    return navigationItems.find((item) => item.id === 'youth');
  }

  return undefined;
}

export function getNavigationById(id: string): NavigationItem | undefined {
  return navigationItems.find((item) => item.id === id);
}

export function isNavigationItemActive(
  item: NavigationItem,
  currentPath: string
): boolean {
  const normalizedCurrent = normalizeNavigationPath(currentPath);

  const normalizedItem = normalizeNavigationPath(item.path);

  if (normalizedItem === '/') {
    return normalizedCurrent === '/';
  }

  return (
    normalizedCurrent === normalizedItem ||
    normalizedCurrent.startsWith(`${normalizedItem}/`)
  );
}

export function getRoutePermission(path: string): string | undefined {
  return getNavigationByPath(path)?.permission;
}

export function getPageTitle(path: string): string {
  const normalized = normalizeNavigationPath(path);

  return (
    pageTitles[normalized] ??
    getNavigationByPath(normalized)?.label ??
    'Nie znaleziono strony'
  );
}

export function getFirstAvailableRoute(permissions: readonly string[]): string {
  const availableItem = navigationItems.find((item) =>
    hasPermission(permissions, item.permission)
  );

  return availableItem?.path ?? appRoutes.accessDenied;
}

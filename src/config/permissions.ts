export const PERMISSIONS = {
  ALL: '*',

  HOME_VIEW: 'home.view',
  HOME_STATISTICS: 'home.statistics',
  HOME_ACTIVITY: 'home.activity',

  CALENDAR_VIEW: 'calendar.view',
  CALENDAR_VIEW_ALL: 'calendar.viewAll',

  EVENTS_VIEW: 'events.view',
  EVENTS_CREATE: 'events.create',
  EVENTS_EDIT: 'events.edit',
  EVENTS_DELETE: 'events.delete',
  EVENTS_CANCEL: 'events.cancel',
  EVENTS_APPROVE: 'events.approve',
  EVENTS_EXPORT: 'events.export',
  EVENTS_MANAGE_AUDIENCE: 'events.manageAudience',
  EVENTS_PUBLISH: 'events.publish',

  ATTENDANCE_VIEW: 'attendance.view',
  ATTENDANCE_CREATE: 'attendance.create',
  ATTENDANCE_EDIT: 'attendance.edit',
  ATTENDANCE_DELETE: 'attendance.delete',
  ATTENDANCE_APPROVE: 'attendance.approve',
  ATTENDANCE_REOPEN: 'attendance.reopen',
  ATTENDANCE_EXPORT: 'attendance.export',
  ATTENDANCE_STATISTICS: 'attendance.statistics',

  MEMBERS_VIEW: 'members.view',
  MEMBERS_CREATE: 'members.create',
  MEMBERS_EDIT: 'members.edit',
  MEMBERS_DELETE: 'members.delete',
  MEMBERS_ARCHIVE: 'members.archive',
  MEMBERS_RESTORE: 'members.restore',
  MEMBERS_EXPORT: 'members.export',
  MEMBERS_VIEW_SENSITIVE: 'members.viewSensitive',
  MEMBERS_EDIT_SENSITIVE: 'members.editSensitive',
  MEMBERS_MANAGE_STATUS: 'members.manageStatus',
  MEMBERS_VIEW_HISTORY: 'members.viewHistory',

  EQUIPMENT_VIEW: 'equipment.view',
  EQUIPMENT_CREATE: 'equipment.create',
  EQUIPMENT_EDIT: 'equipment.edit',
  EQUIPMENT_DELETE: 'equipment.delete',
  EQUIPMENT_ASSIGN: 'equipment.assign',
  EQUIPMENT_RETURN: 'equipment.return',
  EQUIPMENT_EXPORT: 'equipment.export',
  EQUIPMENT_VIEW_HISTORY: 'equipment.viewHistory',
  EQUIPMENT_MANAGE_STATUS: 'equipment.manageStatus',
  EQUIPMENT_MANAGE_CATEGORIES: 'equipment.manageCategories',

  FILES_VIEW: 'files.view',
  FILES_UPLOAD: 'files.upload',
  FILES_DOWNLOAD: 'files.download',
  FILES_CREATE: 'files.create',
  FILES_EDIT: 'files.edit',
  FILES_DELETE: 'files.delete',
  FILES_DELETE_PERMANENT: 'files.deletePermanent',
  FILES_MOVE: 'files.move',
  FILES_SHARE: 'files.share',
  FILES_RENAME: 'files.rename',
  FILES_PREVIEW: 'files.preview',
  FILES_MANAGE_ALL: 'files.manageAll',

  FOLDERS_CREATE: 'folders.create',
  FOLDERS_EDIT: 'folders.edit',
  FOLDERS_DELETE: 'folders.delete',
  FOLDERS_MOVE: 'folders.move',
  FOLDERS_SHARE: 'folders.share',

  YOUTH_VIEW: 'youth.view',
  YOUTH_CALENDAR_VIEW: 'youth.calendar.view',
  YOUTH_MEMBERS_VIEW: 'youth.members.view',
  YOUTH_DOCUMENTS_VIEW: 'youth.documents.view',
  YOUTH_DOCUMENTS_MANAGE: 'youth.documents.manage',
  YOUTH_DOCUMENTS_DOWNLOAD: 'youth.documents.download',
  YOUTH_ANNOUNCEMENTS_VIEW: 'youth.announcements.view',
  YOUTH_ANNOUNCEMENTS_MANAGE: 'youth.announcements.manage',

  YOUTH_ANNOUNCEMENTS_CREATE: 'youth.announcements.create',
  YOUTH_ANNOUNCEMENTS_EDIT: 'youth.announcements.edit',
  YOUTH_ANNOUNCEMENTS_DELETE: 'youth.announcements.delete',
  YOUTH_ANNOUNCEMENTS_PUBLISH: 'youth.announcements.publish',
  YOUTH_ANNOUNCEMENTS_ARCHIVE: 'youth.announcements.archive',
  YOUTH_ANNOUNCEMENTS_MANAGE_AUDIENCE: 'youth.announcements.manageAudience',
  YOUTH_ANNOUNCEMENTS_CONFIRM: 'youth.announcements.confirm',
  YOUTH_ANNOUNCEMENTS_CONFIRMATIONS: 'youth.announcements.confirmations',
  YOUTH_ANNOUNCEMENTS_VIEW_CONFIRMATIONS:
    'youth.announcements.viewConfirmations',
  YOUTH_SURVEYS_VIEW: 'youth.surveys.view',
  YOUTH_SURVEYS_MANAGE: 'youth.surveys.manage',
  YOUTH_SURVEYS_CREATE: 'youth.surveys.create',
  YOUTH_SURVEYS_EDIT: 'youth.surveys.edit',
  YOUTH_SURVEYS_PUBLISH: 'youth.surveys.publish',
  YOUTH_SURVEYS_CLOSE: 'youth.surveys.close',
  YOUTH_SURVEYS_ARCHIVE: 'youth.surveys.archive',
  YOUTH_SURVEYS_DELETE: 'youth.surveys.delete',
  YOUTH_SURVEYS_RESPOND: 'youth.surveys.respond',
  YOUTH_SURVEYS_MANAGE_AUDIENCE: 'youth.surveys.manageAudience',
  YOUTH_SURVEYS_RESULTS: 'youth.surveys.results',
  YOUTH_SURVEYS_VIEW_RESULTS: 'youth.surveys.viewResults',
  YOUTH_SURVEYS_RESULTS_DETAILS: 'youth.surveys.resultsDetails',
  YOUTH_SURVEYS_VIEW_INDIVIDUAL_RESPONSES:
    'youth.surveys.viewIndividualResponses',
  YOUTH_SURVEYS_EXPORT: 'youth.surveys.export',
  YOUTH_SURVEYS_EXPORT_PDF: 'youth.surveys.exportPdf',
  YOUTH_SURVEYS_EXPORT_EXCEL: 'youth.surveys.exportExcel',
  YOUTH_FORUM_VIEW: 'youth.forum.view',
  YOUTH_FORUM_CREATE: 'youth.forum.create',
  YOUTH_FORUM_REPLY: 'youth.forum.reply',
  YOUTH_FORUM_EDIT_OWN: 'youth.forum.editOwn',
  YOUTH_FORUM_DELETE: 'youth.forum.delete',
  YOUTH_FORUM_DELETE_OWN: 'youth.forum.deleteOwn',
  YOUTH_FORUM_PIN: 'youth.forum.pin',
  YOUTH_FORUM_CLOSE: 'youth.forum.close',
  YOUTH_FORUM_MODERATE: 'youth.forum.moderate',
  YOUTH_FORUM_REPORT: 'youth.forum.report',
  YOUTH_FORUM_VIEW_REPORTS: 'youth.forum.viewReports',
  YOUTH_FORUM_ARCHIVE: 'youth.forum.archive',
  YOUTH_FORUM_RESOLVE_REPORTS: 'youth.forum.resolveReports',
  YOUTH_FORUM_VIEW_PRIVATE_ALL: 'youth.forum.viewPrivateAll',
  YOUTH_FORUM_CREATE_PRIVATE: 'youth.forum.createPrivate',
  YOUTH_FORUM_MANAGE_AUDIENCE: 'youth.forum.manageAudience',
  YOUTH_FILES_VIEW: 'youth.files.view',
  YOUTH_FILES_PREVIEW: 'youth.files.preview',
  YOUTH_FILES_DOWNLOAD: 'youth.files.download',
  YOUTH_FILES_UPLOAD: 'youth.files.upload',
  YOUTH_FILES_CREATE: 'youth.files.create',
  YOUTH_FILES_EDIT: 'youth.files.edit',
  YOUTH_FILES_RENAME: 'youth.files.rename',
  YOUTH_FILES_MOVE: 'youth.files.move',
  YOUTH_FILES_SHARE: 'youth.files.share',
  YOUTH_FILES_DELETE: 'youth.files.delete',
  YOUTH_FILES_DELETE_PERMANENT: 'youth.files.deletePermanent',

  ANNOUNCEMENTS_CREATE: 'announcements.create',
  ANNOUNCEMENTS_EDIT: 'announcements.edit',
  ANNOUNCEMENTS_DELETE: 'announcements.delete',
  ANNOUNCEMENTS_PUBLISH: 'announcements.publish',
  ANNOUNCEMENTS_MANAGE_AUDIENCE: 'announcements.manageAudience',

  AUDIT_LOGS_VIEW: 'auditLogs.view',
  AUDIT_LOGS_EXPORT: 'auditLogs.export',
  AUDIT_LOGS_VIEW_DETAILS: 'auditLogs.viewDetails',

  SETTINGS_VIEW: 'settings.view',
  SETTINGS_EDIT: 'settings.edit',
  SETTINGS_MANAGE_ORGANIZATION: 'settings.manageOrganization',
  SETTINGS_MANAGE_NOTIFICATIONS: 'settings.manageNotifications',
  SETTINGS_MANAGE_INTEGRATIONS: 'settings.manageIntegrations',

  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_EDIT: 'users.edit',
  USERS_DELETE: 'users.delete',
  USERS_ACTIVATE: 'users.activate',
  USERS_DEACTIVATE: 'users.deactivate',
  USERS_RESET_PASSWORD: 'users.resetPassword',
  USERS_ASSIGN_ROLES: 'users.assignRoles',
  USERS_MANAGE_PERMISSIONS: 'users.managePermissions',
  USERS_VIEW_HISTORY: 'users.viewHistory',
  USERS_VIEW_PRIVATE_DATA: 'users.viewPrivateData',
  USERS_EDIT_PRIVATE_DATA: 'users.editPrivateData',
  USERS_VIEW_GUARDIAN_DATA: 'users.viewGuardianData',
  USERS_EDIT_GUARDIAN_DATA: 'users.editGuardianData',
  USERS_MANAGE_ACCOUNT_TYPE: 'users.manageAccountType',
  USERS_BLOCK: 'users.block',
  USERS_UNBLOCK: 'users.unblock',
  USERS_ARCHIVE: 'users.archive',
  USERS_RESTORE: 'users.restore',
  USERS_SEND_INVITATION: 'users.sendInvitation',
  USERS_RESEND_INVITATION: 'users.resendInvitation',
  USERS_VIEW_ONBOARDING: 'users.viewOnboarding',
  USERS_VIEW_VERIFICATION: 'users.viewVerification',

  PERMISSIONS_VIEW: 'permissions.view',
  PERMISSIONS_CREATE: 'permissions.create',
  PERMISSIONS_EDIT: 'permissions.edit',
  PERMISSIONS_DELETE: 'permissions.delete',
  PERMISSIONS_ASSIGN: 'permissions.assign',

  PROFILE_VIEW: 'profile.view',
  PROFILE_EDIT: 'profile.edit',
  PROFILE_CHANGE_PASSWORD: 'profile.changePassword',

  NOTIFICATIONS_VIEW: 'notifications.view',
  NOTIFICATIONS_MANAGE: 'notifications.manage',
  NOTIFICATIONS_SEND: 'notifications.send',

  REPORTS_VIEW: 'reports.view',
  REPORTS_GENERATE: 'reports.generate',
  REPORTS_EXPORT_PDF: 'reports.exportPdf',
  REPORTS_EXPORT_EXCEL: 'reports.exportExcel',
  REPORTS_EXPORT_CSV: 'reports.exportCsv',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export type PermissionList = Permission[];

export type PermissionDefinition = {
  id: Permission;
  label: string;
  description: string;
  sensitive?: boolean;
};

export type PermissionGroup = {
  id: string;
  label: string;
  permissions: PermissionDefinition[];
};

export const permissionGroups: PermissionGroup[] = [
  {
    id: 'home',
    label: 'Panel główny',
    permissions: [
      {
        id: PERMISSIONS.HOME_VIEW,
        label: 'Wyświetlanie panelu głównego',
        description: 'Dostęp do strony głównej systemu.',
      },
      {
        id: PERMISSIONS.HOME_STATISTICS,
        label: 'Wyświetlanie statystyk',
        description: 'Dostęp do statystyk organizacji.',
      },
      {
        id: PERMISSIONS.HOME_ACTIVITY,
        label: 'Wyświetlanie ostatniej aktywności',
        description: 'Dostęp do ostatnich działań w systemie.',
      },
    ],
  },
  {
    id: 'calendar',
    label: 'Kalendarz',
    permissions: [
      {
        id: PERMISSIONS.CALENDAR_VIEW,
        label: 'Wyświetlanie kalendarza',
        description: 'Dostęp do udostępnionych wydarzeń.',
      },
      {
        id: PERMISSIONS.CALENDAR_VIEW_ALL,
        label: 'Wyświetlanie wszystkich wydarzeń',
        description: 'Dostęp do wydarzeń wszystkich grup odbiorców.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'events',
    label: 'Wydarzenia',
    permissions: [
      {
        id: PERMISSIONS.EVENTS_VIEW,
        label: 'Wyświetlanie wydarzeń',
        description: 'Dostęp do dostępnych wydarzeń.',
      },
      {
        id: PERMISSIONS.EVENTS_CREATE,
        label: 'Dodawanie wydarzeń',
        description: 'Tworzenie nowych wydarzeń.',
      },
      {
        id: PERMISSIONS.EVENTS_EDIT,
        label: 'Edytowanie wydarzeń',
        description: 'Zmiana informacji o wydarzeniach.',
      },
      {
        id: PERMISSIONS.EVENTS_DELETE,
        label: 'Usuwanie wydarzeń',
        description: 'Usuwanie wydarzeń z systemu.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.EVENTS_CANCEL,
        label: 'Odwoływanie wydarzeń',
        description: 'Zmiana statusu wydarzenia na odwołane.',
      },
      {
        id: PERMISSIONS.EVENTS_APPROVE,
        label: 'Zatwierdzanie wydarzeń',
        description: 'Zatwierdzanie przygotowanych wydarzeń.',
      },
      {
        id: PERMISSIONS.EVENTS_EXPORT,
        label: 'Eksportowanie wydarzeń',
        description: 'Eksport danych dostępnych wydarzeń.',
      },
      {
        id: PERMISSIONS.EVENTS_MANAGE_AUDIENCE,
        label: 'Zarządzanie odbiorcami',
        description:
          'Określanie grup i użytkowników mających dostęp do wydarzenia.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.EVENTS_PUBLISH,
        label: 'Publikowanie wydarzeń',
        description: 'Publikowanie wydarzeń dla wybranych odbiorców.',
      },
    ],
  },
  {
    id: 'attendance',
    label: 'Obecności',
    permissions: [
      {
        id: PERMISSIONS.ATTENDANCE_VIEW,
        label: 'Wyświetlanie obecności',
        description: 'Dostęp do list obecności.',
      },
      {
        id: PERMISSIONS.ATTENDANCE_CREATE,
        label: 'Tworzenie list obecności',
        description: 'Tworzenie nowych list obecności.',
      },
      {
        id: PERMISSIONS.ATTENDANCE_EDIT,
        label: 'Edytowanie obecności',
        description: 'Zmiana statusów obecności i notatek.',
      },
      {
        id: PERMISSIONS.ATTENDANCE_DELETE,
        label: 'Usuwanie list obecności',
        description: 'Usuwanie zapisanych list obecności.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.ATTENDANCE_APPROVE,
        label: 'Zatwierdzanie obecności',
        description: 'Zatwierdzanie uzupełnionych list obecności.',
      },
      {
        id: PERMISSIONS.ATTENDANCE_REOPEN,
        label: 'Ponowne otwieranie list',
        description: 'Odblokowywanie zatwierdzonych list obecności.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.ATTENDANCE_EXPORT,
        label: 'Eksportowanie obecności',
        description: 'Eksport dostępnych list obecności.',
      },
      {
        id: PERMISSIONS.ATTENDANCE_STATISTICS,
        label: 'Statystyki frekwencji',
        description: 'Dostęp do zestawień frekwencji członków.',
      },
    ],
  },
  {
    id: 'members',
    label: 'Członkowie',
    permissions: [
      {
        id: PERMISSIONS.MEMBERS_VIEW,
        label: 'Wyświetlanie członków',
        description: 'Dostęp do podstawowych danych członków.',
      },
      {
        id: PERMISSIONS.MEMBERS_CREATE,
        label: 'Dodawanie członków',
        description: 'Rejestrowanie nowych członków.',
      },
      {
        id: PERMISSIONS.MEMBERS_EDIT,
        label: 'Edytowanie członków',
        description: 'Zmiana podstawowych danych członków.',
      },
      {
        id: PERMISSIONS.MEMBERS_DELETE,
        label: 'Usuwanie członków',
        description: 'Trwałe usuwanie rekordów członków.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.MEMBERS_ARCHIVE,
        label: 'Archiwizowanie członków',
        description: 'Przenoszenie członków do archiwum.',
      },
      {
        id: PERMISSIONS.MEMBERS_RESTORE,
        label: 'Przywracanie członków',
        description: 'Przywracanie członków z archiwum.',
      },
      {
        id: PERMISSIONS.MEMBERS_EXPORT,
        label: 'Eksportowanie członków',
        description:
          'Eksport danych członków w zakresie posiadanych uprawnień.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.MEMBERS_VIEW_SENSITIVE,
        label: 'Wyświetlanie danych chronionych',
        description:
          'Dostęp do danych kontaktowych i innych chronionych danych osobowych.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.MEMBERS_EDIT_SENSITIVE,
        label: 'Edytowanie danych chronionych',
        description: 'Zmiana chronionych danych osobowych członków.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.MEMBERS_MANAGE_STATUS,
        label: 'Zarządzanie statusem członków',
        description: 'Zmiana statusu członkostwa.',
      },
      {
        id: PERMISSIONS.MEMBERS_VIEW_HISTORY,
        label: 'Historia członków',
        description: 'Dostęp do historii zmian dotyczących członków.',
      },
    ],
  },
  {
    id: 'equipment',
    label: 'Wyposażenie',
    permissions: [
      {
        id: PERMISSIONS.EQUIPMENT_VIEW,
        label: 'Wyświetlanie wyposażenia',
        description: 'Dostęp do ewidencji wyposażenia.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_CREATE,
        label: 'Dodawanie wyposażenia',
        description: 'Rejestrowanie nowych elementów wyposażenia.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_EDIT,
        label: 'Edytowanie wyposażenia',
        description: 'Zmiana danych wyposażenia.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_DELETE,
        label: 'Usuwanie wyposażenia',
        description: 'Usuwanie wyposażenia z ewidencji.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.EQUIPMENT_ASSIGN,
        label: 'Wydawanie wyposażenia',
        description: 'Przypisywanie wyposażenia członkom.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_RETURN,
        label: 'Przyjmowanie zwrotów',
        description: 'Rejestrowanie zwrotów wyposażenia.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_EXPORT,
        label: 'Eksportowanie wyposażenia',
        description: 'Eksport ewidencji wyposażenia.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_VIEW_HISTORY,
        label: 'Historia wyposażenia',
        description: 'Dostęp do historii wydań, zwrotów i zmian.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_MANAGE_STATUS,
        label: 'Zarządzanie stanem wyposażenia',
        description: 'Zmiana stanu technicznego i dostępności.',
      },
      {
        id: PERMISSIONS.EQUIPMENT_MANAGE_CATEGORIES,
        label: 'Zarządzanie kategoriami',
        description: 'Tworzenie i edytowanie kategorii wyposażenia.',
      },
    ],
  },
  {
    id: 'files',
    label: 'Pliki',
    permissions: [
      {
        id: PERMISSIONS.FILES_VIEW,
        label: 'Wyświetlanie plików',
        description: 'Dostęp do udostępnionych plików.',
      },
      {
        id: PERMISSIONS.FILES_UPLOAD,
        label: 'Przesyłanie plików',
        description: 'Przesyłanie plików do magazynu danych.',
      },
      {
        id: PERMISSIONS.FILES_DOWNLOAD,
        label: 'Pobieranie plików',
        description: 'Pobieranie dostępnych plików.',
      },
      {
        id: PERMISSIONS.FILES_CREATE,
        label: 'Tworzenie plików',
        description: 'Tworzenie plików tekstowych w systemie.',
      },
      {
        id: PERMISSIONS.FILES_EDIT,
        label: 'Edytowanie plików',
        description: 'Zmiana zawartości dostępnych plików.',
      },
      {
        id: PERMISSIONS.FILES_DELETE,
        label: 'Przenoszenie plików do kosza',
        description: 'Przenoszenie plików do kosza z możliwością przywrócenia.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.FILES_DELETE_PERMANENT,
        label: 'Trwałe usuwanie plików i folderów',
        description:
          'Nieodwracalne usuwanie własnych elementów z kosza zgodnie z uprawnieniami serwera.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.FILES_MOVE,
        label: 'Przenoszenie plików',
        description: 'Przenoszenie plików pomiędzy folderami.',
      },
      {
        id: PERMISSIONS.FILES_SHARE,
        label: 'Udostępnianie plików',
        description: 'Nadawanie dostępu do plików wybranym odbiorcom.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.FILES_RENAME,
        label: 'Zmiana nazw plików',
        description: 'Zmienianie nazw dostępnych plików.',
      },
      {
        id: PERMISSIONS.FILES_PREVIEW,
        label: 'Podgląd plików',
        description: 'Otwieranie podglądu dostępnych plików.',
      },
      {
        id: PERMISSIONS.FILES_MANAGE_ALL,
        label: 'Zarządzanie wszystkimi plikami',
        description:
          'Dostęp administracyjny do plików niezależnie od grupy odbiorców.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'folders',
    label: 'Foldery',
    permissions: [
      {
        id: PERMISSIONS.FOLDERS_CREATE,
        label: 'Tworzenie folderów',
        description: 'Tworzenie folderów i podfolderów.',
      },
      {
        id: PERMISSIONS.FOLDERS_EDIT,
        label: 'Edytowanie folderów',
        description: 'Zmiana nazw i informacji o folderach.',
      },
      {
        id: PERMISSIONS.FOLDERS_DELETE,
        label: 'Usuwanie folderów',
        description:
          'Usuwanie folderów zgodnie z uprawnieniami do ich zawartości.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.FOLDERS_MOVE,
        label: 'Przenoszenie folderów',
        description: 'Zmiana położenia folderów.',
      },
      {
        id: PERMISSIONS.FOLDERS_SHARE,
        label: 'Udostępnianie folderów',
        description: 'Zarządzanie odbiorcami folderów.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'youth',
    label: 'Dla druhów MDP',
    permissions: [
      {
        id: PERMISSIONS.YOUTH_VIEW,
        label: 'Dostęp do strefy MDP',
        description: 'Wyświetlanie modułu dla druhów MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_CALENDAR_VIEW,
        label: 'Kalendarz MDP',
        description: 'Wyświetlanie wydarzeń udostępnionych druhom.',
      },
      {
        id: PERMISSIONS.YOUTH_MEMBERS_VIEW,
        label: 'Lista druhów MDP',
        description: 'Wyświetlanie imion i nazwisk aktywnych członków MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_DOCUMENTS_VIEW,
        label: 'Wyświetlanie dokumentów MDP (starsze uprawnienie)',
        description: 'Dostęp do dokumentów udostępnionych druhom.',
      },
      {
        id: PERMISSIONS.YOUTH_DOCUMENTS_MANAGE,
        label: 'Zarządzanie dokumentami MDP (starsze uprawnienie)',
        description: 'Zarządzanie dokumentami udostępnianymi druhom.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_DOCUMENTS_DOWNLOAD,
        label: 'Pobieranie dokumentów MDP (starsze uprawnienie)',
        description: 'Pobieranie udostępnionych zgód i dokumentów.',
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_VIEW,
        label: 'Wyświetlanie ogłoszeń MDP',
        description: 'Dostęp do ogłoszeń przeznaczonych dla druhów.',
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_MANAGE,
        label: 'Zarządzanie ogłoszeniami MDP',
        description: 'Zarządzanie sekcją ogłoszeń dla druhów.',
      },
    ],
  },
  {
    id: 'youthAnnouncements',
    label: 'Ogłoszenia MDP',
    permissions: [
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_CREATE,
        label: 'Tworzenie ogłoszeń MDP',
        description:
          'Tworzenie ogłoszeń w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_EDIT,
        label: 'Edytowanie ogłoszeń MDP',
        description:
          'Edytowanie ogłoszeń w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_DELETE,
        label: 'Usuwanie ogłoszeń MDP',
        description:
          'Usuwanie ogłoszeń w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_PUBLISH,
        label: 'Publikowanie ogłoszeń MDP',
        description:
          'Publikowanie ogłoszeń w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_ARCHIVE,
        label: 'Archiwizowanie ogłoszeń',
        description:
          'Archiwizowanie ogłoszeń w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_MANAGE_AUDIENCE,
        label: 'Wybieranie odbiorców',
        description:
          'Wybieranie odbiorców w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_CONFIRM,
        label: 'Potwierdzanie zapoznania się',
        description:
          'Potwierdzanie zapoznania się w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_CONFIRMATIONS,
        label: 'Potwierdzenia ogłoszeń',
        description: 'Odczyt potwierdzeń ogłoszeń.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_ANNOUNCEMENTS_VIEW_CONFIRMATIONS,
        label: 'Podgląd potwierdzeń (starsze)',
        description:
          'Podgląd potwierdzeń w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'youthSurveys',
    label: 'Ankiety MDP',
    permissions: [
      {
        id: PERMISSIONS.YOUTH_SURVEYS_VIEW,
        label: 'Wyświetlanie ankiet',
        description:
          'Wyświetlanie ankiet w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_MANAGE,
        label: 'Zarządzanie ankietami',
        description:
          'Zarządzanie ankietami w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_CREATE,
        label: 'Tworzenie ankiet',
        description:
          'Tworzenie ankiet w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_EDIT,
        label: 'Edytowanie ankiet',
        description:
          'Edytowanie ankiet w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_PUBLISH,
        label: 'Publikowanie ankiet',
        description:
          'Publikowanie ankiet w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_CLOSE,
        label: 'Zamykanie ankiet',
        description:
          'Zamykanie ankiet w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_ARCHIVE,
        label: 'Archiwizowanie ankiet',
        description:
          'Archiwizowanie ankiet w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_DELETE,
        label: 'Usuwanie ankiet',
        description:
          'Usuwanie ankiet w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_RESPOND,
        label: 'Wypełnianie ankiet',
        description:
          'Wypełnianie ankiet w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_MANAGE_AUDIENCE,
        label: 'Wybieranie odbiorców ankiet',
        description:
          'Wybieranie odbiorców ankiet w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_RESULTS,
        label: 'Wyniki ankiet',
        description: 'Podgląd statystyk i wykresów ankiet.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_VIEW_RESULTS,
        label: 'Wyświetlanie wyników ankiet (starsze)',
        description:
          'Wyświetlanie wyników ankiet w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_RESULTS_DETAILS,
        label: 'Imienne wyniki ankiet',
        description: 'Odczyt odpowiedzi i respondentów ankiet imiennych.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_VIEW_INDIVIDUAL_RESPONSES,
        label: 'Wyświetlanie odpowiedzi imiennych (starsze)',
        description:
          'Wyświetlanie odpowiedzi imiennych w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_EXPORT,
        label: 'Eksport wyników ankiet',
        description: 'Zezwala na eksport w przyznanym formacie.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_EXPORT_PDF,
        label: 'Eksport wyników do PDF',
        description:
          'Eksport wyników do PDF w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_SURVEYS_EXPORT_EXCEL,
        label: 'Eksport wyników do Excel',
        description:
          'Eksport wyników do Excel w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'youthForum',
    label: 'Forum MDP',
    permissions: [
      {
        id: PERMISSIONS.YOUTH_FORUM_VIEW,
        label: 'Wyświetlanie forum',
        description:
          'Wyświetlanie forum w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_CREATE,
        label: 'Tworzenie wątków',
        description:
          'Tworzenie wątków w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_REPLY,
        label: 'Dodawanie odpowiedzi',
        description:
          'Dodawanie odpowiedzi w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_EDIT_OWN,
        label: 'Edytowanie własnych wpisów',
        description:
          'Edytowanie własnych wpisów w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_DELETE,
        label: 'Usuwanie wpisów forum',
        description:
          'Zezwala opiekunowi na usuwanie wpisów innych użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_DELETE_OWN,
        label: 'Usuwanie własnych wpisów',
        description:
          'Usuwanie własnych wpisów w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_PIN,
        label: 'Przypinanie wątków',
        description:
          'Przypinanie wątków w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_CLOSE,
        label: 'Zamykanie i otwieranie wątków',
        description:
          'Zamykanie i otwieranie wątków w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_MODERATE,
        label: 'Moderowanie forum',
        description:
          'Moderowanie forum w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_REPORT,
        label: 'Zgłaszanie treści',
        description:
          'Zgłaszanie treści w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_MANAGE_AUDIENCE,
        label: 'Zarządzanie odbiorcami dyskusji',
        description: 'Zmienianie widoczności i list odbiorców wątków.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_CREATE_PRIVATE,
        label: 'Tworzenie ograniczonych dyskusji',
        description: 'Tworzenie wątków dostępnych wybranym odbiorcom.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_VIEW_PRIVATE_ALL,
        label: 'Podgląd wszystkich prywatnych dyskusji',
        description:
          'Dostęp moderacyjny do dyskusji ograniczonych. Wyłącznie dla opiekunów i administratora.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_RESOLVE_REPORTS,
        label: 'Rozpatrywanie zgłoszeń',
        description: 'Rozstrzyganie i odrzucanie zgłoszeń forum.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_ARCHIVE,
        label: 'Archiwizowanie dyskusji',
        description: 'Przenoszenie dyskusji do archiwum.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FORUM_VIEW_REPORTS,
        label: 'Wyświetlanie zgłoszeń',
        description:
          'Wyświetlanie zgłoszeń w zakresie nadanego dostępu do strefy MDP.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'youthFiles',
    label: 'Pliki MDP',
    permissions: [
      {
        id: PERMISSIONS.YOUTH_FILES_VIEW,
        label: 'Dostęp do plików MDP',
        description:
          'Dostęp do plików MDP w zakresie nadanego dostępu do strefy MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FILES_PREVIEW,
        label: 'Podgląd plików MDP',
        description: 'Podgląd udostępnionych plików w strefie MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FILES_DOWNLOAD,
        label: 'Pobieranie plików MDP',
        description: 'Pobieranie udostępnionych plików w strefie MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FILES_UPLOAD,
        label: 'Dodawanie plików MDP',
        description: 'Przesyłanie plików do dostępnych folderów MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FILES_CREATE,
        label: 'Tworzenie folderów MDP',
        description: 'Tworzenie folderów w strefie MDP.',
      },
      {
        id: PERMISSIONS.YOUTH_FILES_EDIT,
        label: 'Edycja plików i folderów MDP',
        description: 'Zmiana opisów dostępnych plików i folderów.',
      },
      {
        id: PERMISSIONS.YOUTH_FILES_RENAME,
        label: 'Zmiana nazw plików i folderów MDP',
        description: 'Zmiana nazw dostępnych plików i folderów.',
      },
      {
        id: PERMISSIONS.YOUTH_FILES_MOVE,
        label: 'Przenoszenie plików i folderów MDP',
        description: 'Zmiana położenia dostępnych elementów.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FILES_SHARE,
        label: 'Zarządzanie odbiorcami plików MDP',
        description:
          'Zmiana dostępu do plików i folderów w dozwolonym zakresie.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FILES_DELETE,
        label: 'Usuwanie i przywracanie plików MDP',
        description:
          'Przenoszenie dostępnych elementów do kosza i ich przywracanie.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.YOUTH_FILES_DELETE_PERMANENT,
        label: 'Trwałe usuwanie własnych plików MDP',
        description: 'Nieodwracalne usuwanie własnych elementów z kosza.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'announcements',
    label: 'Ogłoszenia ogólne',
    permissions: [
      {
        id: PERMISSIONS.ANNOUNCEMENTS_CREATE,
        label: 'Tworzenie ogłoszeń ogólnych',
        description: 'Dodawanie nowych ogłoszeń.',
      },
      {
        id: PERMISSIONS.ANNOUNCEMENTS_EDIT,
        label: 'Edytowanie ogłoszeń ogólnych',
        description: 'Zmiana treści ogłoszeń.',
      },
      {
        id: PERMISSIONS.ANNOUNCEMENTS_DELETE,
        label: 'Usuwanie ogłoszeń ogólnych',
        description: 'Usuwanie ogłoszeń z systemu.',
      },
      {
        id: PERMISSIONS.ANNOUNCEMENTS_PUBLISH,
        label: 'Publikowanie ogłoszeń ogólnych',
        description: 'Publikowanie przygotowanych ogłoszeń.',
      },
      {
        id: PERMISSIONS.ANNOUNCEMENTS_MANAGE_AUDIENCE,
        label: 'Zarządzanie odbiorcami ogłoszeń',
        description: 'Wybieranie odbiorców ogłoszeń.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'auditLogs',
    label: 'Dziennik zdarzeń',
    permissions: [
      {
        id: PERMISSIONS.AUDIT_LOGS_VIEW,
        label: 'Wyświetlanie dziennika zdarzeń',
        description: 'Dostęp do historii operacji w systemie.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.AUDIT_LOGS_EXPORT,
        label: 'Eksportowanie dziennika zdarzeń',
        description: 'Eksport dostępnych zapisów dziennika.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.AUDIT_LOGS_VIEW_DETAILS,
        label: 'Szczegóły operacji',
        description: 'Dostęp do szczegółowych informacji o zmianach.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'settings',
    label: 'Ustawienia',
    permissions: [
      {
        id: PERMISSIONS.SETTINGS_VIEW,
        label: 'Wyświetlanie ustawień',
        description: 'Dostęp do ustawień systemu.',
      },
      {
        id: PERMISSIONS.SETTINGS_EDIT,
        label: 'Edytowanie ustawień',
        description: 'Zmiana ogólnej konfiguracji systemu.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.SETTINGS_MANAGE_ORGANIZATION,
        label: 'Zarządzanie organizacją',
        description: 'Zmiana danych i konfiguracji organizacji.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.SETTINGS_MANAGE_NOTIFICATIONS,
        label: 'Konfiguracja powiadomień',
        description: 'Zarządzanie ustawieniami powiadomień systemowych.',
      },
      {
        id: PERMISSIONS.SETTINGS_MANAGE_INTEGRATIONS,
        label: 'Zarządzanie integracjami',
        description: 'Konfigurowanie integracji z usługami zewnętrznymi.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'users',
    label: 'Użytkownicy',
    permissions: [
      {
        id: PERMISSIONS.USERS_VIEW,
        label: 'Wyświetlanie użytkowników',
        description: 'Dostęp do listy kont użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_CREATE,
        label: 'Tworzenie użytkowników',
        description: 'Tworzenie nowych kont użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_EDIT,
        label: 'Edytowanie użytkowników',
        description: 'Zmiana danych kont użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_DELETE,
        label: 'Usuwanie użytkowników',
        description: 'Trwałe usuwanie kont użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_ACTIVATE,
        label: 'Aktywowanie kont',
        description: 'Przywracanie dostępu użytkownikom.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_DEACTIVATE,
        label: 'Dezaktywowanie kont',
        description: 'Blokowanie dostępu użytkownikom.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_RESET_PASSWORD,
        label: 'Resetowanie haseł',
        description: 'Inicjowanie procedury resetowania hasła.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_ASSIGN_ROLES,
        label: 'Przypisywanie ról',
        description: 'Przypisywanie użytkownikom dostępnych ról.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_MANAGE_PERMISSIONS,
        label: 'Zarządzanie uprawnieniami użytkowników',
        description: 'Nadawanie indywidualnych uprawnień użytkownikom.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_VIEW_HISTORY,
        label: 'Historia użytkowników',
        description: 'Dostęp do historii zmian kont użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_VIEW_PRIVATE_DATA,
        label: 'Wyświetlanie danych prywatnych',
        description: 'Dostęp do dat urodzenia i prywatnych numerów telefonów.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_EDIT_PRIVATE_DATA,
        label: 'Edytowanie danych prywatnych',
        description: 'Zmiana dat urodzenia i prywatnych numerów telefonów.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_VIEW_GUARDIAN_DATA,
        label: 'Wyświetlanie danych opiekunów',
        description: 'Dostęp do danych kontaktowych rodziców i opiekunów.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_EDIT_GUARDIAN_DATA,
        label: 'Edytowanie danych opiekunów',
        description: 'Zmiana danych rodziców i opiekunów.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_MANAGE_ACCOUNT_TYPE,
        label: 'Zmiana grupy użytkownika',
        description: 'Zmiana typu konta bez nadawania roli administratora.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_BLOCK,
        label: 'Blokowanie kont',
        description: 'Blokowanie dostępu do aplikacji.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_UNBLOCK,
        label: 'Odblokowywanie kont',
        description: 'Przenoszenie zablokowanego konta do stanu nieaktywnego.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_ARCHIVE,
        label: 'Archiwizowanie kont',
        description: 'Przenoszenie kont do archiwum.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_RESTORE,
        label: 'Przywracanie kont',
        description: 'Przywracanie kont z archiwum do stanu nieaktywnego.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_SEND_INVITATION,
        label: 'Wysyłanie zaproszeń',
        description: 'Inicjowanie konfiguracji konta przez wiadomość e-mail.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_RESEND_INVITATION,
        label: 'Ponowne wysyłanie zaproszeń',
        description: 'Ponawianie wysyłki wiadomości konfiguracyjnej.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_VIEW_ONBOARDING,
        label: 'Podgląd konfiguracji konta',
        description: 'Dostęp do informacji o postępie konfiguracji konta.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.USERS_VIEW_VERIFICATION,
        label: 'Podgląd weryfikacji adresu e-mail',
        description:
          'Dostęp do informacji o statusie weryfikacji adresu e-mail.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'permissions',
    label: 'Role i uprawnienia',
    permissions: [
      {
        id: PERMISSIONS.PERMISSIONS_VIEW,
        label: 'Wyświetlanie ról i uprawnień',
        description: 'Dostęp do konfiguracji ról i uprawnień.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.PERMISSIONS_CREATE,
        label: 'Tworzenie ról',
        description: 'Tworzenie nowych ról użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.PERMISSIONS_EDIT,
        label: 'Edytowanie ról',
        description: 'Zmiana nazw i konfiguracji istniejących ról.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.PERMISSIONS_DELETE,
        label: 'Usuwanie ról',
        description: 'Usuwanie niestandardowych ról użytkowników.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.PERMISSIONS_ASSIGN,
        label: 'Nadawanie uprawnień',
        description: 'Przypisywanie uprawnień do ról.',
        sensitive: true,
      },
    ],
  },
  {
    id: 'profile',
    label: 'Mój profil',
    permissions: [
      {
        id: PERMISSIONS.PROFILE_VIEW,
        label: 'Wyświetlanie własnego profilu',
        description: 'Dostęp do własnego konta.',
      },
      {
        id: PERMISSIONS.PROFILE_EDIT,
        label: 'Edytowanie własnego profilu',
        description: 'Zmiana dozwolonych danych własnego konta.',
      },
      {
        id: PERMISSIONS.PROFILE_CHANGE_PASSWORD,
        label: 'Zmiana własnego hasła',
        description: 'Zmiana hasła własnego konta.',
      },
    ],
  },
  {
    id: 'notifications',
    label: 'Powiadomienia',
    permissions: [
      {
        id: PERMISSIONS.NOTIFICATIONS_VIEW,
        label: 'Wyświetlanie powiadomień',
        description: 'Dostęp do własnych powiadomień.',
      },
      {
        id: PERMISSIONS.NOTIFICATIONS_MANAGE,
        label: 'Zarządzanie powiadomieniami',
        description: 'Zarządzanie powiadomieniami systemowymi.',
        sensitive: true,
      },
      {
        id: PERMISSIONS.NOTIFICATIONS_SEND,
        label: 'Wysyłanie powiadomień',
        description: 'Wysyłanie powiadomień wybranym odbiorcom.',
      },
    ],
  },
  {
    id: 'reports',
    label: 'Raporty i eksport',
    permissions: [
      {
        id: PERMISSIONS.REPORTS_VIEW,
        label: 'Wyświetlanie raportów',
        description: 'Dostęp do dostępnych raportów.',
      },
      {
        id: PERMISSIONS.REPORTS_GENERATE,
        label: 'Generowanie raportów',
        description: 'Tworzenie raportów z dostępnych danych.',
      },
      {
        id: PERMISSIONS.REPORTS_EXPORT_PDF,
        label: 'Eksport do PDF',
        description: 'Zapisywanie raportów w formacie PDF.',
      },
      {
        id: PERMISSIONS.REPORTS_EXPORT_EXCEL,
        label: 'Eksport do Excel',
        description: 'Zapisywanie raportów w formacie XLSX.',
      },
      {
        id: PERMISSIONS.REPORTS_EXPORT_CSV,
        label: 'Eksport do CSV',
        description: 'Zapisywanie raportów w formacie CSV.',
      },
    ],
  },
];

export const permissionDefinitions: PermissionDefinition[] =
  permissionGroups.flatMap((group) => group.permissions);

export const allPermissions: Permission[] = permissionDefinitions.map(
  (permission) => permission.id,
);

export const sensitivePermissions: Permission[] = permissionDefinitions
  .filter((permission) => permission.sensitive)
  .map((permission) => permission.id);

export function isValidPermission(
  permission: unknown,
): permission is Permission {
  return (
    typeof permission === 'string' &&
    (permission === PERMISSIONS.ALL ||
      allPermissions.includes(permission as Permission))
  );
}

export function hasPermission(
  permissions: readonly string[],
  requiredPermission: string,
): boolean {
  if (!isValidPermission(requiredPermission)) {
    return false;
  }

  return (
    permissions.includes(PERMISSIONS.ALL) ||
    permissions.includes(requiredPermission)
  );
}

export function hasAnyPermission(
  permissions: readonly string[],
  requiredPermissions: readonly string[],
): boolean {
  return requiredPermissions.some((permission) =>
    hasPermission(permissions, permission),
  );
}

export function hasAllPermissions(
  permissions: readonly string[],
  requiredPermissions: readonly string[],
): boolean {
  return requiredPermissions.every((permission) =>
    hasPermission(permissions, permission),
  );
}

export function getPermissionDefinition(
  permission: string,
): PermissionDefinition | undefined {
  return permissionDefinitions.find((item) => item.id === permission);
}

export function getPermissionLabel(permission: string): string {
  if (permission === PERMISSIONS.ALL) {
    return 'Pełny dostęp administracyjny';
  }

  return getPermissionDefinition(permission)?.label ?? 'Nieznane uprawnienie';
}

export function getPermissionDescription(permission: string): string {
  if (permission === PERMISSIONS.ALL) {
    return 'Pełny dostęp do wszystkich uprawnień systemowych.';
  }

  return (
    getPermissionDefinition(permission)?.description ??
    'Brak opisu uprawnienia.'
  );
}

export function getPermissionGroup(
  groupId: string,
): PermissionGroup | undefined {
  return permissionGroups.find((group) => group.id === groupId);
}

export function getGroupPermissions(groupId: string): Permission[] {
  return (
    getPermissionGroup(groupId)?.permissions.map(
      (permission) => permission.id,
    ) ?? []
  );
}

export function normalizePermissions(
  permissions: readonly unknown[],
): Permission[] {
  return [...new Set(permissions.filter(isValidPermission))];
}

export function mergePermissions(
  ...permissionLists: (readonly string[])[]
): Permission[] {
  return normalizePermissions(permissionLists.flat());
}

export function isSensitivePermission(permission: string): boolean {
  return (
    permission === PERMISSIONS.ALL ||
    sensitivePermissions.includes(permission as Permission)
  );
}

export function countGrantedPermissions(
  permissions: readonly string[],
): number {
  if (permissions.includes(PERMISSIONS.ALL)) {
    return allPermissions.length;
  }

  return normalizePermissions(permissions).length;
}

export function canGrantPermissions(
  actorPermissions: readonly string[],
  targetPermissions: readonly string[],
): boolean {
  if (!hasPermission(actorPermissions, PERMISSIONS.PERMISSIONS_ASSIGN)) {
    return false;
  }

  return targetPermissions.every(
    (permission) =>
      isValidPermission(permission) &&
      hasPermission(actorPermissions, permission),
  );
}

import { permissionGroups, type Permission } from './permissions';
export const legacyAliases: Readonly<Record<string, Permission | undefined>> = {
  'youth.announcements.confirmations': 'youth.announcements.viewConfirmations',
  'youth.surveys.results': 'youth.surveys.viewResults',
  'youth.surveys.resultsDetails': 'youth.surveys.viewIndividualResponses',
  'youth.files.view': 'youth.documents.view',
  'youth.files.download': 'youth.documents.download',
};

const canonical = new Map(
  Object.entries(legacyAliases).map(([id, old]) => [old, id as Permission]),
);
export function displayId(id: Permission): Permission {
  return canonical.get(id) ?? id;
}
const unconfirmed = new Set(
  `events.delete events.approve attendance.delete attendance.approve attendance.reopen members.create members.delete members.archive members.restore members.manageStatus members.viewHistory equipment.manageStatus equipment.manageCategories announcements.create announcements.edit announcements.delete announcements.publish announcements.manageAudience settings.edit settings.manageOrganization settings.manageNotifications settings.manageIntegrations users.delete users.viewHistory users.editGuardianData users.sendInvitation users.resendInvitation users.viewOnboarding users.viewVerification permissions.delete profile.edit profile.changePassword notifications.view notifications.manage notifications.send reports.view reports.generate reports.exportPdf reports.exportExcel reports.exportCsv`.split(
    ' ',
  ),
);
function hint(id: Permission) {
  if (id === 'permissions.delete')
    return 'Usuwanie ról jest wyłączone w aplikacji.';
  if (
    ['permissions.create', 'permissions.edit', 'permissions.assign'].includes(
      id,
    )
  )
    return 'W panelu ról operacja jest zastrzeżona dla głównego administratora.';
  if (id === 'youth.members.view')
    return 'W strefie MDP nie ma osobnego widoku członków.';
  if (id === 'youth.documents.manage')
    return 'Starsza opcja. Dostęp do plików ustaw osobno w sekcji plików MDP.';
  if (id.endsWith('.manageAudience') && id.startsWith('youth.'))
    return 'Pozwala zmieniać odbiorców podczas tworzenia lub edycji. Domyślnie nowa treść trafia do wszystkich druhów MDP.';
  if (unconfirmed.has(id))
    return 'Nie znaleziono bezpośredniego użycia w interfejsie.';
  if (id === 'youth.view')
    return 'Dla kont MDP, zarządzających OSP i administratora. Wybierz też dostęp do modułów.';
  if (id === 'youth.announcements.manage')
    return 'Obejmuje tworzenie, edycję, publikację i archiwizację. Usuwanie i wybór odbiorców mają osobne ustawienia.';
  if (id === 'youth.surveys.manage')
    return 'Czynności takie jak edycja i publikacja wymagają osobnych uprawnień.';
  if (id === 'youth.surveys.resultsDetails')
    return 'Wymaga dostępu do wyników ankiet i konta zarządzającego lub administratora.';
  if (id === 'youth.forum.resolveReports')
    return 'Wymaga podglądu zgłoszeń i konta zarządzającego lub administratora.';
  if (id.startsWith('youth.'))
    return id.endsWith('.view')
      ? 'Wymaga dostępu do strefy MDP.'
      : 'Wymaga dostępu do strefy MDP i odpowiedniego modułu.';
  if (['equipment.assign', 'equipment.return'].includes(id))
    return 'Wymiana rozmiaru wymaga jednocześnie wydawania i zwrotów.';
  if (['attendance.edit', 'attendance.create'].includes(id))
    return 'Potrzebny jest też podgląd obecności i użytkowników.';
  return '';
}
const moved = permissionGroups
  .flatMap((g) => g.permissions)
  .filter((p) =>
    ['youth.announcements.view', 'youth.announcements.manage'].includes(p.id),
  );
export const catalogGroups = permissionGroups
  .map((g) => ({
    ...g,
    permissions: [
      ...(g.id === 'youthAnnouncements' ? moved : []),
      ...g.permissions.filter(
        (p) => !moved.includes(p) && displayId(p.id) === p.id,
      ),
    ].map((p) => ({
      ...p,
      description: [p.description, hint(p.id)].filter(Boolean).join(' '),
    })),
  }))
  .filter((g) => g.permissions.length);
export const catalogCount = catalogGroups.reduce(
  (n, g) => n + g.permissions.length,
  0,
);
export const displayCount = (ids: readonly Permission[]) =>
  ids.includes('*') ? catalogCount : new Set(ids.map(displayId)).size;

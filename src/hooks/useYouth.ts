import { legacyAliases as LEGACY_PERMISSION_ALIASES } from '../config/permissionCatalog';
import { useMemo } from 'react';
import { useAuth } from './useAuth';
import { usePermissions } from './usePermissions';
import { ANNOUNCEMENT_PERMISSIONS } from '../types/announcement';
import { SURVEY_PERMISSIONS } from '../types/survey';
import { FORUM_PERMISSIONS } from '../types/forum';

export const YOUTH_BASE_PATH = '/dla-druhow-mdp';

export const YOUTH_PERMISSIONS = {
  view: 'youth.view',
  calendar: 'youth.calendar.view',
  members: 'youth.members.view',
  announcements: 'youth.announcements.view',
  manageAnnouncements: 'youth.announcements.manage',
  documents: 'youth.documents.view',
  downloadDocuments: 'youth.documents.download',
  manageDocuments: 'youth.documents.manage',
  files: 'youth.files.view',
  previewFiles: 'youth.files.preview',
  downloadFiles: 'youth.files.download',
  uploadFiles: 'youth.files.upload',
  createFolders: 'youth.files.create',
  editFiles: 'youth.files.edit',
  renameFiles: 'youth.files.rename',
  moveFiles: 'youth.files.move',
  shareFiles: 'youth.files.share',
  deleteFiles: 'youth.files.delete',
  deletePermanentFiles: 'youth.files.deletePermanent',
  surveys: SURVEY_PERMISSIONS.view,
  respondSurveys: SURVEY_PERMISSIONS.respond,
  createSurveys: SURVEY_PERMISSIONS.create,
  editSurveys: SURVEY_PERMISSIONS.edit,
  publishSurveys: SURVEY_PERMISSIONS.publish,
  closeSurveys: SURVEY_PERMISSIONS.close,
  archiveSurveys: SURVEY_PERMISSIONS.archive,
  deleteSurveys: SURVEY_PERMISSIONS.delete,
  surveyResults: SURVEY_PERMISSIONS.results,
  surveyResultsDetails: SURVEY_PERMISSIONS.resultsDetails,
  surveyExport: SURVEY_PERMISSIONS.export,
  surveyExportPdf: SURVEY_PERMISSIONS.exportPdf,
  surveyExportExcel: SURVEY_PERMISSIONS.exportExcel,
  forum: FORUM_PERMISSIONS.view,
  createForumThread: FORUM_PERMISSIONS.create,
  replyForum: FORUM_PERMISSIONS.reply,
  moderateForum: FORUM_PERMISSIONS.moderate,
} as const;

export type YouthModuleId =
  | 'calendar'
  | 'announcements'
  | 'forum'
  | 'files'
  | 'surveyResults'
  | 'moderation';

export interface YouthModule {
  id: YouthModuleId;
  title: string;
  description: string;
  path: string;
  management: boolean;
}

export interface YouthAccess {
  calendar: boolean;
  announcements: boolean;
  surveys: boolean;
  forum: boolean;
  moderation: boolean;
  files: boolean;
  surveyResults: boolean;
}

export interface YouthManagement {
  announcements: boolean;
  surveys: boolean;
  forum: boolean;
  files: boolean;
  surveyResults: boolean;
}

export function useYouth() {
  const auth = useAuth();
  const permissions = usePermissions();

  const ready = auth.initialized && !auth.loading && !permissions.loading;

  const authenticated = Boolean(
    ready &&
    auth.isAuthenticated &&
    auth.isActive &&
    !auth.error &&
    !permissions.error,
  );

  const user = authenticated ? auth.user : null;
  const userId = user?.id ?? '';
  const accountType = user?.accountType ?? '';

  const hasExact = (permission: string): boolean =>
    Boolean(
      userId &&
      permissions.hasPermission(
        permission as Parameters<typeof permissions.hasPermission>[0],
      ),
    );

  const has = (permission: string): boolean => {
    if (hasExact(permission)) return true;
    const alias = LEGACY_PERMISSION_ALIASES[permission];
    return Boolean(alias && hasExact(alias));
  };

  const hasAny = (required: readonly string[]): boolean => required.some(has);

  const isAdministrator =
    Boolean(userId) && permissions.isAdministrator && has('*');
  const isMdp = Boolean(userId) && accountType === 'mdp';
  const isManagement = Boolean(userId) && accountType === 'osp_management';
  const eligible = isAdministrator || isMdp || isManagement;

  const canView = authenticated && eligible && has(YOUTH_PERMISSIONS.view);

  const canManage = canView && (isAdministrator || isManagement);

  const canViewSurveys = canView && has(YOUTH_PERMISSIONS.surveys);

  const access: YouthAccess = {
    calendar: canView && has(YOUTH_PERMISSIONS.calendar),
    announcements: canView && has(YOUTH_PERMISSIONS.announcements),
    surveys: canViewSurveys,
    forum: canView && has(YOUTH_PERMISSIONS.forum),
    moderation:
      canManage &&
      has(FORUM_PERMISSIONS.view) &&
      has(FORUM_PERMISSIONS.viewReports),
    files: canView && has(YOUTH_PERMISSIONS.files),
    surveyResults:
      canManage && canViewSurveys && has(YOUTH_PERMISSIONS.surveyResults),
  };

  const management: YouthManagement = {
    announcements:
      canManage &&
      access.announcements &&
      hasAny([
        ANNOUNCEMENT_PERMISSIONS.manage,
        ANNOUNCEMENT_PERMISSIONS.create,
        ANNOUNCEMENT_PERMISSIONS.edit,
        ANNOUNCEMENT_PERMISSIONS.publish,
        ANNOUNCEMENT_PERMISSIONS.archive,
        ANNOUNCEMENT_PERMISSIONS.delete,
        ANNOUNCEMENT_PERMISSIONS.confirmations,
      ]),

    surveys:
      canManage &&
      access.surveys &&
      hasAny([
        'youth.surveys.manage',
        SURVEY_PERMISSIONS.create,
        SURVEY_PERMISSIONS.edit,
        SURVEY_PERMISSIONS.publish,
        SURVEY_PERMISSIONS.close,
        SURVEY_PERMISSIONS.archive,
        SURVEY_PERMISSIONS.delete,
        SURVEY_PERMISSIONS.results,
        SURVEY_PERMISSIONS.resultsDetails,
      ]),

    forum: canManage && access.forum && has(FORUM_PERMISSIONS.moderate),

    files:
      canManage &&
      access.files &&
      hasAny([
        YOUTH_PERMISSIONS.uploadFiles,
        YOUTH_PERMISSIONS.createFolders,
        YOUTH_PERMISSIONS.editFiles,
        YOUTH_PERMISSIONS.renameFiles,
        YOUTH_PERMISSIONS.moveFiles,
        YOUTH_PERMISSIONS.shareFiles,
        YOUTH_PERMISSIONS.deleteFiles,
        YOUTH_PERMISSIONS.deletePermanentFiles,
      ]),

    surveyResults: access.surveyResults,
  };

  const canRespondSurveys = access.surveys && has(SURVEY_PERMISSIONS.respond);

  const canExportSurveyPdf =
    access.surveyResults &&
    has(SURVEY_PERMISSIONS.export) &&
    has(SURVEY_PERMISSIONS.exportPdf);

  const canExportSurveyExcel =
    access.surveyResults &&
    has(SURVEY_PERMISSIONS.export) &&
    has(SURVEY_PERMISSIONS.exportExcel);

  const canViewSurveyDetails =
    access.surveyResults && has(SURVEY_PERMISSIONS.resultsDetails);

  const canDownloadFiles = access.files && has(YOUTH_PERMISSIONS.downloadFiles);

  const canPreviewFiles = access.files && has(YOUTH_PERMISSIONS.previewFiles);

  const modules = useMemo<YouthModule[]>(() => {
    const result: YouthModule[] = [];

    if (access.calendar) {
      result.push({
        id: 'calendar',
        title: 'Kalendarz',
        description: 'Zbiórki, ćwiczenia i wydarzenia',
        path: `${YOUTH_BASE_PATH}/kalendarz`,
        management: false,
      });
    }

    if (access.announcements || access.surveys) {
      result.push({
        id: 'announcements',
        title:
          access.announcements && access.surveys
            ? 'Ogłoszenia i ankiety'
            : access.announcements
              ? 'Ogłoszenia'
              : 'Ankiety',
        description:
          access.announcements && access.surveys
            ? 'Informacje, zadania i formularze'
            : access.announcements
              ? 'Wiadomości dla drużyny'
              : 'Ankiety i formularze drużyny',
        path: `${YOUTH_BASE_PATH}/ogloszenia`,
        management: false,
      });
    }

    if (access.forum) {
      result.push({
        id: 'forum',
        title: 'Forum',
        description: 'Rozmowy i dyskusje druhów',
        path: `${YOUTH_BASE_PATH}/forum`,
        management: false,
      });
    }

    if (access.files) {
      result.push({
        id: 'files',
        title: 'Pliki',
        description: 'Dokumenty i materiały szkoleniowe',
        path: `${YOUTH_BASE_PATH}/pliki`,
        management: false,
      });
    }

    if (access.surveyResults) {
      result.push({
        id: 'surveyResults',
        title: 'Wyniki ankiet',
        description: 'Statystyki i raporty',
        path: `${YOUTH_BASE_PATH}/wyniki-ankiet`,
        management: true,
      });
    }

    if (access.moderation) {
      result.push({
        id: 'moderation',
        title: 'Panel moderacyjny',
        description: 'Zgłoszenia treści i historia decyzji moderatorów',
        path: `${YOUTH_BASE_PATH}/forum?panel=moderacja`,
        management: true,
      });
    }

    return result;
  }, [
    access.calendar,
    access.announcements,
    access.surveys,
    access.forum,
    access.files,
    access.surveyResults,
    access.moderation,
  ]);

  const mainModules = useMemo(
    () => modules.filter((module) => !module.management),
    [modules],
  );

  const managementModules = useMemo(
    () => modules.filter((module) => module.management),
    [modules],
  );

  const displayName = user?.displayName?.trim() || '';
  const firstName = user?.firstName?.trim() || '';
  const lastName = user?.lastName?.trim() || '';

  const initials =
    (
      (Array.from(firstName)[0] ?? '') + (Array.from(lastName)[0] ?? '')
    ).toLocaleUpperCase('pl-PL') ||
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join('')
      .toLocaleUpperCase('pl-PL') ||
    '?';

  const roleLabel = isAdministrator
    ? 'Administrator'
    : isManagement
      ? 'OSP Zarządzający'
      : isMdp
        ? 'Druh MDP'
        : 'Użytkownik';

  const error = auth.error || permissions.error || null;

  return {
    ready,
    authenticated,
    canView,
    canManage,
    isAdministrator,
    isManagement,
    isMdp,
    user,
    userId,
    accountType,
    displayName,
    firstName,
    lastName,
    initials,
    roleLabel,
    access,
    management,
    modules,
    mainModules,
    managementModules,
    canRespondSurveys,
    canExportSurveyPdf,
    canExportSurveyExcel,
    canViewSurveyDetails,
    canDownloadFiles,
    canPreviewFiles,
    has,
    error,
  };
}

export type UseYouthReturn = ReturnType<typeof useYouth>;
export default useYouth;

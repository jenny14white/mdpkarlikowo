import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Folder,
  FolderOpen,
  Loader2,
  SearchX,
  ShieldAlert,
  Trash2,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  useFiles,
  type FilesPanelMode,
  type FilesMode,
} from '../../hooks/useFiles';
import FilesToolbar from './FilesToolbar';
import FilesBreadcrumbs from './FilesBreadcrumbs';
import FilesTable from './FilesTable';
import FilesFolderForm from './FilesFolderForm';
import FilesUpload from './FilesUpload';
import FilesDetails from './FilesDetails';
import FilesPreview from './FilesPreview';
import FilesAccess from './FilesAccess';
import FilesStorage from './FilesStorage';
import './Files.css';

function elementLabel(count: number) {
  const last = count % 10;
  const lastTwo = count % 100;
  if (count === 1) return 'element';
  return last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)
    ? 'elementy'
    : 'elementów';
}

const PANEL_TITLES: Record<Exclude<FilesPanelMode, 'none'>, string> = {
  createFolder: 'Nowy folder',
  upload: 'Prześlij pliki',
  details: 'Szczegóły',
  rename: 'Zmień nazwę',
  edit: 'Edytuj opis',
  share: 'Zarządzaj dostępem',
  move: 'Przenieś do folderu',
  trash: 'Przenieś do kosza',
  restore: 'Przywróć element',
  preview: 'Podgląd pliku',
  deletePermanent: 'Usuń trwale',
  emptyTrash: 'Opróżnij kosz',
};

function FilesDialog({
  title,
  busy,
  wide,
  error,
  onClose,
  children,
}: {
  title: string;
  busy: boolean;
  wide?: boolean;
  error?: string | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const previouslyFocused = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      if (
        previouslyFocused instanceof HTMLElement &&
        previouslyFocused.isConnected &&
        !document.querySelector('.files-dialog[open]')
      ) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    titleRef.current?.focus();
  }, [title]);

  return (
    <dialog
      ref={ref}
      className={wide ? 'files-dialog files-dialog-wide' : 'files-dialog'}
      aria-labelledby={titleId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="files-dialog-inner">
        <header className="files-dialog-header">
          <h2 id={titleId} ref={titleRef} tabIndex={-1}>
            {title}
          </h2>
          <button
            type="button"
            className="files-icon-button"
            aria-label="Zamknij okno"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <div className="files-dialog-content">
          {error && (
            <div className="files-message files-message-error" role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}
          {children}
        </div>
      </div>
    </dialog>
  );
}

function FilesState({
  icon: Icon,
  title,
  description,
  action,
  loading,
}: {
  icon: typeof Folder;
  title: string;
  description?: string;
  action?: ReactNode;
  loading?: boolean;
}) {
  return (
    <div
      className="files-state"
      role={loading ? 'status' : undefined}
      aria-live={loading ? 'polite' : undefined}
    >
      <span className="files-state-icon">
        <Icon size={28} className={loading ? 'files-spin' : undefined} />
      </span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action && <div className="files-state-actions">{action}</div>}
    </div>
  );
}

export function Files({ mode = 'system' }: { mode?: FilesMode } = {}) {
  const h = useFiles(mode);
  const filtered = Boolean(h.search.trim() || h.filter !== 'all');
  const currentTitle = h.trash ? 'Kosz' : h.folder?.name ?? 'Wszystkie pliki';

  if (!h.ready) {
    return (
      <div className="files-page">
        <header className="files-heading">
          <h1>Pliki</h1>
        </header>
        <section className="panel files-workspace">
          <FilesState icon={Loader2} title="Sprawdzanie dostępu" loading />
        </section>
      </div>
    );
  }

  if (!h.canView) {
    return (
      <div className="files-page">
        <header className="files-heading">
          <h1>Pliki</h1>
        </header>
        <section className="panel files-workspace">
          <FilesState
            icon={ShieldAlert}
            title="Brak dostępu do plików"
            description="Nie masz uprawnień do przeglądania tego modułu."
          />
        </section>
      </div>
    );
  }

  const panelTitle = h.panelMode === 'none' ? '' : PANEL_TITLES[h.panelMode];

  return (
    <div className="files-page">
      <header className="files-heading">
        <div>
          <h1>Pliki</h1>
          <p>Dokumenty i foldery jednostki</p>
        </div>
      </header>

      {h.canViewStorage && <FilesStorage h={h} />}

      {h.notice && (
        <div className="files-message files-message-success" role="status">
          <CheckCircle2 size={18} />
          <span>{h.notice}</span>
          <button
            type="button"
            className="files-icon-button"
            onClick={h.clearNotice}
            aria-label="Zamknij komunikat"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {h.panelMode === 'none' && h.formError && (
        <div className="files-message files-message-error" role="alert">
          <AlertCircle size={18} />
          <span>{h.formError}</span>
          <button
            type="button"
            className="files-icon-button"
            onClick={h.clearFormError}
            aria-label="Zamknij komunikat"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section
        className="panel files-workspace"
        aria-label="Magazyn plików"
        aria-busy={h.loading}
      >
        <FilesToolbar h={h} />
        <FilesBreadcrumbs h={h} />

        <div className="files-list-heading">
          <div className="files-list-title">
            {h.trash ? <Trash2 size={19} /> : <FolderOpen size={19} />}
            <h2>{currentTitle}</h2>
          </div>
          {h.trash && h.canEmptyTrash && !h.loading && !h.error && (
            <button
              type="button"
              className="btn btn-secondary files-permanent-button"
              disabled={h.busy}
              onClick={h.openEmptyTrashConfirm}
            >
              <Trash2 size={16} /> Opróżnij kosz
            </button>
          )}
          {!h.loading && !h.error && (
            <span className="files-list-count">
              {filtered ? h.visibleEntries.length + ' z ' : ''}
              {h.totalLoaded} {elementLabel(h.totalLoaded)}
              {h.hasMore ? '+' : ''}
            </span>
          )}
        </div>

        {h.loading ? (
          <FilesState icon={Loader2} title="Wczytywanie plików" loading />
        ) : h.error && h.entries.length === 0 ? (
          <FilesState
            icon={AlertCircle}
            title="Nie udało się wczytać plików"
            description={h.error}
            action={
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={h.refresh}
                >
                  <RefreshCw size={17} /> Spróbuj ponownie
                </button>
                {(h.parentId || h.trash) && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={h.goRoot}
                  >
                    <Folder size={17} /> Wróć do plików
                  </button>
                )}
              </>
            }
          />
        ) : h.visibleEntries.length ? (
          <FilesTable h={h} />
        ) : (
          <FilesState
            icon={filtered ? SearchX : h.trash ? Trash2 : FolderOpen}
            title={
              filtered
                ? 'Brak pasujących elementów'
                : h.hasMore
                ? 'Brak elementów na tej stronie'
                : h.trash
                ? 'Kosz jest pusty'
                : 'Folder jest pusty'
            }
            description={
              filtered && h.hasMore
                ? 'Możesz wczytać kolejne elementy.'
                : undefined
            }
            action={
              filtered ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    h.setSearch('');
                    h.setFilter('all');
                  }}
                >
                  Wyczyść filtry
                </button>
              ) : undefined
            }
          />
        )}

        {!h.loading && h.error && h.entries.length > 0 && (
          <div
            className="files-message files-message-error files-list-message"
            role="alert"
          >
            <AlertCircle size={17} />
            <span>{h.error}</span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={h.refresh}
            >
              Odśwież
            </button>
          </div>
        )}

        {h.hasMore && !h.loading && (
          <footer className="files-list-footer">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.loadingMore || h.busy}
              onClick={() => void h.loadMore()}
            >
              {h.loadingMore ? (
                <Loader2 className="files-spin" size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
              {h.loadingMore ? 'Wczytywanie...' : 'Wczytaj więcej'}
            </button>
          </footer>
        )}
      </section>

      {h.panelMode !== 'none' && (
        <FilesDialog
          title={panelTitle}
          busy={h.busy}
          wide={
            h.panelMode === 'preview' ||
            h.panelMode === 'share' ||
            h.panelMode === 'upload'
          }
          error={h.formError}
          onClose={h.closePanel}
        >
          {h.panelMode === 'deletePermanent' || h.panelMode === 'emptyTrash' ? (
            <>
              <div className="files-message files-message-warning" role="alert">
                <AlertCircle size={18} />
                <span>
                  {h.panelMode === 'emptyTrash'
                    ? 'Wszystkie elementy kosza, które masz prawo trwale usunąć, zostaną usunięte.'
                    : `Element „${
                        h.selectedEntry?.name ?? ''
                      }” zostanie trwale usunięty wraz z ewentualną zawartością.`}{' '}
                  Tej operacji nie można cofnąć.
                </span>
              </div>
              <div className="files-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={h.busy}
                  onClick={h.closePanel}
                >
                  Anuluj
                </button>
                <button
                  type="button"
                  className="btn btn-secondary files-permanent-button"
                  disabled={h.busy}
                  onClick={() =>
                    void (h.panelMode === 'emptyTrash'
                      ? h.confirmEmptyTrash()
                      : h.confirmDeletePermanent())
                  }
                >
                  {h.busy ? (
                    <Loader2 size={16} className="files-spin" />
                  ) : (
                    <Trash2 size={16} />
                  )}
                  {h.busy
                    ? 'Usuwanie…'
                    : h.panelMode === 'emptyTrash'
                    ? 'Opróżnij kosz'
                    : 'Usuń trwale'}
                </button>
              </div>
            </>
          ) : h.panelMode === 'createFolder' ? (
            <FilesFolderForm h={h} />
          ) : h.panelMode === 'upload' ? (
            <FilesUpload h={h} />
          ) : h.panelMode === 'share' ? (
            <FilesAccess h={h} />
          ) : h.panelMode === 'preview' ? (
            <FilesPreview h={h} />
          ) : (
            <FilesDetails h={h} />
          )}
        </FilesDialog>
      )}
    </div>
  );
}

export default Files;

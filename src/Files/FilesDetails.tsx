import {
  ArrowLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  Folder,
  FolderInput,
  FolderOpen,
  Loader2,
  LockKeyhole,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { FormEvent } from 'react';
import type { UseFilesReturn } from '../../hooks/useFiles';
import {
  FILE_GROUP_LABELS,
  FILE_LIMITS,
  formatFileDate,
  formatFileSize,
  type FileAccess,
  type FileEntry,
} from '../../types/file';
import { FileEntryIcon } from './FilesTable';

function accessSummary(access: FileAccess | null): string {
  if (!access) return 'Brak dostępu do ustawień';
  if (access.mode === 'inherit') return 'Dziedziczony';
  if (access.wholeUnit) return 'Cała jednostka';
  const labels = [
    ...access.accountTypes.map((group) => FILE_GROUP_LABELS[group]),
    ...(access.userIds.length ? ['Użytkownicy: ' + access.userIds.length] : []),
    ...(access.roleIds.length ? ['Role: ' + access.roleIds.length] : []),
  ];
  return labels.join(' · ') || 'Prywatny';
}

function Intro({ entry }: { entry: FileEntry }) {
  return (
    <div className="files-detail-intro">
      <FileEntryIcon entry={entry} />
      <div>
        <strong>{entry.name}</strong>
        <small className="files-muted">
          {entry.kind === 'folder'
            ? 'Folder'
            : entry.extension.toUpperCase() +
              ' · ' +
              formatFileSize(entry.size)}
        </small>
      </div>
    </div>
  );
}

function Actions({
  h,
  label,
  icon: Icon,
  disabled,
}: {
  h: UseFilesReturn;
  label: string;
  icon: typeof Save;
  disabled?: boolean;
}) {
  return (
    <div className="files-dialog-actions">
      <button
        type="button"
        className="btn btn-secondary"
        disabled={h.busy}
        onClick={h.closePanel}
      >
        <X size={16} /> Anuluj
      </button>
      <button
        type="submit"
        className="btn btn-primary"
        disabled={h.busy || disabled}
      >
        {h.busy ? (
          <Loader2 size={17} className="files-spin" />
        ) : (
          <Icon size={17} />
        )}
        {label}
      </button>
    </div>
  );
}

export default function FilesDetails({ h }: { h: UseFilesReturn }) {
  const entry = h.selectedEntry;
  if (!entry) return <p className="files-muted">Nie wybrano elementu.</p>;
  const cap = entry.capabilities;

  if (h.panelMode === 'rename' || h.panelMode === 'edit') {
    const rename = h.panelMode === 'rename';
    async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (!h.busy) await h.saveEdit();
    }
    return (
      <form className="files-form" onSubmit={submit}>
        <Intro entry={entry} />
        {rename ? (
          <label className="files-field">
            <span>
              Nowa nazwa <span className="files-required">*</span>
            </span>
            <input
              className="files-input"
              value={h.editForm.name}
              maxLength={FILE_LIMITS.name}
              required
              disabled={h.busy}
              onChange={(event) =>
                h.updateEditForm({ name: event.target.value })
              }
            />
            {entry.kind === 'file' && (
              <small className="files-help">
                Zachowaj rozszerzenie .{entry.extension}.
              </small>
            )}
          </label>
        ) : (
          <label className="files-field">
            <span>Opis</span>
            <textarea
              className="files-textarea"
              value={h.editForm.description}
              maxLength={FILE_LIMITS.description}
              disabled={h.busy}
              onChange={(event) =>
                h.updateEditForm({ description: event.target.value })
              }
            />
          </label>
        )}
        <Actions
          h={h}
          icon={Save}
          label="Zapisz zmiany"
          disabled={rename && !h.editForm.name.trim()}
        />
      </form>
    );
  }

  if (h.panelMode === 'move') {
    const destination = h.moveFolder?.name ?? 'Pliki';
    const inheritedAtRoot =
      h.moveParentId === null && entry.access?.mode === 'inherit';
    async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (!h.busy) await h.saveMove();
    }
    return (
      <form className="files-form" onSubmit={submit}>
        <Intro entry={entry} />
        <div className="files-section-title">
          <strong>Folder docelowy</strong>
        </div>
        <nav className="files-breadcrumbs" aria-label="Ścieżka docelowa">
          {h.moveParentId !== null && (
            <button
              type="button"
              disabled={h.busy || h.moveLoading}
              onClick={() =>
                h.openMoveFolder(
                  h.moveBreadcrumbs.length > 1
                    ? h.moveBreadcrumbs[h.moveBreadcrumbs.length - 2].id
                    : null
                )
              }
              aria-label="Folder nadrzędny"
            >
              <ArrowLeft size={17} />
            </button>
          )}
          <button
            type="button"
            disabled={h.busy || h.moveLoading || h.moveParentId === null}
            onClick={() => h.openMoveFolder(null)}
          >
            <Folder size={16} /> Pliki
          </button>
          {h.moveBreadcrumbs.map((crumb) => (
            <button
              type="button"
              key={crumb.id}
              disabled={h.busy || h.moveLoading}
              onClick={() => h.openMoveFolder(crumb.id)}
            >
              <ChevronRight size={14} /> {crumb.name}
            </button>
          ))}
        </nav>

        {h.moveLoading ? (
          <div className="files-message" role="status">
            <Loader2 size={17} className="files-spin" />
            <span>Wczytywanie folderów...</span>
          </div>
        ) : h.moveError ? (
          <div className="files-message files-message-error" role="alert">
            <span>{h.moveError}</span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={h.refreshMoveFolders}
            >
              Ponów
            </button>
          </div>
        ) : (
          <div className="files-move-folders">
            {h.moveFolders.length ? (
              h.moveFolders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  disabled={h.busy}
                  onClick={() => h.openMoveFolder(folder.id)}
                >
                  <FolderOpen size={19} />
                  <span>{folder.name}</span>
                  <ChevronRight size={16} />
                </button>
              ))
            ) : (
              <p className="files-muted">Brak podfolderów.</p>
            )}
          </div>
        )}
        {h.moveHasMore && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.moveLoadingMore || h.busy}
            onClick={() => void h.loadMoreMoveFolders()}
          >
            {h.moveLoadingMore ? 'Wczytywanie...' : 'Wczytaj więcej'}
          </button>
        )}
        <p className="files-help">Wybrana lokalizacja: {destination}</p>
        {inheritedAtRoot && (
          <p className="files-message files-message-warning">
            Przed przeniesieniem do katalogu głównego ustaw własny dostęp.
          </p>
        )}
        <Actions
          h={h}
          label="Przenieś tutaj"
          icon={FolderInput}
          disabled={
            h.moveLoading ||
            Boolean(h.moveError) ||
            h.moveParentId === entry.parentId ||
            inheritedAtRoot
          }
        />
      </form>
    );
  }

  if (h.panelMode === 'trash' || h.panelMode === 'restore') {
    const restore = h.panelMode === 'restore';
    async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (h.busy) return;
      if (restore) await h.confirmRestore();
      else await h.confirmTrash();
    }
    return (
      <form className="files-form" onSubmit={submit}>
        <Intro entry={entry} />
        <div className="files-message files-message-warning">
          {restore ? <RotateCcw size={19} /> : <Trash2 size={19} />}
          <span>
            {restore
              ? 'Element zostanie przywrócony do poprzedniego folderu.'
              : entry.kind === 'folder'
              ? 'Folder i jego zawartość zostaną ukryte do czasu przywrócenia.'
              : 'Plik zostanie przeniesiony do kosza. Będzie można go przywrócić.'}
          </span>
        </div>
        <Actions
          h={h}
          label={restore ? 'Przywróć' : 'Przenieś do kosza'}
          icon={restore ? RotateCcw : Trash2}
        />
      </form>
    );
  }

  return (
    <div className="files-form">
      <Intro entry={entry} />
      <dl className="files-detail-grid">
        <div>
          <dt>Utworzył</dt>
          <dd>{entry.createdByName || '—'}</dd>
        </div>
        <div>
          <dt>Utworzono</dt>
          <dd>{formatFileDate(entry.createdAt)}</dd>
        </div>
        <div>
          <dt>Ostatnia zmiana</dt>
          <dd>{formatFileDate(entry.updatedAt)}</dd>
        </div>
        <div>
          <dt>Zmodyfikował</dt>
          <dd>{entry.updatedByName || '—'}</dd>
        </div>
        <div>
          <dt>Dostęp</dt>
          <dd>{accessSummary(entry.access)}</dd>
        </div>
        <div>
          <dt>Rozmiar</dt>
          <dd>{entry.kind === 'file' ? formatFileSize(entry.size) : '—'}</dd>
        </div>
        {entry.status === 'trashed' && (
          <div>
            <dt>Przeniesiono do kosza</dt>
            <dd>{formatFileDate(entry.trashedAt)}</dd>
          </div>
        )}
      </dl>
      {entry.description && (
        <section className="files-section">
          <div className="files-section-title">
            <h3>Opis</h3>
          </div>
          <p className="files-detail-description">{entry.description}</p>
        </section>
      )}
      <section className="files-section">
        <div className="files-detail-actions">
          {entry.kind === 'folder' && entry.status === 'active' && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openFolder(entry)}
            >
              <FolderOpen size={16} /> Otwórz folder
            </button>
          )}
          {cap.canPreview && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openPreview(entry)}
            >
              <Eye size={16} /> Podgląd
            </button>
          )}
          {cap.canDownload && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={h.busy}
              onClick={() => void h.download(entry)}
            >
              <Download size={16} /> Pobierz
            </button>
          )}
          {cap.canRename && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openRename(entry)}
            >
              <Edit3 size={16} /> Zmień nazwę
            </button>
          )}
          {cap.canEdit && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openEdit(entry)}
            >
              <Edit3 size={16} /> Edytuj opis
            </button>
          )}
          {cap.canMove && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openMove(entry)}
            >
              <FolderInput size={16} /> Przenieś
            </button>
          )}
          {cap.canShare && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openShare(entry)}
            >
              <LockKeyhole size={16} /> Dostęp
            </button>
          )}
          {cap.canTrash && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openTrashConfirm(entry)}
            >
              <Trash2 size={16} /> Do kosza
            </button>
          )}
          {cap.canRestore && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={h.busy}
              onClick={() => h.openRestoreConfirm(entry)}
            >
              <RotateCcw size={16} /> Przywróć
            </button>
          )}
        </div>
      </section>
      <div className="files-dialog-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={h.busy}
          onClick={h.closePanel}
        >
          <X size={16} /> Zamknij
        </button>
      </div>
    </div>
  );
}

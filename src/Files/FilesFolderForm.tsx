import { FolderPlus, Loader2, LockKeyhole, Save, X } from 'lucide-react';
import type { FormEvent } from 'react';
import type { UseFilesReturn } from '../../hooks/useFiles';
import { FILE_LIMITS } from '../../types/file';
import { FileAccessFields } from './FilesAccess';

export default function FilesFolderForm({ h }: { h: UseFilesReturn }) {
  const values = h.folderForm;
  const disabled = h.busy || !h.canCreateFolder || !h.dataReady;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disabled) await h.saveFolder();
  }

  return (
    <form className="files-form" onSubmit={submit}>
      <div className="files-detail-intro">
        <span className="files-entry-icon is-folder">
          <FolderPlus size={22} />
        </span>
        <div>
          <strong>{h.folder?.name ?? 'Pliki'}</strong>
          <small className="files-muted">Lokalizacja nowego folderu</small>
        </div>
      </div>
      <label className="files-field">
        <span>
          Nazwa folderu <span className="files-required">*</span>
        </span>
        <input
          className="files-input"
          value={values.name}
          required
          maxLength={FILE_LIMITS.name}
          placeholder="Np. Dokumenty MDP"
          disabled={disabled}
          onChange={(event) => h.updateFolderForm({ name: event.target.value })}
        />
      </label>
      <label className="files-field">
        <span>Opis</span>
        <textarea
          className="files-textarea"
          value={values.description}
          maxLength={FILE_LIMITS.description}
          placeholder="Opcjonalny opis folderu"
          disabled={disabled}
          onChange={(event) =>
            h.updateFolderForm({ description: event.target.value })
          }
        />
      </label>

      {h.canShareFolder ? (
        <FileAccessFields
          value={values.access}
          parentId={values.parentId}
          options={h.accessOptions}
          loading={h.accessOptionsLoading}
          error={h.accessOptionsError}
          disabled={disabled}
          onChange={(access) => h.updateFolderForm({ access })}
          onRetry={h.refreshAccessOptions}
        />
      ) : (
        <div className="files-message">
          <LockKeyhole size={17} />
          <span>
            {values.parentId
              ? 'Folder odziedziczy dostęp z folderu nadrzędnego.'
              : 'Folder będzie prywatny.'}
          </span>
        </div>
      )}

      <div className="files-dialog-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={h.busy}
          onClick={h.closePanel}
        >
          <X size={17} /> Anuluj
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={disabled || !values.name.trim()}
        >
          {h.busy ? (
            <Loader2 className="files-spin" size={17} />
          ) : (
            <Save size={17} />
          )}
          Utwórz folder
        </button>
      </div>
    </form>
  );
}

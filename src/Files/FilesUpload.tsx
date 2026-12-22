import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  File,
  Loader2,
  LockKeyhole,
  Upload,
  X,
} from 'lucide-react';
import {
  FILE_BATCH_LIMIT,
  type FilesUploadStatus,
  type UseFilesReturn,
} from '../../hooks/useFiles';
import { FILE_ACCEPT, FILE_LIMITS, formatFileSize } from '../../types/file';
import { FileAccessFields } from './FilesAccess';

const STATUS_LABELS: Record<FilesUploadStatus, string> = {
  pending: 'Gotowy',
  uploading: 'Przesyłanie',
  done: 'Przesłano',
  failed: 'Błąd',
  cancelled: 'Anulowano',
};

export default function FilesUpload({ h }: { h: UseFilesReturn }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const values = h.uploadForm;
  const disabled = h.busy || !h.canUpload || !h.dataReady;
  const full = h.uploadItems.length >= FILE_BATCH_LIMIT;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disabled && h.pendingUploads) await h.saveUpload();
  }

  return (
    <form className="files-form" onSubmit={submit}>
      <input
        ref={inputRef}
        type="file"
        className="files-hidden-input"
        accept={FILE_ACCEPT}
        multiple
        tabIndex={-1}
        disabled={disabled || full}
        onChange={(event) => {
          if (event.target.files) h.addUploadFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        className={'files-dropzone' + (dragging ? ' is-dragging' : '')}
        disabled={disabled || full}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !full) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled && !full) h.addUploadFiles(event.dataTransfer.files);
        }}
      >
        <Upload size={27} />
        <strong>Wybierz lub przeciągnij pliki</strong>
        <small>
          Maksymalnie {FILE_BATCH_LIMIT} plików ·{' '}
          {formatFileSize(FILE_LIMITS.fileBytes)} na plik
        </small>
      </button>

      {!!h.uploadItems.length && (
        <div className="files-upload-list">
          {h.uploadItems.map((item) => (
            <div
              key={item.id}
              className={'files-upload-item is-' + item.status}
            >
              <span className="files-entry-icon">
                <File size={20} />
              </span>
              <div className="files-upload-item-content">
                <strong>{item.file.name}</strong>
                <small>
                  {formatFileSize(item.file.size)} ·{' '}
                  {STATUS_LABELS[item.status]}
                  {item.status === 'uploading' ? ' ' + item.progress + '%' : ''}
                </small>
                {item.status === 'uploading' && (
                  <progress
                    className="files-progress"
                    value={item.progress}
                    max={100}
                  />
                )}
                {item.error && (
                  <small className="files-message-error">{item.error}</small>
                )}
              </div>
              {item.status === 'done' ? (
                <CheckCircle2 size={18} color="#75c399" />
              ) : item.status === 'failed' ? (
                <AlertCircle size={18} color="#ff7770" />
              ) : null}
              {!h.busy && (
                <button
                  type="button"
                  className="files-icon-button"
                  onClick={() => h.removeUploadFile(item.id)}
                  aria-label={'Usuń z kolejki: ' + item.file.name}
                >
                  <X size={17} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {h.uploading && (
        <progress
          className="files-progress"
          value={h.uploadProgress}
          max={100}
          aria-label="Łączny postęp przesyłania"
        />
      )}

      <label className="files-field">
        <span>Opis</span>
        <textarea
          className="files-textarea"
          value={values.description}
          maxLength={FILE_LIMITS.description}
          placeholder="Opcjonalny opis dodawanych plików"
          disabled={disabled}
          onChange={(event) =>
            h.updateUploadForm({ description: event.target.value })
          }
        />
      </label>
      {h.canShareFile ? (
        <FileAccessFields
          value={values.access}
          parentId={values.parentId}
          options={h.accessOptions}
          loading={h.accessOptionsLoading}
          error={h.accessOptionsError}
          disabled={disabled}
          onChange={(access) => h.updateUploadForm({ access })}
          onRetry={h.refreshAccessOptions}
        />
      ) : (
        <div className="files-message">
          <LockKeyhole size={17} />
          <span>
            {values.parentId
              ? 'Pliki odziedziczą dostęp do folderu.'
              : 'Pliki będą prywatne.'}
          </span>
        </div>
      )}
      <div className="files-dialog-actions">
        {h.uploading ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.cancelUpload}
          >
            <X size={17} /> Przerwij przesyłanie
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={h.busy}
            onClick={h.closePanel}
          >
            <X size={17} /> Anuluj
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={disabled || !h.pendingUploads}
        >
          {h.uploading ? (
            <Loader2 size={17} className="files-spin" />
          ) : (
            <Upload size={17} />
          )}
          {h.uploading
            ? 'Przesyłanie...'
            : 'Prześlij pliki' +
              (h.pendingUploads ? ' (' + h.pendingUploads + ')' : '')}
        </button>
      </div>
    </form>
  );
}

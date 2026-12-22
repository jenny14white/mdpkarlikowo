import { Download, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import type { UseFilesReturn } from '../../hooks/useFiles';
import { formatFileSize, isPreviewableFile } from '../../types/file';
import { FileEntryIcon } from './FilesTable';

export default function FilesPreview({ h }: { h: UseFilesReturn }) {
  const entry = h.selectedEntry;
  if (!entry || !entry.capabilities.canPreview || !isPreviewableFile(entry)) {
    return <p className="files-muted">Podgląd tego pliku jest niedostępny.</p>;
  }
  const link = h.previewLink;
  const valid = link && link.expiresAt > Date.now();

  return (
    <div className="files-preview">
      <div className="files-detail-intro">
        <FileEntryIcon entry={entry} />
        <div>
          <strong>{entry.name}</strong>
          <small className="files-muted">
            {entry.extension.toUpperCase()} · {formatFileSize(entry.size)}
          </small>
        </div>
      </div>
      {h.previewLoading ? (
        <div className="files-state" role="status">
          <Loader2 size={28} className="files-spin" />
          <strong>Wczytywanie podglądu...</strong>
        </div>
      ) : valid ? (
        entry.extension === 'pdf' ? (
          <iframe
            className="files-preview-frame"
            src={link.url}
            title={'Podgląd: ' + entry.name}
            referrerPolicy="no-referrer"
          />
        ) : (
          <img
            className="files-preview-image"
            src={link.url}
            alt={'Podgląd: ' + entry.name}
            referrerPolicy="no-referrer"
          />
        )
      ) : (
        <div className="files-state">
          <strong>Podgląd wygasł lub jest niedostępny.</strong>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={h.refreshPreview}
          >
            <RefreshCw size={17} /> Wczytaj ponownie
          </button>
        </div>
      )}

      <div className="files-dialog-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={h.busy}
          onClick={h.closePanel}
        >
          <X size={17} /> Zamknij
        </button>
        {valid && (
          <a
            className="btn btn-secondary"
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} /> Otwórz w nowej karcie
          </a>
        )}
        {entry.capabilities.canDownload && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={h.busy}
            onClick={() => void h.download(entry)}
          >
            <Download size={17} /> Pobierz
          </button>
        )}
      </div>
    </div>
  );
}

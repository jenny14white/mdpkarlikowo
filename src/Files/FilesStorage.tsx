import {
  AlertCircle,
  FileText,
  Folder,
  HardDrive,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { UseFilesReturn } from '../../hooks/useFiles';
import { formatStorageBytes, formatFileDate } from '../../types/file';

interface Props {
  h: UseFilesReturn;
}

const formatNumber = new Intl.NumberFormat('pl-PL', {
  maximumFractionDigits: 1,
});

export default function FilesStorage({ h }: Props) {
  if (!h.canViewStorage) return null;

  const usage = h.storageUsage;
  const percent = usage ? Math.max(0, usage.percent) : 0;
  const severity =
    percent >= 100 ? 'danger' : percent >= 80 ? 'warning' : 'normal';

  return (
    <section
      className="files-storage"
      aria-label="Przestrzeń magazynu plików"
      aria-busy={h.storageLoading}
    >
      <div className="files-storage-header">
        <div className="files-storage-heading">
          <span className="files-storage-icon">
            <HardDrive size={22} />
          </span>
          <div>
            <h2>Przestrzeń magazynu</h2>
            <p>Wykorzystanie miejsca na pliki</p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary files-storage-refresh"
          aria-label="Odśwież zużycie magazynu"
          title="Odśwież zużycie magazynu"
          disabled={h.storageLoading || h.busy}
          onClick={h.refreshStorage}
        >
          <RefreshCw
            size={16}
            className={h.storageLoading ? 'files-spin' : undefined}
          />
        </button>
      </div>

      {h.storageLoading ? (
        <div className="files-storage-state" role="status">
          <Loader2 size={18} className="files-spin" />
          Wczytywanie zużycia…
        </div>
      ) : h.storageError ? (
        <div className="files-storage-error" role="alert">
          <AlertCircle size={18} />
          <span>{h.storageError}</span>
        </div>
      ) : usage ? (
        <>
          <div className="files-storage-body">
            <div className="files-storage-capacity">
              <div className="files-storage-capacity-header">
                <div>
                  <strong>{formatStorageBytes(usage.usedBytes)}</strong>
                  <span> / {formatStorageBytes(usage.limitBytes)}</span>
                </div>
                <span className={`files-storage-percent is-${severity}`}>
                  {formatNumber.format(percent)}%
                </span>
              </div>

              <progress
                className={`files-storage-progress is-${severity}`}
                max={usage.limitBytes}
                value={Math.min(usage.usedBytes, usage.limitBytes)}
                aria-label="Wykorzystana przestrzeń magazynu"
              />

              <div className="files-storage-capacity-footer">
                <span>Wolne: {formatStorageBytes(usage.freeBytes)}</span>
                <span title="Data ostatniego odczytu">
                  {formatFileDate(usage.updatedAt)}
                </span>
              </div>
            </div>

            <div className="files-storage-stats">
              <div>
                <FileText size={17} />
                <span>Pliki</span>
                <strong>{formatNumber.format(usage.fileCount)}</strong>
              </div>
              <div>
                <Folder size={17} />
                <span>Foldery</span>
                <strong>{formatNumber.format(usage.folderCount)}</strong>
              </div>
              <div>
                <Trash2 size={17} />
                <span>W koszu</span>
                <strong>{formatStorageBytes(usage.trashBytes)}</strong>
              </div>
            </div>
          </div>

          {percent >= 80 && (
            <div
              className={`files-storage-warning is-${severity}`}
              role="status"
            >
              <AlertCircle size={17} />
              <span>
                {percent >= 100
                  ? 'Osiągnięto skonfigurowany limit magazynu.'
                  : 'Zbliżasz się do limitu magazynu.'}
              </span>
            </div>
          )}

          {usage.untrackedBytes > 0 && (
            <p className="files-storage-note">
              Poza ewidencją aplikacji:{' '}
              {formatStorageBytes(usage.untrackedBytes)}
            </p>
          )}
        </>
      ) : (
        <p className="files-storage-note">Brak danych o zużyciu przestrzeni.</p>
      )}
    </section>
  );
}

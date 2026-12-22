import {
  Download,
  Eye,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  Info,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { UseFilesReturn } from '../../hooks/useFiles';
import {
  formatFileDate,
  formatFileSize,
  type FileEntry,
} from '../../types/file';

export function FileEntryIcon({ entry }: { entry: FileEntry }) {
  const extension = entry.kind === 'file' ? entry.extension : '';
  const folder = entry.kind === 'folder';
  const image = ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension);
  const sheet = ['xls', 'xlsx', 'ods', 'csv'].includes(extension);
  const document = ['doc', 'docx', 'odt', 'txt'].includes(extension);
  const Icon = folder
    ? Folder
    : image
    ? FileImage
    : sheet
    ? FileSpreadsheet
    : extension === 'zip'
    ? FileArchive
    : document || extension === 'pdf'
    ? FileText
    : File;
  const tone = folder
    ? 'is-folder'
    : image
    ? 'is-image'
    : sheet
    ? 'is-sheet'
    : extension === 'pdf'
    ? 'is-pdf'
    : document
    ? 'is-doc'
    : '';
  return (
    <span className={'files-entry-icon ' + tone} aria-hidden="true">
      <Icon size={21} />
    </span>
  );
}

export default function FilesTable({ h }: { h: UseFilesReturn }) {
  function open(entry: FileEntry) {
    if (entry.status === 'trashed') h.openDetails(entry);
    else if (entry.kind === 'folder') h.openFolder(entry);
    else if (entry.capabilities.canPreview) h.openPreview(entry);
    else h.openDetails(entry);
  }
  return (
    <div className="files-table-wrap">
      <table className="files-table" aria-label="Lista plików i folderów">
        <thead>
          <tr>
            <th scope="col">Nazwa</th>
            <th scope="col" className="files-col-size">
              Rozmiar
            </th>
            <th scope="col" className="files-col-date">
              {h.trash ? 'Usunięto' : 'Ostatnia zmiana'}
            </th>
            <th scope="col">Akcje</th>
          </tr>
        </thead>
        <tbody>
          {h.visibleEntries.map((entry) => {
            const size =
              entry.kind === 'file' ? formatFileSize(entry.size) : '—';
            const date = formatFileDate(
              h.trash ? entry.trashedAt : entry.updatedAt ?? entry.createdAt
            );
            const disabled = h.busy || !h.dataReady;
            return (
              <tr key={entry.id}>
                <td>
                  <button
                    type="button"
                    className="files-entry-button"
                    onClick={() => open(entry)}
                    disabled={disabled}
                  >
                    <FileEntryIcon entry={entry} />
                    <span className="files-entry-text">
                      <strong className="files-entry-title">
                        {entry.name}
                      </strong>
                      <span className="files-entry-meta">
                        {entry.kind === 'folder'
                          ? 'Folder'
                          : entry.extension.toUpperCase()}
                      </span>
                      <span className="files-entry-mobile-meta">
                        {entry.kind === 'file' ? size + ' · ' : ''}
                        {date}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="files-col-size">{size}</td>
                <td className="files-col-date">{date}</td>
                <td>
                  <div className="files-entry-actions">
                    {!h.trash && entry.capabilities.canPreview && (
                      <button
                        type="button"
                        className="files-icon-button files-optional-action"
                        title="Podgląd"
                        aria-label={'Podgląd: ' + entry.name}
                        disabled={disabled}
                        onClick={() => h.openPreview(entry)}
                      >
                        <Eye size={17} />
                      </button>
                    )}
                    {!h.trash && entry.capabilities.canDownload && (
                      <button
                        type="button"
                        className="files-icon-button files-optional-action"
                        title="Pobierz"
                        aria-label={'Pobierz: ' + entry.name}
                        disabled={disabled}
                        onClick={() => void h.download(entry)}
                      >
                        <Download size={17} />
                      </button>
                    )}
                    {h.trash && entry.capabilities.canRestore && (
                      <button
                        type="button"
                        className="files-icon-button"
                        title="Przywróć"
                        aria-label={'Przywróć: ' + entry.name}
                        disabled={disabled}
                        onClick={() => h.openRestoreConfirm(entry)}
                      >
                        <RotateCcw size={17} />
                      </button>
                    )}
                    {h.trash && h.canDeletePermanent(entry) && (
                      <button
                        type="button"
                        className="files-icon-button is-danger"
                        title="Usuń trwale"
                        aria-label={'Usuń trwale: ' + entry.name}
                        disabled={disabled}
                        onClick={() => h.openDeletePermanentConfirm(entry)}
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="files-icon-button"
                      title="Szczegóły i akcje"
                      aria-label={'Szczegóły i akcje: ' + entry.name}
                      disabled={disabled}
                      onClick={() => h.openDetails(entry)}
                    >
                      <Info size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

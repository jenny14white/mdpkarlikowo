import { Dropdown } from '../../components/Dropdown';
import {
  FolderPlus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
  Folder,
} from 'lucide-react';
import type {
  FilesFilter,
  FilesSort,
  UseFilesReturn,
} from '../../hooks/useFiles';

export default function FilesToolbar({ h }: { h: UseFilesReturn }) {
  const disabled = h.busy || h.loading;

  return (
    <div className="files-toolbar">
      <div className="files-toolbar-filters">
        <div className="files-search">
          <Search size={16} />
          <input
            className="files-input"
            type="text"
            value={h.search}
            onChange={(event) => h.setSearch(event.target.value)}
            placeholder="Szukaj plików i folderów..."
            aria-label="Szukaj plików i folderów"
          />
          {h.search && (
            <button
              type="button"
              className="files-icon-button files-search-clear"
              onClick={() => h.setSearch('')}
              aria-label="Wyczyść wyszukiwanie"
            >
              <X size={15} />
            </button>
          )}
        </div>
        <div className="files-toolbar-dropdown">
          <Dropdown
            label="Typ elementu"
            value={h.filter}
            options={[
              { value: 'all', label: 'Wszystkie' },
              { value: 'folders', label: 'Foldery' },
              { value: 'files', label: 'Pliki' },
            ]}
            onChange={(value) => h.setFilter(value as FilesFilter)}
          />
        </div>
        <div className="files-toolbar-dropdown">
          <Dropdown
            label="Sortowanie"
            value={h.sort}
            options={[
              { value: 'nameAsc', label: 'Nazwa A–Z' },
              { value: 'nameDesc', label: 'Nazwa Z–A' },
              { value: 'newest', label: 'Najnowsze' },
              { value: 'oldest', label: 'Najstarsze' },
              { value: 'size', label: 'Rozmiar' },
            ]}
            onChange={(value) => h.setSort(value as FilesSort)}
          />
        </div>
      </div>
      <div className="files-toolbar-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled}
          onClick={h.refresh}
        >
          <RefreshCw
            size={16}
            className={h.loading ? 'files-spin' : undefined}
          />{' '}
          Odśwież
        </button>
        {(h.canViewTrash || h.trash) && (
          <button
            type="button"
            className={
              h.trash ? 'btn btn-secondary files-active' : 'btn btn-secondary'
            }
            disabled={disabled}
            onClick={h.trash ? h.goRoot : h.openTrash}
            aria-pressed={h.trash}
          >
            {h.trash ? <Folder size={16} /> : <Trash2 size={16} />}
            {h.trash ? 'Wróć do plików' : 'Kosz'}
          </button>
        )}
        {h.canCreateFolder && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={disabled || !h.dataReady}
            onClick={h.openCreateFolder}
          >
            <FolderPlus size={17} /> Nowy folder
          </button>
        )}
        {h.canUpload && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={disabled || !h.dataReady}
            onClick={h.openUpload}
          >
            <Upload size={17} /> Prześlij pliki
          </button>
        )}
      </div>
    </div>
  );
}

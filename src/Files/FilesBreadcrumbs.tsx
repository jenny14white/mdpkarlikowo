import { Fragment } from 'react';
import { ArrowLeft, ChevronRight, Folder, Trash2 } from 'lucide-react';
import type { UseFilesReturn } from '../../hooks/useFiles';

export default function FilesBreadcrumbs({ h }: { h: UseFilesReturn }) {
  const child = h.parentId !== null || h.trash;
  const disabled = h.busy || h.loading;

  return (
    <nav className="files-breadcrumbs" aria-label="Ścieżka folderu">
      {child && (
        <button
          type="button"
          onClick={h.goBack}
          disabled={disabled}
          aria-label="Wróć do poprzedniego folderu"
          title="Wróć"
        >
          <ArrowLeft size={17} />
        </button>
      )}
      {child ? (
        <button type="button" onClick={h.goRoot} disabled={disabled}>
          <Folder size={16} /> Pliki
        </button>
      ) : (
        <span aria-current="page">
          <Folder size={16} /> Pliki
        </span>
      )}
      {h.trash ? (
        <>
          <ChevronRight className="files-breadcrumb-separator" size={14} />
          <span aria-current="page">
            <Trash2 size={15} /> Kosz
          </span>
        </>
      ) : (
        h.breadcrumbs.map((crumb, index) => {
          const last = index === h.breadcrumbs.length - 1;
          return (
            <Fragment key={crumb.id}>
              <ChevronRight className="files-breadcrumb-separator" size={14} />
              {last ? (
                <span aria-current="page">{crumb.name}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => h.navigate(crumb.id)}
                  disabled={disabled}
                >
                  {crumb.name}
                </button>
              )}
            </Fragment>
          );
        })
      )}
    </nav>
  );
}

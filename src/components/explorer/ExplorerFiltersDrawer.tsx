import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { MimeFileCategory } from '../../utils/mimeCategory';
import type { BrowseMode } from '../folders/FolderTree';
import { BrowseModeTabs } from '../folders/BrowseModeTabs';

const MIME_OPTIONS: { value: MimeFileCategory; label: string }[] = [
  { value: 'all', label: 'Todos los tipos' },
  { value: 'documents', label: 'Documentos' },
  { value: 'images', label: 'Imágenes' },
  { value: 'videos', label: 'Videos' },
  { value: 'audio', label: 'Audio' },
  { value: 'other', label: 'Otros' },
];

export function countActiveExplorerFilters(
  mimeCategory: MimeFileCategory,
  browseMode: BrowseMode
): number {
  let n = 0;
  if (mimeCategory !== 'all') n += 1;
  if (browseMode === 'shared') n += 1;
  return n;
}

interface ExplorerFiltersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mimeCategoryFilter: MimeFileCategory;
  onMimeCategoryChange: (value: MimeFileCategory) => void;
  browseMode: BrowseMode;
  sharedRootId: string | null;
  onBrowseMine: () => void;
  onBrowseShared: (rootId: string, nombre: string) => void;
  refreshKey?: number;
}

export function ExplorerFiltersDrawer({
  isOpen,
  onClose,
  mimeCategoryFilter,
  onMimeCategoryChange,
  browseMode,
  sharedRootId,
  onBrowseMine,
  onBrowseShared,
  refreshKey = 0,
}: ExplorerFiltersDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const handleClear = () => {
    onMimeCategoryChange('all');
    onBrowseMine();
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="explorer-filters-root" role="presentation">
      <button
        type="button"
        className="explorer-filters-backdrop"
        aria-label="Cerrar filtros"
        onClick={onClose}
      />
      <aside
        className="explorer-filters-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="explorer-filters-title"
      >
        <header className="explorer-filters-header">
          <h2 id="explorer-filters-title" className="explorer-filters-title">
            Filtros
          </h2>
          <button type="button" className="explorer-filters-close-btn" onClick={onClose}>
            <span aria-hidden>×</span>
            <span>Cerrar Filtros</span>
          </button>
        </header>

        <div className="explorer-filters-body">
          <section className="explorer-filters-section">
            <label htmlFor="explorer-filter-mime-select" className="explorer-filters-label">
              Tipo de contenido
            </label>
            <select
              id="explorer-filter-mime-select"
              className="explorer-filters-select"
              value={mimeCategoryFilter}
              onChange={(e) => onMimeCategoryChange(e.target.value as MimeFileCategory)}
            >
              {MIME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <p className="explorer-filters-sublabel">Filtrar por tipo</p>
            <div className="explorer-filters-chip-grid" role="group" aria-label="Tipo de archivo">
              {MIME_OPTIONS.map((opt) => {
                const active = mimeCategoryFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    className={`explorer-filters-chip${active ? ' explorer-filters-chip--active' : ''}`}
                    onClick={() => onMimeCategoryChange(opt.value)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="explorer-filters-section">
            <BrowseModeTabs
              browseMode={browseMode}
              sharedRootId={sharedRootId}
              onBrowseMine={onBrowseMine}
              onBrowseShared={onBrowseShared}
              refreshKey={refreshKey}
              variant="drawer"
            />
          </section>

          <p className="explorer-filters-hint">
            Los filtros aplican a la lista de archivos de la carpeta actual. La búsqueda por nombre sigue en la barra
            superior.
          </p>
        </div>

        <footer className="explorer-filters-footer">
          <button type="button" className="explorer-filters-clear" onClick={handleClear}>
            LIMPIAR FILTROS
          </button>
        </footer>
      </aside>
    </div>,
    document.body
  );
}

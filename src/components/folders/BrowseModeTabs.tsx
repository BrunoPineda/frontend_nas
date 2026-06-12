import { useEffect, useState, useCallback } from 'react';
import { listSharedFolders, type FolderItem } from '../../services/api/folders.api';
import { sharedFoldersAsTabRoots, type BrowseMode } from './FolderTree';

interface BrowseModeTabsProps {
  browseMode: BrowseMode;
  sharedRootId: string | null;
  onBrowseMine: () => void;
  onBrowseShared: (rootId: string, nombre: string) => void;
  refreshKey?: number;
  /** Estilo del panel lateral de filtros. */
  variant?: 'default' | 'drawer';
}

/** Pestañas Mis archivos / carpetas compartidas (sin árbol lateral). */
export function BrowseModeTabs({
  browseMode,
  sharedRootId,
  onBrowseMine,
  onBrowseShared,
  refreshKey = 0,
  variant = 'default',
}: BrowseModeTabsProps) {
  const [sharedTabs, setSharedTabs] = useState<FolderItem[]>([]);

  const loadShared = useCallback(async () => {
    try {
      const sharedRes = await listSharedFolders();
      setSharedTabs(sharedFoldersAsTabRoots(sharedRes.data));
    } catch {
      setSharedTabs([]);
    }
  }, []);

  useEffect(() => {
    void loadShared();
  }, [loadShared, refreshKey]);

  if (variant === 'drawer') {
    return (
      <div className="flex flex-col gap-2">
        <p className="explorer-filters-label">Espacio de trabajo</p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onBrowseMine}
            className={`explorer-filters-space-btn${browseMode === 'mine' ? ' explorer-filters-space-btn--active' : ''}`}
          >
            Mis archivos
          </button>
          {sharedTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              title={tab.nombre}
              onClick={() => onBrowseShared(tab.id, tab.nombre)}
              className={`explorer-filters-space-btn truncate${
                browseMode === 'shared' && sharedRootId === tab.id
                  ? ' explorer-filters-space-btn--active'
                  : ''
              }`}
            >
              {tab.nombre}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-stormy-blue-grey">Espacio</p>
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onBrowseMine}
          className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
            browseMode === 'mine'
              ? 'bg-cj-red text-white'
              : 'bg-cj-pale/80 text-stormy-dark-blue hover:bg-cj-pale'
          }`}
        >
          Mis archivos
        </button>
        {sharedTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            title={tab.nombre}
            onClick={() => onBrowseShared(tab.id, tab.nombre)}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition-colors truncate ${
              browseMode === 'shared' && sharedRootId === tab.id
                ? 'bg-cj-red text-white'
                : 'bg-cj-pale/80 text-stormy-dark-blue hover:bg-cj-pale'
            }`}
          >
            {tab.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useState, useMemo, useCallback } from 'react';
import { listFolders, listSharedFolders, FolderItem } from '../../services/api/folders.api';

export type BrowseMode = 'mine' | 'shared';

/** Carpetas compartidas que son “raíz” de pestaña (ningún antecesor está también compartido conmigo). */
export function sharedFoldersAsTabRoots(folders: FolderItem[]): FolderItem[] {
  const ids = new Set(folders.map((f) => f.id));
  const byId = new Map(folders.map((f) => [f.id, f] as const));
  return folders.filter((f) => {
    let p = f.idPadre;
    while (p) {
      if (ids.has(p)) return false;
      p = byId.get(p)?.idPadre ?? null;
    }
    return true;
  });
}

interface FolderTreeProps {
  browseMode: BrowseMode;
  /** Carpeta raíz de la pestaña “compartida” activa */
  sharedRootId: string | null;
  currentFolderId: string | null;
  onBrowseMine: () => void;
  onBrowseShared: (rootId: string, nombre: string) => void;
  onFolderSelect: (folderId: string | null) => void;
  refreshKey?: number;
  /** Filtra árbol de carpetas por nombre (solo carpetas/asignaciones visibles al usuario actual). */
  folderNameSearch?: string;
  /**
   * Dentro de otra tarjeta (barra superior de filtros). Sin borde/card propio ni alturas de panel lateral grandes.
   */
  embedded?: boolean;
}

export const FolderTree = ({
  browseMode,
  sharedRootId,
  currentFolderId,
  onBrowseMine,
  onBrowseShared,
  onFolderSelect,
  refreshKey = 0,
  folderNameSearch = '',
  embedded = false,
}: FolderTreeProps) => {
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [sharedTabs, setSharedTabs] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchTree = useCallback(async () => {
    try {
      setLoadError(null);
      setLoading(true);
      const [treeRes, sharedRes] = await Promise.all([
        listFolders(undefined, true),
        listSharedFolders(),
      ]);
      setSharedTabs(sharedFoldersAsTabRoots(sharedRes.data));
      if (browseMode === 'mine') {
        setFolders(treeRes.data);
      } else if (sharedRootId) {
        const sub = await listFolders(undefined, true, sharedRootId);
        setFolders(sub.data);
      } else {
        setFolders([]);
      }
    } catch (err) {
      console.error('FolderTree load:', err);
      setLoadError(
        'No pudimos obtener las carpetas. Comprobá tu conexión o que la API (/api/folders) responda y vuelve a intentarlo.'
      );
      setFolders([]);
      setSharedTabs([]);
    } finally {
      setLoading(false);
    }
  }, [browseMode, sharedRootId]);

  useEffect(() => {
    fetchTree();
  }, [refreshKey, fetchTree]);

  const foldersToShow = useMemo(() => {
    const q = folderNameSearch.trim().toLowerCase();
    if (!q) return folders;
    const byId = new Map(folders.map((f) => [f.id, f] as const));
    const keep = new Set<string>();
    for (const f of folders) {
      if (f.nombre.toLowerCase().includes(q)) {
        keep.add(f.id);
        let p = f.idPadre;
        while (p) {
          keep.add(p);
          p = byId.get(p)?.idPadre ?? null;
        }
      }
    }
    return folders.filter((f) => keep.has(f.id));
  }, [folders, folderNameSearch]);

  const renderTree = (parentId: string | null = null, level: number = 0): JSX.Element[] => {
    const children = foldersToShow.filter((f) => f.idPadre === parentId);
    return children.map((folder) => (
      <div key={folder.id} style={{ marginLeft: `${level * 16}px` }}>
        <div
          onClick={() => onFolderSelect(folder.id)}
          className={`p-2.5 rounded-xl cursor-pointer mb-1.5 transition-all duration-200 flex items-center gap-2 ${
            currentFolderId === folder.id
              ? 'bg-cj-red text-white shadow-sm'
              : 'hover:bg-cj-pale text-stormy-dark-blue'
          }`}
        >
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
          <span className="font-medium truncate flex-1">{folder.nombre}</span>
          {folder.esCompartida && (
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342c-.400 0-.784-.156-1.068-.44l-2.176-2.176a1.512 1.512 0 010-2.136l2.176-2.176c.284-.284.668-.44 1.068-.44.4 0 .784.156 1.068.44l2.176 2.176a1.512 1.512 0 010 2.136l-2.176 2.176c-.284.284-.668.44-1.068.44zm0 0l3.658-3.658m0 0a1.512 1.512 0 010-2.136l2.176-2.176c.284-.284.668-.44 1.068-.44.4 0 .784.156 1.068.44l2.176 2.176a1.512 1.512 0 010 2.136l-2.176 2.176c-.284.284-.668.44-1.068.44-.4 0-.784-.156-1.068-.44l-2.176-2.176a1.512 1.512 0 010-2.136z" />
            </svg>
          )}
        </div>
        {renderTree(folder.id, level + 1)}
      </div>
    ));
  };

  const treeParentId = browseMode === 'shared' && sharedRootId ? sharedRootId : null;

  if (loading) {
    return <div className="text-stormy-blue-grey text-sm py-4">Cargando carpetas…</div>;
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-red-100 bg-red-50/70 px-3 py-3 text-sm text-red-950 space-y-2">
        <p className="font-medium">{loadError}</p>
        <button type="button" className="btn-secondary text-xs py-1.5 px-3" onClick={() => fetchTree()}>
          Reintentar
        </button>
      </div>
    );
  }

  const rootClassName = embedded ? 'min-w-0' : 'card';

  const treeScrollClass = embedded
    ? 'max-h-[min(38vh,20rem)] sm:max-h-[min(42vh,22rem)]'
    : 'max-h-[400px] sm:max-h-[600px]';

  return (
    <div className={rootClassName}>
      <div className={`flex items-center gap-2 ${embedded ? 'mb-2' : 'mb-3 sm:mb-4'}`}>
        <div className="w-7 h-7 sm:w-8 sm:h-8 bg-cj-red rounded-lg flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-stormy-blue-grey">Ubicación</p>
          <h3 className="font-bold text-stormy-dark-blue text-base sm:text-lg leading-tight">Carpetas</h3>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1 scrollbar-thin">
        <button
          type="button"
          onClick={onBrowseMine}
          className={`shrink-0 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
            browseMode === 'mine'
              ? 'bg-cj-red text-white shadow-sm'
              : 'bg-cj-pale/90 text-stormy-dark-blue hover:shadow-md'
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
            className={`shrink-0 max-w-[160px] truncate px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
              browseMode === 'shared' && sharedRootId === tab.id
              ? 'bg-cj-red text-white shadow-sm'
              : 'bg-cj-pale/90 text-stormy-dark-blue hover:shadow-md'
            }`}
          >
            {tab.nombre}
          </button>
        ))}
      </div>

      {browseMode === 'mine' ? (
        <div
          onClick={() => onFolderSelect(null)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onFolderSelect(null);
            }
          }}
          className={`inline-flex mb-2 max-w-fit rounded-xl cursor-pointer font-semibold transition-all duration-200 text-sm ${
            currentFolderId === null
              ? 'bg-cj-red text-white shadow-sm px-3 py-2'
              : 'hover:bg-cj-pale text-stormy-dark-blue hover:shadow-md border border-transparent hover:border-gray-100 px-3 py-2'
          }`}
        >
          <div className="flex items-center gap-2 max-w-[14rem] min-w-0">
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            <span className="truncate">Raíz · Mis archivos</span>
          </div>
        </div>
      ) : (
        sharedRootId && (
          <div
            onClick={() => onFolderSelect(sharedRootId)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onFolderSelect(sharedRootId);
              }
            }}
            className={`inline-flex mb-2 max-w-fit rounded-xl cursor-pointer font-semibold transition-all duration-200 text-sm ${
              currentFolderId === sharedRootId
                ? 'bg-cj-red text-white shadow-sm px-3 py-2'
                : 'hover:bg-cj-pale text-stormy-dark-blue hover:shadow-md border border-transparent hover:border-gray-100 px-3 py-2'
            }`}
          >
            <div className="flex items-center gap-2 max-w-[14rem] min-w-0">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6l-2-2H4a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span className="truncate">Raíz carpeta compartida</span>
            </div>
          </div>
        )
      )}

      <div className={`${treeScrollClass} overflow-y-auto pr-0.5`}>{renderTree(treeParentId)}</div>
    </div>
  );
};

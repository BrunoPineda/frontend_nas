import { useEffect, useState } from 'react';
import { listFolders, listSharedFolders, FolderItem } from '../../services/api/folders.api';
import toast from 'react-hot-toast';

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
}

export const FolderTree = ({
  browseMode,
  sharedRootId,
  currentFolderId,
  onBrowseMine,
  onBrowseShared,
  onFolderSelect,
  refreshKey = 0,
}: FolderTreeProps) => {
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [sharedTabs, setSharedTabs] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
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
      } catch {
        toast.error('Error al cargar carpetas');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [browseMode, sharedRootId, refreshKey]);

  const renderTree = (parentId: string | null = null, level: number = 0): JSX.Element[] => {
    const children = folders.filter((f) => f.idPadre === parentId);
    return children.map((folder) => (
      <div key={folder.id} style={{ marginLeft: `${level * 16}px` }}>
        <div
          onClick={() => onFolderSelect(folder.id)}
          className={`p-2.5 rounded-xl cursor-pointer mb-1.5 transition-all duration-200 flex items-center gap-2 ${
            currentFolderId === folder.id
              ? 'bg-gradient-to-r from-stormy-sky-blue to-stormy-blue-grey text-white shadow-md'
              : 'hover:bg-stormy-pale-blue text-stormy-dark-blue'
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
    return <div className="text-stormy-blue-grey">Cargando...</div>;
  }

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-3 sm:mb-4">
        <div className="w-7 h-7 sm:w-8 sm:h-8 bg-stormy-sky-blue rounded-lg flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
        </div>
        <h3 className="font-bold text-stormy-dark-blue text-base sm:text-lg">Carpetas</h3>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1 scrollbar-thin">
        <button
          type="button"
          onClick={onBrowseMine}
          className={`shrink-0 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
            browseMode === 'mine'
              ? 'bg-gradient-to-r from-stormy-sky-blue to-stormy-blue-grey text-white shadow-md'
              : 'bg-stormy-pale-blue/80 text-stormy-dark-blue hover:shadow-md'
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
                ? 'bg-gradient-to-r from-indigo-500 to-stormy-sky-blue text-white shadow-md'
                : 'bg-stormy-pale-blue/80 text-stormy-dark-blue hover:shadow-md'
            }`}
          >
            {tab.nombre}
          </button>
        ))}
      </div>

      {browseMode === 'mine' ? (
        <div
          onClick={() => onFolderSelect(null)}
          className={`p-2.5 sm:p-3 rounded-xl cursor-pointer mb-2 font-semibold transition-all duration-200 text-sm sm:text-base ${
            currentFolderId === null
              ? 'bg-gradient-to-r from-stormy-sky-blue to-stormy-blue-grey text-white shadow-lg'
              : 'hover:bg-stormy-pale-blue text-stormy-dark-blue hover:shadow-md'
          }`}
        >
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            <span className="truncate">Raíz · Mis archivos</span>
          </div>
        </div>
      ) : (
        sharedRootId && (
          <div
            onClick={() => onFolderSelect(sharedRootId)}
            className={`p-2.5 sm:p-3 rounded-xl cursor-pointer mb-2 font-semibold transition-all duration-200 text-sm sm:text-base ${
              currentFolderId === sharedRootId
                ? 'bg-gradient-to-r from-indigo-500 to-stormy-sky-blue text-white shadow-lg'
                : 'hover:bg-stormy-pale-blue text-stormy-dark-blue hover:shadow-md'
            }`}
          >
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6l-2-2H4a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span className="truncate">Raíz carpeta compartida</span>
            </div>
          </div>
        )
      )}

      <div className="max-h-[400px] sm:max-h-[600px] overflow-y-auto">{renderTree(treeParentId)}</div>
    </div>
  );
};

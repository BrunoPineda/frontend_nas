import { useMemo, useState, useRef, useEffect } from 'react';
import type { FolderItem } from '../../services/api/folders.api';
import type { BrowseMode } from '../folders/FolderTree';
import { DriveFolderIcon } from './explorerHelpers';

interface ExplorerPathBarProps {
  currentFolderId: string | null;
  onFolderClick: (folderId: string | null) => void;
  browseMode: BrowseMode;
  sharedRootId: string | null;
  sharedRootNombre?: string;
  /** Árbol precargado (evita fetch duplicado desde Dashboard). */
  allFolders?: FolderItem[];
  /** Total de ítems visibles en la carpeta actual. */
  itemCount?: number;
  className?: string;
}

function buildPathChain(
  currentFolderId: string | null,
  allFolders: FolderItem[],
  browseMode: BrowseMode,
  sharedRootId: string | null
): FolderItem[] {
  if (!currentFolderId) return [];

  const foldersMap = new Map(allFolders.map((f) => [f.id, f]));
  const chain: FolderItem[] = [];
  let cur: FolderItem | undefined = foldersMap.get(currentFolderId);

  while (cur) {
    chain.unshift(cur);
    if (browseMode === 'shared' && sharedRootId && cur.id === sharedRootId) break;
    if (!cur.idPadre) break;
    cur = foldersMap.get(cur.idPadre);
  }

  return chain;
}

export const ExplorerPathBar = ({
  currentFolderId,
  onFolderClick,
  browseMode,
  sharedRootId,
  sharedRootNombre,
  allFolders = [],
  itemCount,
  className = '',
}: ExplorerPathBarProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const rootLabel = browseMode === 'shared' && sharedRootNombre ? sharedRootNombre : 'Mis archivos';

  const path = useMemo(
    () => buildPathChain(currentFolderId, allFolders, browseMode, sharedRootId),
    [currentFolderId, allFolders, browseMode, sharedRootId]
  );

  const displaySegments = useMemo(() => {
    if (browseMode === 'shared' && sharedRootId && path[0]?.id === sharedRootId) {
      return path.slice(1);
    }
    return path;
  }, [path, browseMode, sharedRootId]);

  const currentTitle =
    displaySegments.length > 0 ? displaySegments[displaySegments.length - 1].nombre : rootLabel;

  const fullPathLabel = [rootLabel, ...displaySegments.map((f) => f.nombre)].join(' / ');

  const goRoot = () => {
    if (browseMode === 'shared' && sharedRootId) {
      onFolderClick(sharedRootId);
    } else {
      onFolderClick(null);
    }
  };

  /** Colapsar segmentos intermedios si la ruta es larga. */
  const { visibleStart, hiddenMiddle, visibleEnd } = useMemo(() => {
    const segs = displaySegments;
    if (segs.length <= 3) {
      return { visibleStart: segs, hiddenMiddle: [] as FolderItem[], visibleEnd: [] as FolderItem[] };
    }
    return {
      visibleStart: segs.slice(0, 1),
      hiddenMiddle: segs.slice(1, -1),
      visibleEnd: segs.slice(-1),
    };
  }, [displaySegments]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const renderSegment = (folder: FolderItem, isLast: boolean) => (
    <span key={folder.id} className="flex items-center min-w-0 shrink-0">
      <ChevronSep />
      {isLast ? (
        <span
          className="truncate max-w-[10rem] sm:max-w-xs font-medium text-[#202124]"
          aria-current="location"
          title={folder.nombre}
        >
          {folder.nombre}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => onFolderClick(folder.id)}
          className="truncate max-w-[8rem] sm:max-w-[10rem] text-[#5f6368] hover:text-[#202124] hover:bg-[#f1f3f4] rounded px-1.5 py-0.5 transition-colors font-normal"
          title={folder.nombre}
        >
          {folder.nombre}
        </button>
      )}
    </span>
  );

  const showCollapsed = hiddenMiddle.length > 0;

  return (
    <div className={`drive-path-bar ${className}`}>
      {/* Ruta tipo Carpeta1 / Carpeta2 */}
      <nav aria-label="Ruta de carpetas" className="flex items-center min-w-0 text-sm text-[#5f6368]">
        <button
          type="button"
          onClick={goRoot}
          className="inline-flex items-center gap-1.5 shrink-0 rounded px-1.5 py-0.5 hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors font-medium text-[#5f6368]"
          title={rootLabel}
        >
          <HomeIcon />
          <span className="hidden sm:inline truncate max-w-[8rem]">{rootLabel}</span>
        </button>

        {showCollapsed ? (
          <>
            {visibleStart.map((f) => renderSegment(f, false))}
            <span className="relative flex items-center shrink-0" ref={menuRef}>
              <ChevronSep />
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="rounded px-2 py-0.5 hover:bg-[#f1f3f4] text-[#5f6368] hover:text-[#202124] font-medium"
                aria-expanded={menuOpen}
                aria-haspopup="true"
                title="Mostrar carpetas intermedias"
              >
                …
              </button>
              {menuOpen && (
                <div className="absolute left-0 top-full mt-1 z-30 min-w-[12rem] rounded-lg border border-[#dadce0] bg-white py-1 shadow-lg">
                  {hiddenMiddle.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        onFolderClick(f.id);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[#202124] hover:bg-[#f1f3f4]"
                    >
                      <DriveFolderIcon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{f.nombre}</span>
                    </button>
                  ))}
                </div>
              )}
            </span>
            {visibleEnd.map((f) => renderSegment(f, true))}
          </>
        ) : (
          displaySegments.map((f, i) => renderSegment(f, i === displaySegments.length - 1))
        )}
      </nav>

      {/* Título grande + contador */}
      <div className="flex flex-wrap items-end justify-between gap-2 mt-1">
        <div className="min-w-0 flex items-center gap-3">
          <DriveFolderIcon className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 hidden sm:block" />
          <div className="min-w-0">
            <h2
              className="text-lg sm:text-xl md:text-2xl font-normal text-[#202124] truncate leading-tight"
              title={fullPathLabel}
            >
              {currentTitle}
            </h2>
            {itemCount !== undefined && (
              <p className="text-xs text-[#5f6368] mt-0.5">
                {itemCount === 0
                  ? 'Carpeta vacía'
                  : `${itemCount} elemento${itemCount === 1 ? '' : 's'}`}
                {displaySegments.length > 0 && (
                  <span className="hidden md:inline"> · {fullPathLabel}</span>
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/** Compatibilidad: export con nombre anterior. */
export const Breadcrumb = ExplorerPathBar;

function ChevronSep() {
  return (
    <svg
      className="w-4 h-4 mx-0.5 shrink-0 text-[#80868b]"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M9.71 18.71a1 1 0 01-1.42 0l-4.96-4.96a1 1 0 010-1.42l4.96-4.96a1 1 0 011.42 1.42L5.42 12l4.29 4.29a1 1 0 010 1.42z" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
    </svg>
  );
}

import { useEffect, useState } from 'react';
import { listFolders, FolderItem } from '../../services/api/folders.api';
import type { BrowseMode } from './FolderTree';

interface BreadcrumbProps {
  currentFolderId: string | null;
  onFolderClick: (folderId: string | null) => void;
  browseMode: BrowseMode;
  sharedRootId: string | null;
  sharedRootNombre?: string;
}

export const Breadcrumb = ({
  currentFolderId,
  onFolderClick,
  browseMode,
  sharedRootId,
  sharedRootNombre,
}: BreadcrumbProps) => {
  const [path, setPath] = useState<FolderItem[]>([]);

  useEffect(() => {
    const buildPath = async () => {
      if (!currentFolderId) {
        setPath([]);
        return;
      }

      const tree =
        browseMode === 'shared' && sharedRootId
          ? await listFolders(undefined, true, sharedRootId)
          : await listFolders(undefined, true);

      const foldersMap = new Map(tree.data.map((f) => [f.id, f]));
      const chain: FolderItem[] = [];
      let cur: FolderItem | undefined = foldersMap.get(currentFolderId);

      while (cur) {
        chain.unshift(cur);
        if (browseMode === 'shared' && sharedRootId && cur.id === sharedRootId) {
          break;
        }
        if (!cur.idPadre) break;
        cur = foldersMap.get(cur.idPadre);
      }

      setPath(chain);
    };

    buildPath();
  }, [currentFolderId, browseMode, sharedRootId]);

  const rootLabel =
    browseMode === 'shared' && sharedRootNombre ? sharedRootNombre : 'Mis archivos';

  const goRoot = () => {
    if (browseMode === 'shared' && sharedRootId) {
      onFolderClick(sharedRootId);
    } else {
      onFolderClick(null);
    }
  };

  const displaySegments =
    browseMode === 'shared' && sharedRootId && path[0]?.id === sharedRootId
      ? path.slice(1)
      : path;

  return (
    <nav className="flex items-center flex-wrap gap-1 sm:gap-2 text-xs sm:text-sm mb-4 overflow-x-auto">
      <button
        type="button"
        onClick={goRoot}
        className="text-stormy-sky-blue hover:text-stormy-dark-blue font-medium whitespace-nowrap"
      >
        {rootLabel}
      </button>
      {displaySegments.map((folder, index) => (
        <span key={folder.id} className="flex items-center whitespace-nowrap">
          <span className="mx-1 sm:mx-2 text-stormy-blue-grey">/</span>
          <button
            type="button"
            onClick={() => onFolderClick(folder.id)}
            className={`truncate max-w-[120px] sm:max-w-none ${
              index === displaySegments.length - 1
                ? 'text-stormy-dark-blue font-semibold'
                : 'text-stormy-sky-blue hover:text-stormy-dark-blue'
            }`}
            title={folder.nombre}
          >
            {folder.nombre}
          </button>
        </span>
      ))}
    </nav>
  );
};

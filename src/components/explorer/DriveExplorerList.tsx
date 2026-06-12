import { useState, useMemo, useCallback, type ReactNode, type MouseEvent } from 'react';
import type { FolderItem } from '../../services/api/folders.api';
import type { FileItem } from '../../services/api/files.api';
import {
  DriveFolderIcon,
  DriveFileTypeIcon,
  formatDriveDate,
  formatFileSize,
  OwnerAvatar,
  responsableDeArchivo,
  responsableDeFolder,
} from './explorerHelpers';
import { useExplorerDragDrop } from './useExplorerDragDrop';
import { DriveContextMenuPanel, DriveRowMenuTrigger, type DriveMenuItem } from './DriveActionsMenu';
import { etiquetaCategoriasArchivo } from '../../utils/fileCategories';

type SortKey = 'nombre' | 'modificado' | 'tamaño' | 'propietario';
type SortDir = 'asc' | 'desc';

export interface DriveExplorerListProps {
  childFolders: FolderItem[];
  files: FileItem[];
  allFolders: FolderItem[];
  currentFolderId: string | null;
  rootLabel?: string;
  readOnly?: boolean;
  searchQuery?: string;
  editingFile: { id: string; nombre: string } | null;
  renameBase: string;
  renameExtensionDisplay: string;
  linksByFile: Record<string, { url: string }[]>;
  onEnterFolder?: (folderId: string) => void;
  onRenameBaseChange: (v: string) => void;
  onRenameSave: (fileId: string) => void;
  onRenameCancel: () => void;
  getFileMenuItems: (file: FileItem, ctx: { tieneEnlacePublico: boolean; esActivo: boolean }) => DriveMenuItem[];
  renderFolderActions: (folder: FolderItem) => ReactNode;
  onFileRowDoubleClick?: (file: FileItem) => void;
  onMoveFile?: (fileId: string, idCarpeta: string | null) => void;
  /** Admin o permiso file.delete_any: arrastrar entre propietarios distintos. */
  bypassOwnerRestriction?: boolean;
}

function SortHeader({
  label,
  sortKey,
  current,
  dir,
  onSort,
  className = '',
}: {
  label: string;
  sortKey: SortKey;
  current: SortKey;
  dir: SortDir;
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = current === sortKey;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`drive-list-header-btn ${active ? 'drive-list-header-btn--active' : ''} ${className}`}
    >
      {label}
      {active && (
        <span className="ml-0.5 text-[10px]" aria-hidden>
          {dir === 'asc' ? '↑' : '↓'}
        </span>
      )}
    </button>
  );
}

export function DriveExplorerList({
  childFolders,
  files,
  allFolders,
  currentFolderId,
  rootLabel = 'Mis archivos',
  readOnly = false,
  searchQuery = '',
  editingFile,
  renameBase,
  renameExtensionDisplay,
  linksByFile,
  onEnterFolder,
  onRenameBaseChange,
  onRenameSave,
  onRenameCancel,
  getFileMenuItems,
  renderFolderActions,
  onFileRowDoubleClick,
  onMoveFile,
  bypassOwnerRestriction = false,
}: DriveExplorerListProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('nombre');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [openMenuRowId, setOpenMenuRowId] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<DriveMenuItem[]>([]);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [menuFloatingPos, setMenuFloatingPos] = useState<{ x: number; y: number } | null>(null);

  const closeActionsMenu = useCallback(() => {
    setOpenMenuRowId(null);
    setMenuItems([]);
    setMenuAnchor(null);
    setMenuFloatingPos(null);
  }, []);

  const openActionsMenu = useCallback(
    (rowId: string, items: DriveMenuItem[], opts?: { anchor?: HTMLElement; floating?: { x: number; y: number } }) => {
      setSelectedId(rowId);
      setOpenMenuRowId(rowId);
      setMenuItems(items);
      setMenuAnchor(opts?.anchor ?? null);
      setMenuFloatingPos(opts?.floating ?? null);
    },
    []
  );

  const renderFileActionsMenu = (
    file: FileItem,
    rowId: string,
    ctx: { tieneEnlacePublico: boolean; esActivo: boolean }
  ) => {
    const items = getFileMenuItems(file, ctx);
    if (items.length === 0) return null;
    return (
      <DriveRowMenuTrigger
        isOpen={openMenuRowId === rowId}
        onOpen={(anchor) => {
          if (openMenuRowId === rowId) closeActionsMenu();
          else openActionsMenu(rowId, items, { anchor });
        }}
      />
    );
  };

  const handleFileContextMenu = (
    e: MouseEvent,
    file: FileItem,
    rowId: string,
    ctx: { tieneEnlacePublico: boolean; esActivo: boolean }
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const items = getFileMenuItems(file, ctx);
    if (items.length === 0) return;
    openActionsMenu(rowId, items, { floating: { x: e.clientX, y: e.clientY } });
  };

  const hasMovableFiles = files.some((f) => f.activo !== false);
  const {
    canDragDrop,
    folderDropHandlers,
    fileDragHandlers,
    folderDropClass,
    fileDragClass,
  } = useExplorerDragDrop({
    readOnly,
    currentFolderId,
    childFolders,
    hasMovableFiles,
    onMoveFile,
    bypassOwnerRestriction,
  });

  const columnaCategoriasLabel = files.some((f) => (f.categoriasNas?.length ?? 0) > 1)
    ? 'Categorías'
    : 'Categoría';

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'nombre' ? 'asc' : 'desc');
    }
  };

  type Row =
    | { kind: 'folder'; data: FolderItem }
    | { kind: 'file'; data: FileItem };

  const sortedRows = useMemo(() => {
    const rows: Row[] = [
      ...childFolders.map((f) => ({ kind: 'folder' as const, data: f })),
      ...files.map((f) => ({ kind: 'file' as const, data: f })),
    ];

    const cmp = (a: Row, b: Row): number => {
      const folderFirst = a.kind === 'folder' && b.kind === 'file' ? -1 : a.kind === 'file' && b.kind === 'folder' ? 1 : 0;
      if (folderFirst !== 0 && sortKey === 'nombre') return folderFirst;

      let va: string | number = '';
      let vb: string | number = '';

      if (sortKey === 'nombre') {
        va = a.data.nombre.toLowerCase();
        vb = b.data.nombre.toLowerCase();
      } else if (sortKey === 'modificado') {
        va = new Date(a.data.createdAt).getTime();
        vb = new Date(b.data.createdAt).getTime();
      } else if (sortKey === 'tamaño') {
        va = a.kind === 'file' ? a.data.tamaño : -1;
        vb = b.kind === 'file' ? b.data.tamaño : -1;
      } else if (sortKey === 'propietario') {
        va =
          a.kind === 'folder'
            ? responsableDeFolder(a.data).toLowerCase()
            : responsableDeArchivo(a.data).toLowerCase();
        vb =
          b.kind === 'folder'
            ? responsableDeFolder(b.data).toLowerCase()
            : responsableDeArchivo(b.data).toLowerCase();
      }

      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    };

    return [...rows].sort(cmp);
  }, [childFolders, files, sortKey, sortDir]);

  const q = searchQuery.trim();

  if (sortedRows.length === 0) {
    return (
      <div className="drive-list-empty px-4">
        <DriveFolderIcon className="w-14 h-14 sm:w-16 sm:h-16 opacity-40 mb-4" />
        <p className="text-sm sm:text-base font-medium text-[#202124]">
          {q ? 'No hay resultados en esta carpeta' : 'Esta carpeta está vacía'}
        </p>
        <p className="text-xs sm:text-sm text-[#5f6368] mt-1 max-w-sm text-center">
          {q
            ? `Ningún archivo ni carpeta coincide con «${q}».`
            : 'Subí archivos o creá una subcarpeta para empezar.'}
        </p>
      </div>
    );
  }

  const sortSelect = (
    <div className="drive-mobile-sort md:hidden">
      <label className="text-xs font-medium text-[#5f6368] shrink-0">Ordenar</label>
      <select
        className="drive-mobile-sort-select"
        value={`${sortKey}-${sortDir}`}
        onChange={(e) => {
          const [k, d] = e.target.value.split('-') as [SortKey, SortDir];
          setSortKey(k);
          setSortDir(d);
        }}
        aria-label="Ordenar elementos"
      >
        <option value="nombre-asc">Nombre (A–Z)</option>
        <option value="nombre-desc">Nombre (Z–A)</option>
        <option value="modificado-desc">Más recientes</option>
        <option value="modificado-asc">Más antiguos</option>
        <option value="tamaño-desc">Mayor tamaño</option>
        <option value="propietario-asc">Propietario (A–Z)</option>
      </select>
    </div>
  );

  return (
    <div className="drive-list-wrap">
      {canDragDrop && files.length > 0 && (
        <p className="drive-dnd-hint hidden md:block">
          Arrastrá un archivo sobre una carpeta para moverlo
        </p>
      )}
      {sortSelect}

      {/* Vista móvil: tarjetas */}
      <ul className="drive-mobile-list md:hidden" aria-label="Archivos y carpetas">
        {sortedRows.map((row) => {
          if (row.kind === 'folder') {
            const folder = row.data;
            const owner = responsableDeFolder(folder);
            return (
              <li
                key={`m-folder-${folder.id}`}
                className={`drive-mobile-card drive-folder-drop${folderDropClass(folder)}`}
                {...folderDropHandlers(folder)}
              >
                <button
                  type="button"
                  className="drive-mobile-card-main"
                  onClick={() => onEnterFolder?.(folder.id)}
                >
                  <DriveFolderIcon className="w-8 h-8 shrink-0" />
                  <div className="min-w-0 flex-1 text-left">
                    <p className="font-medium text-[#202124] truncate">{folder.nombre}</p>
                    <p className="text-xs text-[#5f6368] mt-0.5 truncate">
                      Carpeta · {owner} · {formatDriveDate(folder.createdAt)}
                    </p>
                    {folder.esCompartida && <span className="drive-badge drive-badge--shared mt-1">Compartida</span>}
                  </div>
                </button>
                <div className="drive-mobile-card-actions">{renderFolderActions(folder)}</div>
              </li>
            );
          }

          const file = row.data;
          const enlaces = linksByFile[file.id] ?? [];
          const tieneEnlace = enlaces.length > 0;
          const esActivo = file.activo !== false;
          const owner = responsableDeArchivo(file);

          if (editingFile?.id === file.id) {
            return (
              <li key={`m-file-${file.id}`} className="drive-mobile-card drive-mobile-card--editing">
                <p className="text-xs text-[#5f6368] mb-2">Solo podés cambiar el nombre; la extensión no es editable.</p>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <input
                    type="text"
                    value={renameBase}
                    onChange={(e) => onRenameBaseChange(e.target.value)}
                    className="drive-inline-input flex-1 min-w-0"
                    autoFocus
                  />
                  {renameExtensionDisplay ? (
                    <span className="text-sm font-mono shrink-0">{renameExtensionDisplay}</span>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => onRenameSave(file.id)} className="drive-btn drive-btn--primary flex-1">
                    Guardar
                  </button>
                  <button type="button" onClick={onRenameCancel} className="drive-btn drive-btn--ghost flex-1">
                    Cancelar
                  </button>
                </div>
              </li>
            );
          }

          return (
            <li
              key={`m-file-${file.id}`}
              className={`drive-mobile-card${!esActivo ? ' opacity-75' : ''}${fileDragClass(file.id, esActivo)}`}
              {...fileDragHandlers(file, esActivo)}
              onContextMenu={(e) =>
                handleFileContextMenu(e, file, `file-${file.id}`, {
                  tieneEnlacePublico: tieneEnlace,
                  esActivo,
                })
              }
            >
              <button
                type="button"
                className="drive-mobile-card-main"
                onClick={() => esActivo && onFileRowDoubleClick?.(file)}
                disabled={!esActivo}
              >
                <DriveFileTypeIcon mimeType={file.mimeType} className="w-8 h-8 shrink-0" />
                <div className="min-w-0 flex-1 text-left">
                  <p className="font-medium text-[#202124] truncate">{file.nombre}</p>
                  <p className="text-xs text-[#5f6368] mt-0.5 truncate">
                    {formatFileSize(file.tamaño)} · {owner} · {formatDriveDate(file.createdAt)}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {!esActivo && <span className="drive-badge drive-badge--inactive">Inactivo</span>}
                    {tieneEnlace && esActivo && (
                      <span className="drive-badge drive-badge--link">
                        <LinkIcon /> Enlace
                      </span>
                    )}
                  </div>
                </div>
              </button>
              <div className="drive-mobile-card-actions">
                {renderFileActionsMenu(file, `file-${file.id}`, { tieneEnlacePublico: tieneEnlace, esActivo })}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Vista escritorio: tabla */}
      <div className="drive-list-scroll hidden md:block">
        <table className="drive-list-table" role="grid">
          <thead>
            <tr>
              <th scope="col" className="drive-list-th drive-list-th--name">
                <SortHeader label="Nombre" sortKey="nombre" current={sortKey} dir={sortDir} onSort={handleSort} />
              </th>
              <th scope="col" className="drive-list-th drive-list-th--owner hidden lg:table-cell">
                <SortHeader
                  label="Propietario"
                  sortKey="propietario"
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                />
              </th>
              <th scope="col" className="drive-list-th drive-list-th--date hidden md:table-cell">
                <SortHeader
                  label="Última modificación"
                  sortKey="modificado"
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                />
              </th>
              <th scope="col" className="drive-list-th drive-list-th--size hidden sm:table-cell">
                <SortHeader label="Tamaño" sortKey="tamaño" current={sortKey} dir={sortDir} onSort={handleSort} />
              </th>
              <th scope="col" className="drive-list-th drive-list-th--loc hidden xl:table-cell">
                <span className="drive-list-header-label">{columnaCategoriasLabel}</span>
              </th>
              <th scope="col" className="drive-list-th drive-list-th--actions w-0" aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => {
              if (row.kind === 'folder') {
                const folder = row.data;
                const rowId = `folder-${folder.id}`;
                const selected = selectedId === rowId;
                const owner = responsableDeFolder(folder);

                return (
                  <tr
                    key={rowId}
                    className={`drive-list-row drive-folder-drop${selected ? ' drive-list-row--selected' : ''}${folderDropClass(folder)}`}
                    onClick={() => setSelectedId(rowId)}
                    onDoubleClick={() => onEnterFolder?.(folder.id)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onEnterFolder?.(folder.id);
                    }}
                    {...folderDropHandlers(folder)}
                  >
                    <td className="drive-list-td drive-list-td--name">
                      <div className="flex items-center gap-3 min-w-0">
                        <DriveFolderIcon className="w-6 h-6 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="drive-list-name-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEnterFolder?.(folder.id);
                            }}
                            title={folder.nombre}
                          >
                            {folder.nombre}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 lg:hidden">
                            <span className="drive-list-meta">{owner}</span>
                            <span className="drive-list-meta">·</span>
                            <span className="drive-list-meta">{formatDriveDate(folder.createdAt)}</span>
                          </div>
                          {folder.esCompartida && (
                            <span className="drive-badge drive-badge--shared">Compartida</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="drive-list-td hidden lg:table-cell">
                      <div className="flex items-center gap-2 min-w-0">
                        <OwnerAvatar name={owner} />
                        <span className="truncate text-sm text-[#202124]">{owner}</span>
                      </div>
                    </td>
                    <td className="drive-list-td hidden md:table-cell text-sm text-[#5f6368]">
                      {formatDriveDate(folder.createdAt, true)}
                    </td>
                    <td className="drive-list-td hidden sm:table-cell text-sm text-[#5f6368]">—</td>
                    <td className="drive-list-td hidden xl:table-cell text-sm text-[#5f6368]">—</td>
                    <td className="drive-list-td drive-list-td--actions">
                      <div className="drive-row-actions">{renderFolderActions(folder)}</div>
                    </td>
                  </tr>
                );
              }

              const file = row.data;
              const rowId = `file-${file.id}`;
              const selected = selectedId === rowId;
              const enlaces = linksByFile[file.id] ?? [];
              const tieneEnlace = enlaces.length > 0;
              const esActivo = file.activo !== false;
              const owner = responsableDeArchivo(file);
              const categoriasLabel = etiquetaCategoriasArchivo(file);

              if (editingFile?.id === file.id) {
                return (
                  <tr key={rowId} className="drive-list-row drive-list-row--editing">
                    <td colSpan={6} className="drive-list-td px-4 py-3">
                      <p className="text-xs text-[#5f6368] mb-2">
                        Solo podés cambiar el nombre; la extensión no es editable.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mb-3 max-w-2xl">
                        <input
                          type="text"
                          value={renameBase}
                          onChange={(e) => onRenameBaseChange(e.target.value)}
                          className="drive-inline-input flex-1 min-w-[10rem]"
                          autoFocus
                          aria-label="Nuevo nombre del archivo"
                        />
                        {renameExtensionDisplay ? (
                          <span className="text-sm font-mono text-[#202124] shrink-0">{renameExtensionDisplay}</span>
                        ) : null}
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => onRenameSave(file.id)} className="drive-btn drive-btn--primary">
                          Guardar
                        </button>
                        <button type="button" onClick={onRenameCancel} className="drive-btn drive-btn--ghost">
                          Cancelar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }

              return (
                <tr
                  key={rowId}
                  className={`drive-list-row${selected ? ' drive-list-row--selected' : ''}${!esActivo ? ' drive-list-row--inactive' : ''}${fileDragClass(file.id, esActivo)}`}
                  onClick={() => setSelectedId(rowId)}
                  onDoubleClick={() => esActivo && onFileRowDoubleClick?.(file)}
                  onContextMenu={(e) =>
                    handleFileContextMenu(e, file, rowId, { tieneEnlacePublico: tieneEnlace, esActivo })
                  }
                  tabIndex={0}
                  {...fileDragHandlers(file, esActivo)}
                >
                  <td className="drive-list-td drive-list-td--name">
                    <div className="flex items-center gap-3 min-w-0">
                      <DriveFileTypeIcon mimeType={file.mimeType} className="w-6 h-6 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <span className="drive-list-filename" title={file.nombre}>
                          {file.nombre}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          {!esActivo && <span className="drive-badge drive-badge--inactive">Inactivo</span>}
                          {tieneEnlace && esActivo && (
                            <span className="drive-badge drive-badge--link" title="Tiene enlace público">
                              <LinkIcon />
                              Enlace
                            </span>
                          )}
                          <span className="drive-list-meta lg:hidden">{formatFileSize(file.tamaño)}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="drive-list-td hidden lg:table-cell">
                    <div className="flex items-center gap-2 min-w-0">
                      <OwnerAvatar name={owner} />
                      <span className="truncate text-sm text-[#202124]">{owner}</span>
                    </div>
                  </td>
                  <td className="drive-list-td hidden md:table-cell text-sm text-[#5f6368]">
                    {formatDriveDate(file.createdAt, true)}
                  </td>
                  <td className="drive-list-td hidden sm:table-cell text-sm text-[#5f6368] tabular-nums">
                    {formatFileSize(file.tamaño)}
                  </td>
                  <td className="drive-list-td hidden xl:table-cell">
                    <span className="drive-list-loc text-sm text-[#202124] font-medium" title={categoriasLabel}>
                      <span className="truncate">{categoriasLabel}</span>
                    </span>
                  </td>
                  <td className="drive-list-td drive-list-td--actions">
                    {renderFileActionsMenu(file, rowId, { tieneEnlacePublico: tieneEnlace, esActivo })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <DriveContextMenuPanel
        items={menuItems}
        isOpen={openMenuRowId != null && menuItems.length > 0}
        anchorEl={menuFloatingPos ? null : menuAnchor}
        floatingPosition={menuFloatingPos}
        onClose={closeActionsMenu}
      />
    </div>
  );
}

function LinkIcon() {
  return (
    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  );
}

import { useState, useRef, useCallback, type DragEvent } from 'react';
import toast from 'react-hot-toast';
import type { FolderItem } from '../../services/api/folders.api';
import type { FileItem } from '../../services/api/files.api';
import { assignFileDragData, readFileDragFromDataTransfer } from './explorerDragDrop';

function carpetaAceptaArchivo(
  folder: FolderItem,
  fileOwnerId?: string | null,
  bypassOwnerRestriction = false
): boolean {
  if (bypassOwnerRestriction || !fileOwnerId || !folder.idUsuario) return true;
  return folder.idUsuario === fileOwnerId;
}

export function useExplorerDragDrop(opts: {
  readOnly?: boolean;
  currentFolderId: string | null;
  childFolders: FolderItem[];
  hasMovableFiles: boolean;
  onMoveFile?: (fileId: string, idCarpeta: string | null) => void;
  /** Admin o permiso file.delete_any: mover entre carpetas de distintos propietarios. */
  bypassOwnerRestriction?: boolean;
}) {
  const {
    readOnly = false,
    currentFolderId,
    childFolders,
    hasMovableFiles,
    onMoveFile,
    bypassOwnerRestriction = false,
  } = opts;

  const [draggingFileId, setDraggingFileId] = useState<string | null>(null);
  const [draggingFileOwnerId, setDraggingFileOwnerId] = useState<string | null>(null);
  const [dropFolderId, setDropFolderId] = useState<string | null>(null);
  const dropDepthRef = useRef(0);

  const canDragDrop = !readOnly && Boolean(onMoveFile) && childFolders.length > 0 && hasMovableFiles;

  const handleDropOnFolder = useCallback(
    (folder: FolderItem, e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dropDepthRef.current = 0;
      setDropFolderId(null);
      setDraggingFileId(null);
      setDraggingFileOwnerId(null);
      if (!onMoveFile) return;
      const payload = readFileDragFromDataTransfer(e.dataTransfer);
      if (!payload) return;
      if (payload.sourceFolderId === folder.id) {
        toast.error(`«${payload.fileName || 'El archivo'}» ya está en «${folder.nombre}»`);
        return;
      }
      if (!carpetaAceptaArchivo(folder, payload.fileOwnerId, bypassOwnerRestriction)) {
        toast.error('Solo podés mover el archivo a carpetas del mismo propietario');
        return;
      }
      void onMoveFile(payload.fileId, folder.id);
    },
    [onMoveFile, bypassOwnerRestriction]
  );

  const folderDropHandlers = useCallback(
    (folder: FolderItem) => ({
      onDragOver: (e: DragEvent) => {
        if (!canDragDrop || !draggingFileId) return;
        if (!carpetaAceptaArchivo(folder, draggingFileOwnerId, bypassOwnerRestriction)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      },
      onDragEnter: (e: DragEvent) => {
        if (!canDragDrop || !draggingFileId) return;
        if (!carpetaAceptaArchivo(folder, draggingFileOwnerId, bypassOwnerRestriction)) return;
        e.preventDefault();
        dropDepthRef.current += 1;
        setDropFolderId(folder.id);
      },
      onDragLeave: (e: DragEvent) => {
        if (!canDragDrop) return;
        e.preventDefault();
        dropDepthRef.current = Math.max(0, dropDepthRef.current - 1);
        if (dropDepthRef.current === 0) setDropFolderId(null);
      },
      onDrop: (e: DragEvent) => handleDropOnFolder(folder, e),
    }),
    [canDragDrop, draggingFileId, draggingFileOwnerId, bypassOwnerRestriction, handleDropOnFolder]
  );

  const fileDragHandlers = useCallback(
    (file: FileItem, esActivo: boolean) => {
      const draggable = canDragDrop && esActivo;
      return {
        draggable,
        onDragStart: (e: DragEvent) => {
          if (!draggable) return;
          assignFileDragData(e.dataTransfer, {
            fileId: file.id,
            fileName: file.nombre,
            sourceFolderId: currentFolderId,
            fileOwnerId: file.idUsuario ?? null,
          });
          setDraggingFileId(file.id);
          setDraggingFileOwnerId(file.idUsuario ?? null);
        },
        onDragEnd: () => {
          setDraggingFileId(null);
          setDraggingFileOwnerId(null);
          setDropFolderId(null);
          dropDepthRef.current = 0;
        },
      };
    },
    [canDragDrop, currentFolderId]
  );

  const folderDropClass = (folder: FolderItem) => {
    if (dropFolderId !== folder.id || !draggingFileId) return '';
    if (!carpetaAceptaArchivo(folder, draggingFileOwnerId, bypassOwnerRestriction)) return '';
    return ' drive-list-row--drop-target';
  };

  const fileDragClass = (fileId: string, esActivo: boolean) => {
    if (!canDragDrop || !esActivo) return '';
    return draggingFileId === fileId
      ? ' drive-list-row--dragging drive-file-draggable'
      : ' drive-file-draggable';
  };

  return {
    canDragDrop,
    draggingFileId,
    folderDropHandlers,
    fileDragHandlers,
    folderDropClass,
    fileDragClass,
  };
}

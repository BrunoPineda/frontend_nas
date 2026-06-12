import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  listFiles,
  inactivateFile,
  recoverFile,
  downloadFile,
  renameFile,
  moveFile,
  FileItem,
  type ArchivosVigenciaFiltro,
} from '../../services/api/files.api';
import { listLinks, revokeLink, LinkItem } from '../../services/api/links.api';
import { CreateLinkModal } from '../links/CreateLinkModal';
import { EditFileVigenciaModal } from './EditFileVigenciaModal';
import { FilePreviewModal } from './FilePreviewModal';
import type { FileListLayout } from './FileListViewToggle';
import type { MimeFileCategory } from '../../utils/mimeCategory';
import { matchesMimeCategory } from '../../utils/mimeCategory';
import { splitNameAndExtension } from '../../utils/fileNameRename';
import type { FolderItem } from '../../services/api/folders.api';
import { inactivateFolder } from '../../services/api/folders.api';
import { getMyPermissions } from '../../services/api/auth.api';
import {
  formatExplorerDate,
  formatFileSize,
  responsableDeArchivo,
  responsableDeFolder,
  ResponsableBadge,
  FolderIconSvg,
} from '../explorer/explorerHelpers';
import { DriveExplorerList } from '../explorer/DriveExplorerList';
import type { DriveMenuItem } from '../explorer/DriveActionsMenu';
import {
  MenuIconBan,
  MenuIconCalendar,
  MenuIconDownload,
  MenuIconEye,
  MenuIconFolderMove,
  MenuIconLink,
  MenuIconRecover,
  MenuIconRename,
} from '../explorer/driveMenuIcons';
import { useExplorerDragDrop } from '../explorer/useExplorerDragDrop';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const EXPLORER_FILES_PAGE_SIZE_KEY = 'explorer-files-page-size';
const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;
type ExplorerPageSize = (typeof PAGE_SIZE_OPTIONS)[number];

function readStoredPageSize(): ExplorerPageSize {
  try {
    const raw = localStorage.getItem(EXPLORER_FILES_PAGE_SIZE_KEY);
    const n = Number(raw);
    if (n === 50 || n === 100) return n as ExplorerPageSize;
  } catch {
    /* noop */
  }
  return 20;
}

function linksActivosPorArchivo(allLinks: LinkItem[]): Record<string, LinkItem[]> {
  const map: Record<string, LinkItem[]> = {};
  for (const l of allLinks) {
    if (l.activo && !l.estaExpirado) {
      if (!map[l.fileId]) map[l.fileId] = [];
      map[l.fileId].push(l);
    }
  }
  return map;
}

interface FileListProps {
  folderId?: string | null;
  onFileDeleted?: () => void;
  /** Recargar árbol de carpetas tras inactivar/recuperar. */
  onFoldersChanged?: () => void;
  folders?: Array<{ id: string; nombre: string }>;
  /** Árbol completo para mostrar subcarpetas al mismo nivel que los archivos. */
  allFolders?: FolderItem[];
  onEnterFolder?: (folderId: string) => void;
  /** Carpeta de otro usuario (compartida): oculta acciones de escritura */
  readOnly?: boolean;
  /** Vista en bloques (rejilla) o tabla tipo explorador */
  layout?: FileListLayout;
  mimeCategoryFilter?: MimeFileCategory;
  /** Coincide nombre de archivo dentro de los archivos de la carpeta actual */
  searchQuery?: string;
  /** Admin en "Mis archivos": filtro Activos / Inactivos / Todos y recuperar archivos inactivos */
  showAdminFileControls?: boolean;
  /** Contador de ítems visibles (para breadcrumb del Dashboard). */
  onItemCountChange?: (count: number) => void;
  rootLabel?: string;
}

export const FileList = ({
  folderId,
  onFileDeleted,
  onFoldersChanged,
  folders = [],
  allFolders = [],
  onEnterFolder,
  readOnly = false,
  layout = 'grid',
  mimeCategoryFilter = 'all',
  searchQuery = '',
  showAdminFileControls = false,
  onItemCountChange,
  rootLabel = 'Mis archivos',
}: FileListProps) => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [linksByFile, setLinksByFile] = useState<Record<string, LinkItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [adminVigencia, setAdminVigencia] = useState<ArchivosVigenciaFiltro>('activos');
  const [selectedFile, setSelectedFile] = useState<{ id: string; nombre: string } | null>(null);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [vigenciaEditFile, setVigenciaEditFile] = useState<FileItem | null>(null);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [editingFile, setEditingFile] = useState<{ id: string; nombre: string } | null>(null);
  /** Solo la parte antes de la última extensión; la extensión se muestra aparte y no se edita. */
  const [renameBase, setRenameBase] = useState('');
  const [pageSize, setPageSize] = useState<ExplorerPageSize>(() =>
    typeof localStorage !== 'undefined' ? readStoredPageSize() : 20
  );
  const [page, setPage] = useState(1);
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const parsed = JSON.parse(raw) as { id?: string };
        if (parsed.id) setUserId(parsed.id);
      }
    } catch {
      /* noop */
    }
    void getMyPermissions()
      .then((res) => setUserPermissions(res.data ?? []))
      .catch(() => setUserPermissions([]));
  }, []);

  const loadFilesAndLinks = useCallback(async (vigenciaOverride?: ArchivosVigenciaFiltro) => {
    try {
      setFetchError(null);
      setLoading(true);
      const vigenciaFiltro = showAdminFileControls ? (vigenciaOverride ?? adminVigencia) : undefined;
      const [filesRes, linksRes] = await Promise.all([
        listFiles(folderId, vigenciaFiltro ? { vigencia: vigenciaFiltro } : undefined),
        listLinks(),
      ]);
      setFiles(filesRes.data);
      setLinksByFile(linksActivosPorArchivo(linksRes.data || []));
    } catch (err) {
      console.error('FileList load:', err);
      setFetchError(
        'No pudimos cargar los archivos. Revisá la conexión, el servidor o que la sesión siga válida.'
      );
      setFiles([]);
      setLinksByFile({});
    } finally {
      setLoading(false);
    }
  }, [folderId, showAdminFileControls, adminVigencia]);

  useEffect(() => {
    loadFilesAndLinks();
  }, [loadFilesAndLinks]);

  useEffect(() => {
    setPage(1);
  }, [folderId, searchQuery, mimeCategoryFilter, adminVigencia]);

  useEffect(() => {
    if (!loading && files.length === 0 && adminVigencia === 'inactivos') {
      setAdminVigencia('activos');
    }
  }, [loading, files.length, adminVigencia]);

  useEffect(() => {
    try {
      localStorage.setItem(EXPLORER_FILES_PAGE_SIZE_KEY, String(pageSize));
    } catch {
      /* noop */
    }
  }, [pageSize]);

  const filteredFiles = useMemo(() => {
    let list = files.filter((f) => matchesMimeCategory(f, mimeCategoryFilter));
    const q = searchQuery.trim().toLowerCase();
    if (q) list = list.filter((f) => f.nombre.toLowerCase().includes(q));
    return list;
  }, [files, mimeCategoryFilter, searchQuery]);

  const childFolders = useMemo(() => {
    const raw = allFolders.filter((f) => f.idPadre === (folderId ?? null));
    const q = searchQuery.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter((f) => f.nombre.toLowerCase().includes(q));
  }, [allFolders, folderId, searchQuery]);

  const handleMove = useCallback(
    async (fileId: string, idCarpeta: string | null) => {
      try {
        await moveFile(fileId, idCarpeta);
        setFiles((prev) => prev.filter((f) => f.id !== fileId));
        toast.success('Archivo movido');
        await loadFilesAndLinks();
        onFileDeleted?.();
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          'Error al mover archivo';
        toast.error(msg);
      }
    },
    [loadFilesAndLinks, onFileDeleted]
  );

  const puedeMoverEntrePropietarios =
    showAdminFileControls || userPermissions.includes('file.delete_any');

  const hasMovableFiles = filteredFiles.some((f) => f.activo !== false);
  const {
    canDragDrop,
    folderDropHandlers,
    fileDragHandlers,
    folderDropClass,
    fileDragClass,
  } = useExplorerDragDrop({
    readOnly,
    currentFolderId: folderId ?? null,
    childFolders,
    hasMovableFiles,
    onMoveFile: readOnly ? undefined : handleMove,
    bypassOwnerRestriction: puedeMoverEntrePropietarios,
  });

  useEffect(() => {
    onItemCountChange?.(childFolders.length + filteredFiles.length);
  }, [childFolders.length, filteredFiles.length, onItemCountChange]);

  const totalFiltered = filteredFiles.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const effectivePage = Math.min(Math.max(1, page), totalPages);
  const paginatedFiles = filteredFiles.slice(
    (effectivePage - 1) * pageSize,
    effectivePage * pageSize
  );

  const rangeStart = totalFiltered === 0 ? 0 : (effectivePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalFiltered, effectivePage * pageSize);

  const adminFilterBar =
    showAdminFileControls && files.length > 0 ? (
    <div className="mb-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 rounded-xl border border-stormy-pale-blue/50 bg-cj-pale/20 px-3 py-2 text-sm text-stormy-dark-blue">
      <label className="flex flex-wrap items-center gap-2 font-medium">
        <span className="whitespace-nowrap">Mostrar</span>
        <select
          className="input-field py-2 text-sm min-w-[11rem]"
          value={adminVigencia}
          onChange={(e) => setAdminVigencia(e.target.value as ArchivosVigenciaFiltro)}
          aria-label="Filtrar archivos activos o inactivos"
        >
          <option value="activos">Solo activos</option>
          <option value="inactivos">Solo inactivos</option>
          <option value="permanentes">Permanentes</option>
          <option value="temporales">Temporales (con fechas)</option>
          <option value="todos">Todos</option>
        </select>
      </label>
      <p className="text-xs text-stormy-blue-grey sm:max-w-xl">
        Inactivar no borra el archivo en el NAS. Los inactivos pueden recuperarse con el botón correspondiente.
      </p>
    </div>
  ) : null;

  const paginationBar =
    filteredFiles.length > 0 ? (
    <div className={`mb-3 flex flex-col gap-3 px-1 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between ${layout === 'table' ? 'border-t border-[#e8eaed] pt-3 mt-1' : 'mb-4 rounded-xl border border-stormy-pale-blue/60 bg-cj-pale/35 px-3 py-3'}`}>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2 text-stormy-dark-blue">
          <span className="text-xs font-medium text-stormy-blue-grey whitespace-nowrap">Por página</span>
          <select
            className="input-field py-2 text-sm w-[4.75rem]"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value) as ExplorerPageSize);
              setPage(1);
            }}
            aria-label="Cantidad de archivos por página"
          >
            {PAGE_SIZE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <span className="text-xs text-stormy-blue-grey">
          Mostrando{' '}
          <strong className="text-stormy-dark-blue">
            {totalFiltered === 0 ? '0' : `${rangeStart}–${rangeEnd}`}
          </strong>{' '}
          de <strong className="text-stormy-dark-blue">{totalFiltered}</strong> archivo{totalFiltered === 1 ? '' : 's'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={effectivePage <= 1}
          onClick={() => setPage(1)}
          className="rounded-lg border border-stormy-pale-blue bg-white px-3 py-1.5 text-xs font-semibold text-stormy-dark-blue hover:bg-white disabled:pointer-events-none disabled:opacity-40"
          aria-label="Primera página"
        >
          ««
        </button>
        <button
          type="button"
          disabled={effectivePage <= 1}
          onClick={() => setPage(Math.max(1, effectivePage - 1))}
          className="rounded-lg border border-stormy-pale-blue bg-white px-3 py-1.5 text-xs font-semibold text-stormy-dark-blue hover:bg-white disabled:pointer-events-none disabled:opacity-40"
          aria-label="Página anterior"
        >
          Anterior
        </button>
        <span className="px-2 text-xs tabular-nums text-stormy-dark-blue whitespace-nowrap">
          Página <strong>{effectivePage}</strong> / {totalPages}
        </span>
        <button
          type="button"
          disabled={effectivePage >= totalPages}
          onClick={() => setPage(Math.min(totalPages, effectivePage + 1))}
          className="rounded-lg border border-stormy-pale-blue bg-white px-3 py-1.5 text-xs font-semibold text-stormy-dark-blue hover:bg-white disabled:pointer-events-none disabled:opacity-40"
          aria-label="Página siguiente"
        >
          Siguiente
        </button>
        <button
          type="button"
          disabled={effectivePage >= totalPages}
          onClick={() => setPage(totalPages)}
          className="rounded-lg border border-stormy-pale-blue bg-white px-3 py-1.5 text-xs font-semibold text-stormy-dark-blue hover:bg-white disabled:pointer-events-none disabled:opacity-40"
          aria-label="Última página"
        >
          »»
        </button>
      </div>
    </div>
  ) : null;

  const copyPublicUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('Enlace copiado');
  };

  const handleRevokePublicLinks = async (fileId: string) => {
    const activos = linksByFile[fileId] ?? [];
    if (activos.length === 0) return;
    const msg =
      activos.length === 1
        ? '¿Estás seguro de cancelar el enlace público de este archivo?'
        : `¿Cancelar los ${activos.length} enlaces públicos activos de este archivo?`;
    if (!confirm(msg)) return;
    try {
      for (const l of activos) {
        await revokeLink(l.id);
      }
      toast.success('Enlace público cancelado');
      await loadFilesAndLinks();
    } catch {
      toast.error('Error al cancelar el enlace');
    }
  };

  const handleRecover = async (fileId: string) => {
    try {
      await recoverFile(fileId);
      if (showAdminFileControls) {
        setAdminVigencia('activos');
      }
      toast.success('Archivo recuperado');
      await loadFilesAndLinks('activos');
      onFileDeleted?.();
    } catch {
      toast.error('Error al recuperar archivo');
    }
  };

  const openInactivateConfirm = (file: FileItem) => {
    void Swal.fire({
      title: '¿Inactivar archivo?',
      html: `<p style="margin:0 0 12px;line-height:1.5;color:#475569;font-size:0.95rem">
El archivo dejará de mostrarse como activo y no podrá descargarse hasta que se recupere. <strong>No se elimina del almacenamiento físico (NAS)</strong>. Si hay enlaces públicos asociados, dejarán de funcionar mientras esté inactivo.
</p>
<div style="font-weight:600;word-break:break-word;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;text-align:left">
${escapeHtml(file.nombre)}
</div>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, inactivar',
      cancelButtonText: 'Cancelar',
      focusCancel: true,
      reverseButtons: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      allowEscapeKey: () => !Swal.isLoading(),
      preConfirm: async () => {
        try {
          await inactivateFile(file.id);
          return undefined;
        } catch {
          toast.error('Error al inactivar archivo');
          return false;
        }
      },
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      toast.success('Archivo inactivado correctamente');
      await loadFilesAndLinks();
      onFileDeleted?.();
    });
  };

  const puedeInactivarCarpeta = (folder: FolderItem): boolean => {
    if (readOnly || folder.activo === false) return false;
    const tieneDelete = userPermissions.includes('folder.delete');
    const tieneDeleteAny = userPermissions.includes('folder.delete_any');
    if (!tieneDelete && !tieneDeleteAny) return false;
    if (tieneDeleteAny) return true;
    return tieneDelete && folder.idUsuario != null && folder.idUsuario === userId;
  };

  const openInactivateFolderConfirm = (folder: FolderItem) => {
    const modoAdmin = userPermissions.includes('folder.delete_any');
    const avisoVacía = !modoAdmin
      ? '<p style="margin:12px 0 0;line-height:1.5;color:#475569;font-size:0.9rem">Solo podés inactivar carpetas <strong>vacías</strong> (sin archivos ni subcarpetas).</p>'
      : '<p style="margin:12px 0 0;line-height:1.5;color:#475569;font-size:0.9rem">Como administrador, se inactivará esta carpeta y todo su subárbol, aunque tenga contenido.</p>';

    void Swal.fire({
      title: '¿Inactivar carpeta?',
      html: `<p style="margin:0 0 12px;line-height:1.5;color:#475569;font-size:0.95rem">
La carpeta dejará de mostrarse en el explorador. <strong>No se elimina del almacenamiento físico (NAS)</strong>.
</p>
<div style="font-weight:600;word-break:break-word;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;text-align:left">
${escapeHtml(folder.nombre)}
</div>${avisoVacía}`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, inactivar',
      cancelButtonText: 'Cancelar',
      focusCancel: true,
      reverseButtons: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      allowEscapeKey: () => !Swal.isLoading(),
      preConfirm: async () => {
        try {
          await inactivateFolder(folder.id);
          return undefined;
        } catch (err: unknown) {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
            'Error al inactivar carpeta';
          toast.error(msg);
          return false;
        }
      },
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      toast.success('Carpeta inactivada correctamente');
      onFoldersChanged?.();
      onFileDeleted?.();
    });
  };

  const folderActionButtons = (folder: FolderItem) => {
    if (!puedeInactivarCarpeta(folder)) return null;
    return (
      <button
        type="button"
        onClick={() => openInactivateFolderConfirm(folder)}
        className="btn-icon text-amber-700 hover:bg-amber-50 shrink-0"
        title="Inactivar carpeta"
      >
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
          />
        </svg>
      </button>
    );
  };

  const handleDownload = async (fileId: string, fileName: string) => {
    try {
      const blob = await downloadFile(fileId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Descarga iniciada');
    } catch (error: any) {
      toast.error('Error al descargar archivo');
    }
  };

  const handleRename = async (fileId: string) => {
    if (!editingFile || editingFile.id !== fileId) return;
    const { extension } = splitNameAndExtension(editingFile.nombre);
    const base = renameBase.trim();
    if (!base) {
      toast.error('El nombre del archivo es requerido');
      return;
    }
    const nombreFinal = base + extension;

    try {
      await renameFile(fileId, nombreFinal);
      toast.success('Archivo renombrado');
      closeRenameEditor();
      await loadFilesAndLinks();
    } catch (error: unknown) {
      const msg =
        (error as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Error al renombrar archivo';
      toast.error(msg);
    }
  };

  const openRenameEditor = (file: FileItem) => {
    setEditingFile({ id: file.id, nombre: file.nombre });
    setRenameBase(splitNameAndExtension(file.nombre).base);
  };

  const closeRenameEditor = () => {
    setEditingFile(null);
    setRenameBase('');
  };

  /** Extensión fija durante la edición (solo lectura en UI). */
  const renameExtensionDisplay = editingFile ? splitNameAndExtension(editingFile.nombre).extension : '';

  const formatSize = formatFileSize;

  if (loading) {
    return (
      <div className="text-center py-8 text-stormy-dark-blue font-medium">
        Cargando archivos...
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="text-center py-10 px-4 rounded-xl border border-red-100 bg-red-50/70 text-red-950 space-y-3 max-w-lg mx-auto">
        <p className="font-medium text-sm">{fetchError}</p>
        <button type="button" className="btn-secondary text-sm" onClick={() => loadFilesAndLinks()}>
          Reintentar
        </button>
      </div>
    );
  }

  if (layout !== 'table' && !childFolders.length && files.length === 0) {
    return (
      <div className="text-center py-8 text-stormy-blue-grey">
        No hay carpetas ni archivos en esta ubicación
      </div>
    );
  }

  if (layout !== 'table' && !childFolders.length && filteredFiles.length === 0) {
    return (
      <div className="text-center py-8 text-stormy-blue-grey px-4 rounded-xl border border-dashed border-gray-200 bg-gray-50/60">
        <p className="font-medium text-stormy-dark-blue mb-2">Sin archivos que coincidan</p>
        <p className="text-sm max-w-md mx-auto">
          Ajusta el filtro por categoría o el texto de búsqueda para ver otros resultados dentro de esta carpeta.
        </p>
      </div>
    );
  }

  const buildFileMenuItems = (
    file: FileItem,
    ctx: { tieneEnlacePublico: boolean; esActivo: boolean }
  ): DriveMenuItem[] => {
    const { tieneEnlacePublico, esActivo } = ctx;
    const enlaces = linksByFile[file.id] ?? [];
    const urlMostrada = enlaces[0]?.url ?? '';

    if (!readOnly && !esActivo && showAdminFileControls) {
      return [
        {
          id: 'recover',
          label: 'Recuperar archivo',
          icon: <MenuIconRecover />,
          onClick: () => void handleRecover(file.id),
        },
      ];
    }

    const items: DriveMenuItem[] = [
      {
        id: 'download',
        label: 'Descargar',
        icon: <MenuIconDownload />,
        onClick: () => void handleDownload(file.id, file.nombre),
        disabled: !esActivo,
      },
      {
        id: 'preview',
        label: 'Previsualizar',
        icon: <MenuIconEye />,
        onClick: () => setPreviewFile(file),
        disabled: !esActivo,
      },
    ];

    if (!readOnly && esActivo) {
      if (!tieneEnlacePublico) {
        items.push({
          id: 'share',
          label: 'Compartir al público',
          icon: <MenuIconLink />,
          onClick: () => {
            setSelectedFile({ id: file.id, nombre: file.nombre });
            setShowLinkModal(true);
          },
        });
      } else {
        items.push({
          id: 'copy-link',
          label: 'Copiar enlace público',
          icon: <MenuIconLink />,
          onClick: () => copyPublicUrl(urlMostrada),
        });
        items.push({
          id: 'revoke-link',
          label: 'Cancelar enlace público',
          icon: <MenuIconLink />,
          onClick: () => void handleRevokePublicLinks(file.id),
          variant: 'danger',
        });
      }

      items.push({
        id: 'rename',
        label: 'Renombrar',
        icon: <MenuIconRename />,
        onClick: () => openRenameEditor(file),
        dividerBefore: true,
      });
      items.push({
        id: 'vigencia',
        label: 'Editar permanencia',
        icon: <MenuIconCalendar />,
        onClick: () => setVigenciaEditFile(file),
      });

      const moveTargets = allFolders.filter(
        (f) =>
          f.idPadre === (folderId ?? null) &&
          (puedeMoverEntrePropietarios ||
            !file.idUsuario ||
            !f.idUsuario ||
            f.idUsuario === file.idUsuario)
      );

      if (moveTargets.length > 0 || (folderId != null && folderId !== '')) {
        if (folderId) {
          items.push({
            id: 'move-root',
            label: 'Mover a Raíz',
            icon: <MenuIconFolderMove />,
            onClick: () => void handleMove(file.id, null),
            dividerBefore: true,
          });
        }
        for (const f of moveTargets) {
          items.push({
            id: `move-${f.id}`,
            label: `Mover a «${f.nombre}»`,
            icon: <MenuIconFolderMove />,
            onClick: () => void handleMove(file.id, f.id),
          });
        }
      }

      items.push({
        id: 'inactivate',
        label: 'Inactivar',
        icon: <MenuIconBan />,
        onClick: () => openInactivateConfirm(file),
        variant: 'danger',
        dividerBefore: true,
      });
    }

    return items;
  };

  const actionButtonsBlock = (file: FileItem, tieneEnlacePublico: boolean) => {
    const esActivo = file.activo !== false;
    if (!readOnly && !esActivo && showAdminFileControls) {
      return (
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleRecover(file.id)}
            className="btn-secondary text-xs sm:text-sm py-2 px-3 border-teal-600 text-teal-800 hover:bg-teal-50 shrink-0"
          >
            Recuperar archivo
          </button>
        </div>
      );
    }
    return (
    <div className="flex gap-2 flex-wrap">
      <button
        onClick={() => handleDownload(file.id, file.nombre)}
        type="button"
        disabled={!esActivo}
        className="btn-primary text-xs sm:text-sm py-2 shrink-0 flex-1 min-w-[100px] disabled:opacity-40 disabled:pointer-events-none"
        title={!esActivo ? 'Recuperá el archivo para descargarlo' : undefined}
      >
        Descargar
      </button>
      <button
        onClick={() => setPreviewFile(file)}
        type="button"
        disabled={!esActivo}
        className="btn-icon shrink-0 text-sky-700 hover:bg-sky-50 disabled:opacity-40 disabled:pointer-events-none"
        title={!esActivo ? 'Recuperá el archivo para previsualizarlo' : 'Previsualizar'}
      >
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
          />
        </svg>
      </button>
      {!readOnly && esActivo && (
        <>
          {!tieneEnlacePublico && (
            <button
              onClick={() => {
                setSelectedFile({ id: file.id, nombre: file.nombre });
                setShowLinkModal(true);
              }}
              className="btn-icon shrink-0"
              title="Compartir al público"
              type="button"
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                />
              </svg>
            </button>
          )}
          <button
            onClick={() => openRenameEditor(file)}
            className="btn-icon shrink-0"
            title="Renombrar"
            type="button"
          >
            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={() => setVigenciaEditFile(file)}
            className="btn-icon shrink-0 text-indigo-700 hover:bg-indigo-50"
            title="Editar permanencia"
            type="button"
          >
            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </button>
          <button
            onClick={() => openInactivateConfirm(file)}
            className="btn-icon text-amber-700 hover:bg-amber-50 shrink-0"
            title="Inactivar"
            type="button"
          >
            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </button>
        </>
      )}
    </div>
    );
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) {
      return (
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-green-100 flex items-center justify-center">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      );
    } else if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text')) {
      return (
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-red-100 flex items-center justify-center">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        </div>
      );
    } else if (mimeType.startsWith('video/')) {
      return (
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-purple-100 flex items-center justify-center">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </div>
      );
    } else if (mimeType.startsWith('audio/')) {
      return (
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-yellow-100 flex items-center justify-center">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
        </div>
      );
    } else {
      return (
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-gray-100 flex items-center justify-center">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
      );
    }
  };


  if (layout === 'table') {
    const linkModal = showLinkModal && selectedFile ? (
      <CreateLinkModal
        isOpen={showLinkModal}
        onClose={() => {
          setShowLinkModal(false);
          setSelectedFile(null);
        }}
        onSuccess={() => {
          void loadFilesAndLinks();
          setShowLinkModal(false);
          setSelectedFile(null);
        }}
        fileId={selectedFile.id}
        fileName={selectedFile.nombre}
      />
    ) : null;

    return (
      <>
        {adminFilterBar}
        {paginationBar}
        <DriveExplorerList
          childFolders={childFolders}
          files={paginatedFiles}
          allFolders={allFolders}
          currentFolderId={folderId ?? null}
          rootLabel={rootLabel}
          readOnly={readOnly}
          bypassOwnerRestriction={puedeMoverEntrePropietarios}
          searchQuery={searchQuery}
          editingFile={editingFile}
          renameBase={renameBase}
          renameExtensionDisplay={renameExtensionDisplay}
          linksByFile={linksByFile}
          onEnterFolder={onEnterFolder}
          onRenameBaseChange={setRenameBase}
          onRenameSave={handleRename}
          onRenameCancel={closeRenameEditor}
          getFileMenuItems={buildFileMenuItems}
          renderFolderActions={(folder) => (
            <>
              <button
                type="button"
                className="btn-icon shrink-0 text-[#1a73e8] hover:bg-[#e8f0fe]"
                title="Abrir carpeta"
                onClick={(e) => {
                  e.stopPropagation();
                  onEnterFolder?.(folder.id);
                }}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              {folderActionButtons(folder)}
            </>
          )}
          onFileRowDoubleClick={(file) => setPreviewFile(file)}
          onMoveFile={handleMove}
        />
        {linkModal}
        {vigenciaEditFile && (
          <EditFileVigenciaModal
            file={vigenciaEditFile}
            isOpen
            onClose={() => setVigenciaEditFile(null)}
            onSaved={() => void loadFilesAndLinks()}
          />
        )}
        <FilePreviewModal
          file={previewFile}
          isOpen={previewFile != null}
          onClose={() => setPreviewFile(null)}
        />
      </>
    );
  }

  const containerClassName = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4';

  return (
    <>
      {adminFilterBar}
      {canDragDrop && paginatedFiles.length > 0 && (
        <p className="drive-dnd-hint hidden sm:block mb-2 px-1">
          Arrastrá un archivo sobre una carpeta para moverlo
        </p>
      )}
      {paginationBar}
      <div className={containerClassName}>
        {childFolders.map((folder) => (
          <div
            key={`folder-${folder.id}`}
            className={`file-card flex flex-col drive-folder-drop${folderDropClass(folder)}`}
            {...folderDropHandlers(folder)}
          >
            <div className="flex items-start gap-3 sm:gap-4 mb-3 sm:mb-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-red-100 flex items-center justify-center shrink-0 shadow-sm">
                <FolderIconSvg />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p
                    className="font-semibold text-stormy-dark-blue text-base sm:text-lg break-words line-clamp-2 flex-1 min-w-0"
                    title={folder.nombre}
                  >
                    {folder.nombre}
                  </p>
                  <ResponsableBadge nombre={responsableDeFolder(folder)} />
                </div>
                <p className="text-xs text-stormy-blue-grey mt-1">
                  Carpeta · {formatExplorerDate(folder.createdAt)}
                </p>
                {folder.esCompartida ? (
                  <p className="text-[11px] text-teal-800 mt-1 font-medium">Compartida contigo</p>
                ) : null}
              </div>
            </div>
            <div className="flex gap-2 mt-auto">
              <button
                type="button"
                className="btn-primary flex-1 py-3 text-sm sm:text-base font-semibold"
                onClick={() => onEnterFolder?.(folder.id)}
              >
                Abrir carpeta
              </button>
              {folderActionButtons(folder)}
            </div>
          </div>
        ))}
        {paginatedFiles.map((file) => {
          const enlacesArchivo = linksByFile[file.id] ?? [];
          const tieneEnlacePublico = enlacesArchivo.length > 0;
          const urlMostrada = tieneEnlacePublico ? enlacesArchivo[0].url : '';
          const esActivo = file.activo !== false;

          return (
          <div
            key={file.id}
            className={`file-card${fileDragClass(file.id, esActivo)}`}
            {...fileDragHandlers(file, esActivo)}
          >
            {editingFile?.id === file.id ? (
              <div>
                <p className="text-xs text-stormy-blue-grey mb-2">
                  Solo puedes cambiar el nombre; la extensión no es editable.
                </p>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <input
                    type="text"
                    value={renameBase}
                    onChange={(e) => setRenameBase(e.target.value)}
                    className="input-field flex-1 min-w-0 text-sm sm:text-base"
                    autoFocus
                    aria-label="Nuevo nombre del archivo (sin extensión)"
                  />
                  {renameExtensionDisplay ? (
                    <span className="text-sm font-mono font-medium text-stormy-dark-blue shrink-0 select-none">
                      {renameExtensionDisplay}
                    </span>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => handleRename(file.id)} className="btn-primary text-xs sm:text-sm flex-1 py-2">
                    Guardar
                  </button>
                  <button type="button" onClick={closeRenameEditor} className="btn-secondary text-xs sm:text-sm flex-1 py-2">
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-3 sm:gap-4 mb-3 sm:mb-4">
                  <div className="shrink-0">{getFileIcon(file.mimeType)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-stormy-dark-blue truncate text-base sm:text-lg flex flex-wrap items-center gap-2 flex-1 min-w-0">
                        <span className="truncate">{file.nombre}</span>
                        {!esActivo && (
                          <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                            Inactivo
                          </span>
                        )}
                      </h3>
                      <ResponsableBadge nombre={responsableDeArchivo(file)} />
                    </div>
                    <p className="text-xs sm:text-sm text-stormy-blue-grey mb-1">{formatSize(file.tamaño)}</p>
                    <p className="text-xs text-stormy-blue-grey truncate" title={file.mimeType}>
                      {file.mimeType}
                    </p>
                  </div>
                </div>
                {actionButtonsBlock(file, tieneEnlacePublico)}

                {!readOnly && tieneEnlacePublico && esActivo && (
                  <div className="mt-3 rounded-lg border border-stormy-link/30 bg-stormy-pale-blue/30 p-3">
                    <p className="text-xs font-semibold text-stormy-dark-blue mb-2 flex items-center gap-1.5">
                      <svg className="w-4 h-4 shrink-0 text-stormy-link" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                      </svg>
                      Link público:
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2 mb-3">
                      <input
                        type="text"
                        readOnly
                        value={urlMostrada}
                        className="input-field flex-1 text-xs bg-white font-mono min-w-0"
                        onClick={(e) => (e.target as HTMLInputElement).select()}
                      />
                      <button
                        type="button"
                        onClick={() => copyPublicUrl(urlMostrada)}
                        className="btn-primary px-3 py-2 text-xs sm:text-sm flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                      >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        Copiar
                      </button>
                    </div>
                    {enlacesArchivo.length > 1 && (
                      <p className="text-xs text-stormy-blue-grey mb-2">
                        Hay {enlacesArchivo.length} enlaces activos; se muestra el primero. Cancelar quitará todos los
                        enlaces públicos activos de este archivo.
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile({ id: file.id, nombre: file.nombre });
                          setShowLinkModal(true);
                        }}
                        className="btn-secondary text-xs sm:text-sm py-2 px-3 flex items-center gap-2"
                      >
                        <svg className="w-4 h-4 shrink-0 text-stormy-link" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                        </svg>
                        Compartir al público
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevokePublicLinks(file.id)}
                        className="flex items-center gap-2 text-xs sm:text-sm py-2 px-3 rounded-xl border border-teal-600 bg-teal-600 text-white hover:bg-teal-700"
                        title="Cancelar link público"
                      >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l18.759 18.759M21 21l-9.759-9.759"
                          />
                        </svg>
                        Cancelar link público
                      </button>
                    </div>
                  </div>
                )}
                
                {!readOnly && folders.length > 0 && esActivo && (
                  <select
                    onChange={(e) => handleMove(file.id, e.target.value || null)}
                    className="input-field text-xs sm:text-sm mt-2 w-full"
                    defaultValue=""
                  >
                    <option value="">Mover a...</option>
                    <option value="">Raíz</option>
                    {folders.map(f => (
                      <option key={f.id} value={f.id}>{f.nombre}</option>
                    ))}
                  </select>
                )}
              </>
            )}
          </div>
          );
        })}
      </div>

      {showLinkModal && selectedFile && (
        <CreateLinkModal
          isOpen={showLinkModal}
          onClose={() => {
            setShowLinkModal(false);
            setSelectedFile(null);
          }}
          onSuccess={() => {
            void loadFilesAndLinks();
            setShowLinkModal(false);
            setSelectedFile(null);
          }}
          fileId={selectedFile.id}
          fileName={selectedFile.nombre}
        />
      )}
      {vigenciaEditFile && (
        <EditFileVigenciaModal
          file={vigenciaEditFile}
          isOpen
          onClose={() => setVigenciaEditFile(null)}
          onSaved={() => void loadFilesAndLinks()}
        />
      )}
      <FilePreviewModal
        file={previewFile}
        isOpen={previewFile != null}
        onClose={() => setPreviewFile(null)}
      />
    </>
  );
};


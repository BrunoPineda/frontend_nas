import { useEffect, useState } from 'react';
import { listFiles, deleteFile, downloadFile, renameFile, moveFile, FileItem } from '../../services/api/files.api';
import { CreateLinkModal } from '../links/CreateLinkModal';
import toast from 'react-hot-toast';

interface FileListProps {
  folderId?: string | null;
  onFileDeleted?: () => void;
  folders?: Array<{ id: string; nombre: string }>;
  /** Carpeta de otro usuario (compartida): oculta acciones de escritura */
  readOnly?: boolean;
}

export const FileList = ({ folderId, onFileDeleted, folders = [], readOnly = false }: FileListProps) => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<{ id: string; nombre: string } | null>(null);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [editingFile, setEditingFile] = useState<{ id: string; nombre: string } | null>(null);
  const [newName, setNewName] = useState('');

  const loadFiles = async () => {
    try {
      setLoading(true);
      const response = await listFiles(folderId);
      setFiles(response.data);
    } catch (error: any) {
      toast.error('Error al cargar archivos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, [folderId]);

  const handleDelete = async (fileId: string) => {
    const confirmed = window.confirm('¿Estás seguro de eliminar este archivo?');
    if (!confirmed) {
      toast('Operación cancelada');
      return;
    }

    try {
      await deleteFile(fileId);
      toast.success('Archivo eliminado correctamente');
      loadFiles();
      onFileDeleted?.();
    } catch (error: any) {
      toast.error('Error al eliminar archivo');
    }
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
    if (!newName.trim()) {
      toast.error('El nombre es requerido');
      return;
    }

    try {
      await renameFile(fileId, newName.trim());
      toast.success('Archivo renombrado');
      setEditingFile(null);
      setNewName('');
      loadFiles();
    } catch (error: any) {
      toast.error('Error al renombrar archivo');
    }
  };

  const handleMove = async (fileId: string, idCarpeta: string | null) => {
    try {
      await moveFile(fileId, idCarpeta);
      toast.success('Archivo movido');
      loadFiles();
      onFileDeleted?.();
    } catch (error: any) {
      toast.error('Error al mover archivo');
    }
  };

  const formatSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <div className="text-center py-8 text-stormy-dark-blue font-medium">
        Cargando archivos...
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="text-center py-8 text-stormy-blue-grey">
        No hay archivos disponibles
      </div>
    );
  }

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) {
      return (
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-blue-100 flex items-center justify-center">
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {files.map((file) => (
          <div key={file.id} className="file-card">
            {editingFile?.id === file.id ? (
              <div>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="input-field mb-3 text-sm sm:text-base"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button onClick={() => handleRename(file.id)} className="btn-primary text-xs sm:text-sm flex-1 py-2">
                    Guardar
                  </button>
                  <button onClick={() => setEditingFile(null)} className="btn-secondary text-xs sm:text-sm flex-1 py-2">
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-3 sm:gap-4 mb-3 sm:mb-4">
                  <div className="shrink-0">
                    {getFileIcon(file.mimeType)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-stormy-dark-blue mb-1 truncate text-base sm:text-lg">
                      {file.nombre}
                    </h3>
                    <p className="text-xs sm:text-sm text-stormy-blue-grey mb-1">{formatSize(file.tamaño)}</p>
                    <p className="text-xs text-stormy-blue-grey truncate" title={file.mimeType}>{file.mimeType}</p>
                  </div>
                </div>
                
                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={() => handleDownload(file.id, file.nombre)}
                    className="flex-1 min-w-[100px] btn-primary text-xs sm:text-sm py-2"
                  >
                    Descargar
                  </button>
                  {!readOnly && (
                    <>
                  <button
                    onClick={() => {
                      setSelectedFile({ id: file.id, nombre: file.nombre });
                      setShowLinkModal(true);
                    }}
                    className="btn-icon shrink-0"
                    title="Generar enlace"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                  </button>
                  <button
                    onClick={() => {
                      setEditingFile({ id: file.id, nombre: file.nombre });
                      setNewName(file.nombre);
                    }}
                    className="btn-icon shrink-0"
                    title="Renombrar"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDelete(file.id)}
                    className="btn-icon text-red-500 hover:bg-red-50 shrink-0"
                    title="Eliminar"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                    </>
                  )}
                </div>
                
                {!readOnly && folders.length > 0 && (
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
        ))}
      </div>

      {showLinkModal && selectedFile && (
        <CreateLinkModal
          isOpen={showLinkModal}
          onClose={() => {
            setShowLinkModal(false);
            setSelectedFile(null);
          }}
          onSuccess={() => {
            setShowLinkModal(false);
            setSelectedFile(null);
          }}
          fileId={selectedFile.id}
          fileName={selectedFile.nombre}
        />
      )}
    </>
  );
};


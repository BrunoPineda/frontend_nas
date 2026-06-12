import api from '../http/axios.config';

export interface FileUploadResponse {
  success: boolean;
  data: {
    id: string;
    nombre: string;
    tamaño: number;
    mimeType: string;
  };
}

export interface FileItem {
  id: string;
  nombre: string;
  tamaño: number;
  mimeType: string;
  createdAt: string;
  folderId: string | null;
  /** Usuario propietario del archivo (úntil en vistas compartidas). */
  idUsuario?: string;
  /** Nombre completo registrado para el usuario responsable. */
  usuarioResponsableNombre?: string;
  /** Unidades NAS (CO_CATEGORIA) donde está almacenado el archivo. */
  categoriasNas?: string[];
  /** Si es false, el archivo está inactivado (baja lógica). */
  activo?: boolean;
  esPermanente?: boolean;
  fechaInicioVigencia?: string | null;
  fechaFinVigencia?: string | null;
}

export type UploadVigenciaOptions = {
  permanente: boolean;
  fechaInicio?: string;
  fechaFin?: string;
};

export const uploadFile = async (
  file: File,
  folderId?: string | null,
  areaDestino?: string | null,
  vigencia?: UploadVigenciaOptions
): Promise<FileUploadResponse> => {
  const formData = new FormData();
  formData.append('file', file);
  if (folderId) {
    formData.append('folderId', folderId);
  }
  if (areaDestino != null && String(areaDestino).trim().length > 0) {
    formData.append('areaDestino', String(areaDestino).trim());
  }
  const esPermanente = vigencia?.permanente !== false;
  formData.append('vigenciaPermanente', esPermanente ? 'true' : 'false');
  if (!esPermanente && vigencia) {
    if (vigencia.fechaInicio?.trim()) {
      formData.append('vigenciaInicio', vigencia.fechaInicio.trim());
    }
    if (vigencia.fechaFin?.trim()) {
      formData.append('vigenciaFin', vigencia.fechaFin.trim());
    }
  }

  const response = await api.post('/files', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });

  return response.data;
};

export interface UploadLimitsDto {
  maxFileSizeBytes: number;
  maxBulkUploadFiles: number;
}

export const getUploadLimits = async (): Promise<{ success: boolean; data: UploadLimitsDto }> => {
  const response = await api.get('/files/upload-limits');
  return response.data;
};

export type StorageMimeBucket = 'documents' | 'images' | 'videos' | 'audio' | 'other';

export type StorageBreakdownItem = {
  tipo: StorageMimeBucket;
  cantidad: number;
  bytes: number;
};

export type UserStorageSummary = {
  totalFiles: number;
  totalBytes: number;
  limitBytes: number;
  porTipo: StorageBreakdownItem[];
};

export const getStorageSummary = async (): Promise<{ success: boolean; data: UserStorageSummary }> => {
  const response = await api.get('/files/storage-summary');
  return response.data;
};

export type ArchivosVigenciaFiltro =
  | 'activos'
  | 'inactivos'
  | 'todos'
  | 'permanentes'
  | 'temporales';

export const listFiles = async (
  folderId?: string | null,
  options?: { vigencia?: ArchivosVigenciaFiltro }
): Promise<{ success: boolean; data: FileItem[] }> => {
  const params: Record<string, string> = {};
  // null = raíz (archivos sin carpeta: propios + misma unidad). Sin parámetro = todos (estadísticas).
  if (folderId !== undefined) {
    params.folderId = folderId ?? '';
  }
  const vig = options?.vigencia;
  if (vig && vig !== 'activos') {
    params.vigencia = vig;
  }
  const response = await api.get('/files', { params });
  return response.data;
};

export const downloadFile = async (fileId: string) => {
  const response = await api.get(`/files/${fileId}/download`, {
    responseType: 'blob'
  });
  return response.data;
};

/** Inactiva el archivo (baja lógica; el NAS físico no se borra). */
export const inactivateFile = async (fileId: string) => {
  const response = await api.delete(`/files/${fileId}`);
  return response.data;
};

/** @deprecated usar inactivateFile */
export const deleteFile = inactivateFile;

export const recoverFile = async (fileId: string) => {
  const response = await api.put(`/files/${fileId}/reactivar`);
  return response.data;
};

export const renameFile = async (fileId: string, nombre: string) => {
  const response = await api.put(`/files/${fileId}/rename`, { nombre });
  return response.data;
};

export const moveFile = async (fileId: string, idCarpeta: string | null) => {
  const response = await api.put(`/files/${fileId}/move`, { idCarpeta });
  return response.data;
};

export const updateFileVigencia = async (fileId: string, vigencia: UploadVigenciaOptions) => {
  const response = await api.put(`/files/${fileId}/vigencia`, {
    vigenciaPermanente: vigencia.permanente ? 'true' : 'false',
    vigenciaInicio: vigencia.permanente ? undefined : vigencia.fechaInicio,
    vigenciaFin: vigencia.permanente ? undefined : vigencia.fechaFin,
  });
  return response.data;
};


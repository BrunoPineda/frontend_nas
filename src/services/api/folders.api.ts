import api from '../http/axios.config';

export interface FolderItem {
  id: string;
  nombre: string;
  idPadre: string | null;
  esCompartida: boolean;
  esPublica: boolean;
  createdAt: string;
  /** Propietario de la carpeta (visible en vistas de categoría/admin). */
  idUsuario?: string;
  /** Nombre completo del usuario responsable. */
  usuarioResponsableNombre?: string;
  /** false si la carpeta fue inactivada (baja lógica). */
  activo?: boolean;
}

export interface CreateFolderRequest {
  nombre: string;
  idPadre?: string | null;
}

export const createFolder = async (data: CreateFolderRequest): Promise<{ success: boolean; data: FolderItem }> => {
  const response = await api.post('/folders', data);
  return response.data;
};

export const listFolders = async (
  idPadre?: string | null,
  tree?: boolean,
  sharedRoot?: string
): Promise<{ success: boolean; data: FolderItem[] }> => {
  const params: Record<string, string> = {};
  if (idPadre !== undefined) params.idPadre = idPadre || '';
  if (tree) params.tree = 'true';
  if (sharedRoot) params.sharedRoot = sharedRoot;
  const response = await api.get('/folders', { params });
  return response.data;
};

export const listSharedFolders = async (): Promise<{ success: boolean; data: FolderItem[] }> => {
  const response = await api.get('/folders/shared');
  return response.data;
};

export const renameFolder = async (id: string, nombre: string): Promise<{ success: boolean; data: FolderItem }> => {
  const response = await api.put(`/folders/${id}/rename`, { nombre });
  return response.data;
};

export const moveFolder = async (id: string, idPadre: string | null): Promise<{ success: boolean; data: FolderItem }> => {
  const response = await api.put(`/folders/${id}/move`, { idPadre });
  return response.data;
};

export const inactivateFolder = async (id: string): Promise<{ success: boolean; message?: string }> => {
  const response = await api.delete(`/folders/${id}`);
  return response.data;
};

export const recoverFolder = async (id: string): Promise<{ success: boolean; message?: string }> => {
  const response = await api.put(`/folders/${id}/reactivar`);
  return response.data;
};

/** @deprecated usar inactivateFolder */
export const deleteFolder = async (id: string, forzar?: boolean): Promise<{ success: boolean }> => {
  void forzar;
  return inactivateFolder(id);
};

export const shareFolder = async (id: string, idUsuario: string, permiso: 'READ' | 'WRITE' | 'ADMIN' = 'READ'): Promise<{ success: boolean }> => {
  const response = await api.post(`/folders/${id}/share`, { idUsuario, permiso });
  return response.data;
};

export const unshareFolder = async (id: string, userId: string): Promise<{ success: boolean }> => {
  const response = await api.delete(`/folders/${id}/share/${userId}`);
  return response.data;
};

/** Reglas efectivas aplicadas en la ubicación actual de subida (herencia incluida). */
export interface EffectiveUploadPolicyDto {
  inheritsOnly: boolean;
  allowPhotos: boolean;
  allowVideos: boolean;
  allowDocuments: boolean;
  allowOthers: boolean;
  allowMultiple: boolean;
  maxMbPerFile: number | null;
  extensionsCsv: string;
}

export const getEffectiveUploadPolicy = async (
  folderId?: string | null
): Promise<{ success: boolean; data: EffectiveUploadPolicyDto }> => {
  const params: Record<string, string> = {};
  if (folderId) params.folderId = folderId;
  const response = await api.get<{ success: boolean; data: EffectiveUploadPolicyDto }>(
    '/folders/upload-policy/effective',
    { params }
  );
  return response.data;
};

export interface UploadPolicySettingsDto {
  configured: boolean;
  scopeFolderId: string | null;
  allowPhotos: boolean;
  allowVideos: boolean;
  allowDocuments: boolean;
  allowOthers: boolean;
  allowMultiple: boolean;
  maxMbPerFile: number | null;
  extensionsCsv: string;
  exemptionsUserIds: string[];
}

export const getUploadPolicySettings = async (
  browseFolderId: string | null,
  scopeFolderId: string | null | '__root__'
): Promise<{ success: boolean; data: UploadPolicySettingsDto }> => {
  const params: Record<string, string> = {};
  if (browseFolderId) params.browseFolderId = browseFolderId;
  params.scopeFolderId = scopeFolderId === null ? '__root__' : scopeFolderId;
  const response = await api.get<{ success: boolean; data: UploadPolicySettingsDto }>(
    '/folders/upload-policy/settings',
    { params }
  );
  return response.data;
};

export const saveUploadPolicy = async (body: {
  browseFolderId: string | null;
  scopeFolderId: string | null | '__root__';
  allowPhotos: boolean;
  allowVideos: boolean;
  allowDocuments: boolean;
  allowOthers: boolean;
  allowMultiple: boolean;
  maxMbPerFile: number | null;
  extensionsCsv: string;
  exemptionsUserIds: string[];
}): Promise<{ success: boolean; message?: string }> => {
  const response = await api.put<{ success: boolean; message?: string }>('/folders/upload-policy', {
    ...body,
    scopeFolderId: body.scopeFolderId === null ? '__root__' : body.scopeFolderId,
  });
  return response.data;
};

export const deleteUploadPolicyScope = async (
  browseFolderId: string | null,
  scopeFolderId: string | null | '__root__'
): Promise<{ success: boolean; message?: string }> => {
  const params: Record<string, string> = {};
  if (browseFolderId) params.browseFolderId = browseFolderId;
  params.scopeFolderId = scopeFolderId === null ? '__root__' : scopeFolderId || '__root__';
  const response = await api.delete<{ success: boolean; message?: string }>('/folders/upload-policy', {
    params,
  });
  return response.data;
};


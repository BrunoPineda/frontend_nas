import api from '../http/axios.config';

export interface FolderItem {
  id: string;
  nombre: string;
  idPadre: string | null;
  esCompartida: boolean;
  esPublica: boolean;
  createdAt: string;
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

export const deleteFolder = async (id: string, forzar?: boolean): Promise<{ success: boolean }> => {
  const params = forzar ? { forzar: 'true' } : {};
  const response = await api.delete(`/folders/${id}`, { params });
  return response.data;
};

export const shareFolder = async (id: string, idUsuario: string, permiso: 'READ' | 'WRITE' | 'ADMIN' = 'READ'): Promise<{ success: boolean }> => {
  const response = await api.post(`/folders/${id}/share`, { idUsuario, permiso });
  return response.data;
};

export const unshareFolder = async (id: string, userId: string): Promise<{ success: boolean }> => {
  const response = await api.delete(`/folders/${id}/share/${userId}`);
  return response.data;
};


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
}

export const uploadFile = async (
  file: File,
  folderId?: string | null
): Promise<FileUploadResponse> => {
  const formData = new FormData();
  formData.append('file', file);
  if (folderId) {
    formData.append('folderId', folderId);
  }

  const response = await api.post('/files', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });

  return response.data;
};

export const listFiles = async (folderId?: string | null): Promise<{ success: boolean; data: FileItem[] }> => {
  const params = folderId ? { folderId } : {};
  const response = await api.get('/files', { params });
  return response.data;
};

export const downloadFile = async (fileId: string) => {
  const response = await api.get(`/files/${fileId}/download`, {
    responseType: 'blob'
  });
  return response.data;
};

export const deleteFile = async (fileId: string) => {
  const response = await api.delete(`/files/${fileId}`);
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


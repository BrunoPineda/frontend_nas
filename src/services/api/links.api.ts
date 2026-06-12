import api from '../http/axios.config';

export interface LinkItem {
  id: string;
  fileId: string;
  token: string;
  esTemporal: boolean;
  fechaExpiracion: string | null;
  maxVisitas: number | null;
  visitasActuales: number;
  fechaUltimaVisita: string | null;
  activo: boolean;
  url: string;
  estaExpirado: boolean;
}

export interface CreateLinkRequest {
  fileId: string;
  tipo: 'permanent' | 'temporary';
  expiresAt?: string;
  maxVisits?: number;
}

export const createLink = async (data: CreateLinkRequest): Promise<{ success: boolean; data: LinkItem }> => {
  const response = await api.post('/links', data);
  return response.data;
};

export const listLinks = async (): Promise<{ success: boolean; data: LinkItem[] }> => {
  const response = await api.get('/links/my');
  return response.data;
};

export const listLinksByFile = async (fileId: string): Promise<{ success: boolean; data: LinkItem[] }> => {
  const response = await api.get('/links/my');
  const allLinks: LinkItem[] = response.data?.data || [];
  return {
    success: true,
    data: allLinks.filter((l) => l.fileId === fileId && l.activo && !l.estaExpirado)
  };
};

export const revokeLink = async (id: string): Promise<{ success: boolean }> => {
  const response = await api.delete(`/links/${id}`);
  return response.data;
};

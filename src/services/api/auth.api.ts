import api from '../http/axios.config';

export interface LoginRequest {
  /** DNI / número de documento (codUsuario Intranet). */
  documento: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  data: {
    token: string;
    refreshToken: string;
    user: {
      id: string;
      nombre: string;
      email: string;
      rol: string;
      rolDisplay?: string;
      categorias: { id: string; codigo: string; descripcion: string }[];
    };
  };
}

export interface SyncExternalUserRequest {
  /** SSO intranet: DNI cifrado desde ConectaJuntos. */
  dniEncrypted?: string;
  /** Solo header X-NAS-SSO-Flag; no se envía en el body. */
  ssoFlag?: string;
  /** Modo legacy o login directo. */
  dni?: string;
  /** Requerido solo en modo legacy (sin BDJUNTOS). */
  username?: string;
  email?: string;
  nombre?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  telefono?: string;
  rolNombreExterno?: string;
}

export interface SyncExternalUserResponse {
  success: boolean;
  data: {
    token: string;
    refreshToken: string;
    created: boolean;
    user: {
      id: string;
      nombre: string;
      email: string;
      rol: string;
      rolDisplay?: string;
      dni: string;
      categorias: { id: string; codigo: string; descripcion: string }[];
    };
  };
}

export const login = async (credentials: LoginRequest): Promise<LoginResponse> => {
  const response = await api.post('/auth/login', credentials);
  return response.data;
};

export const syncExternalUser = async (
  payload: SyncExternalUserRequest
): Promise<SyncExternalUserResponse> => {
  const { ssoFlag, ...body } = payload;
  const headers =
    ssoFlag != null ? { 'X-NAS-SSO-Flag': ssoFlag } : undefined;
  const response = await api.post('/auth/sync-external-user', body, { headers });
  return response.data;
};

export const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
};

export const refreshSession = async (): Promise<{ token: string; refreshToken: string }> => {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) {
    throw new Error('No hay refresh token');
  }
  const response = await api.post('/auth/refresh', { refreshToken });
  return response.data.data;
};

export const getMyPermissions = async (): Promise<{ success: boolean; data: string[] }> => {
  const response = await api.get('/auth/my-permissions');
  return response.data;
};

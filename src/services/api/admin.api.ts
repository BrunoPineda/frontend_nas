import axiosInstance from '../http/axios.config';

export interface Categoria {
  id: string;
  codigo: string;
  descripcion: string;
  createdAt?: string;
  activa?: boolean;
  usuariosAsignados?: number;
  archivosAsignados?: number;
}

export interface User {
  id: string;
  codUsuario?: string;
  origenIntranet?: boolean;
  tienePerfilNas?: boolean;
  nombre: string;
  email: string;
  idRol: string | null;
  rolNombre: string | null;
  activo: boolean;
  /** Modo privado: el contenido no es visible para otros por categoría; solo enlaces públicos. */
  esPrivado: boolean;
  limiteAlmacenamientoBytes: number;
  maxTamanoArchivoBytes: number;
  createdAt: string;
  lastLoginAt: string | null;
  categorias: { id: string; codigo: string; descripcion: string }[];
  numeroDocumento: string;
}

export interface Role {
  id: string;
  /** Código interno DB_NAS (NAS_UA). Solo lógica; en UI usar nombreIntranet. */
  nombre: string;
  /** COD ConectaJuntos (1072–1080). */
  codIntranet?: number | null;
  /** vNombre en BDJUNTOS: "00 UA - NAS". */
  nombreConecta?: string | null;
  /** Etiqueta visible: "1077 — 00 UA - NAS". */
  nombreIntranet?: string;
  /** vDescripcion en BDJUNTOS. */
  descripcion: string | null;
  esSistema: boolean;
  permisos: Permission[];
}

export interface RoleCategoryMatrixData {
  roles: Array<{
    id: string;
    nombre: string;
    codIntranet?: number | null;
    nombreConecta?: string | null;
    nombreIntranet?: string;
    descripcion: string | null;
    esSistema: boolean;
  }>;
  categorias: Categoria[];
  assignments: Record<string, string[]>;
}

export interface Permission {
  id: string;
  nombre: string;
  descripcion: string | null;
}

/** 1 GiB en bytes (coincide con backend) */
export const MIN_USER_STORAGE_BYTES = 1073741824;
/** 50 GiB en bytes */
export const MAX_USER_STORAGE_BYTES = 53687091200;

export interface CreateUserRequest {
  nombre: string;
  email: string;
  password: string;
  idRol: string | null;
  limiteAlmacenamientoBytes?: number;
  maxTamanoArchivoBytes?: number;
  /** Obligatorio si el rol no es ADMIN */
  idCategorias?: string[];
  /** Solo lectura cruzada entre usuarios de la misma categoría; solo enlaces públicos. Por defecto false. */
  esPrivado?: boolean;
  numeroDocumento: string;
}

export interface UpdateUserRequest {
  nombre?: string;
  email?: string;
  password?: string;
  idRol?: string | null;
  activo?: boolean;
  limiteAlmacenamientoBytes?: number;
  maxTamanoArchivoBytes?: number;
  idCategorias?: string[];
  esPrivado?: boolean;
  numeroDocumento?: string;
}

export interface CreateRoleRequest {
  nombre: string;
  descripcion?: string;
  permisos?: string[];
}

export interface PaginatedUsersResponse {
  success: boolean;
  data: {
    items: User[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    origenIntranet?: boolean;
  };
}

// Usuarios
export const listUsers = async (params?: {
  page?: number;
  limit?: number;
  nombre?: string;
  numeroDocumento?: string;
  email?: string;
}) => {
  const response = await axiosInstance.get<PaginatedUsersResponse>('/admin/users', { params });
  return response.data;
};

export const createUser = async (data: CreateUserRequest) => {
  const response = await axiosInstance.post<{ success: boolean; data: User }>('/admin/users', data);
  return response.data;
};

export const updateUser = async (id: string, data: UpdateUserRequest) => {
  const response = await axiosInstance.put<{ success: boolean; data: User }>(`/admin/users/${id}`, data);
  return response.data;
};

export const deactivateUser = async (id: string) => {
  const response = await axiosInstance.put<{ success: boolean; data: User }>(`/admin/users/${id}`, { activo: false });
  return response.data;
};

export const activateUser = async (id: string) => {
  const response = await axiosInstance.put<{ success: boolean; data: User }>(`/admin/users/${id}`, { activo: true });
  return response.data;
};

// Categorías
export const listCategories = async () => {
  const response = await axiosInstance.get<{ success: boolean; data: Categoria[] }>('/admin/categories');
  return response.data;
};

export const createCategory = async (codigo: string, descripcion: string) => {
  const response = await axiosInstance.post<{ success: boolean; data: Categoria }>('/admin/categories', {
    codigo,
    descripcion,
  });
  return response.data;
};

export const listCategoriesManage = async (incluirInactivas = true) => {
  const response = await axiosInstance.get<{ success: boolean; data: Categoria[] }>('/admin/categories', {
    params: { manage: 'true', incluirInactivas: incluirInactivas ? 'true' : 'false' },
  });
  return response.data;
};

export const updateCategory = async (id: string, descripcion: string) => {
  const response = await axiosInstance.put<{ success: boolean; data: Categoria }>(`/admin/categories/${id}`, {
    descripcion,
  });
  return response.data;
};

export const inactivateCategory = async (id: string) => {
  const response = await axiosInstance.put<{ success: boolean; message: string }>(
    `/admin/categories/${id}/inactivar`
  );
  return response.data;
};

export const reactivateCategory = async (id: string) => {
  const response = await axiosInstance.put<{ success: boolean; message: string }>(
    `/admin/categories/${id}/reactivar`
  );
  return response.data;
};

// Roles
export const listRoles = async () => {
  const response = await axiosInstance.get<{ success: boolean; data: Role[] }>('/admin/roles');
  return response.data;
};

export const createRole = async (data: CreateRoleRequest) => {
  const response = await axiosInstance.post<{ success: boolean; data: Role }>('/admin/roles', data);
  return response.data;
};

export const updateRolePermissions = async (id: string, permisos: string[]) => {
  const response = await axiosInstance.put<{ success: boolean; message: string }>(`/admin/roles/${id}/permissions`, { permisos });
  return response.data;
};

export const getRoleCategoryMatrix = async () => {
  const response = await axiosInstance.get<{ success: boolean; data: RoleCategoryMatrixData }>(
    '/admin/roles/category-matrix'
  );
  return response.data;
};

export const updateRoleCategoryMatrix = async (assignments: Record<string, string[]>) => {
  const response = await axiosInstance.put<{ success: boolean; message: string }>(
    '/admin/roles/category-matrix',
    { assignments }
  );
  return response.data;
};

// Permisos
export const listPermissions = async () => {
  const response = await axiosInstance.get<{ success: boolean; data: Permission[] }>('/admin/permissions');
  return response.data;
};

// Auditoría de archivos (requiere permiso admin.view_file_audit; rol ADMIN lo incluye)
export interface FileAuditLogItem {
  idAuditoria: string;
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioEmail: string | null;
  tipoAccion: string;
  idArchivo: string | null;
  idCarpeta: string | null;
  detalle: string | null;
  ip: string | null;
  fechaRegistro: string;
}

export const listFileAuditLogs = async (params: {
  page?: number;
  limit?: number;
  accion?: string;
  buscar?: string;
}) => {
  const response = await axiosInstance.get<{
    success: boolean;
    data: FileAuditLogItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>('/admin/audit/files', { params });
  return response.data;
};

/** Exportación Excel (.xlsx). Respeta los mismos filtros que la tabla. */
export const exportAuditFilesXlsxBlob = async (params?: {
  accion?: string;
  buscar?: string;
}) => {
  return axiosInstance.get<Blob>('/admin/audit/files/export', {
    params: {
      accion: params?.accion,
      buscar: params?.buscar,
    },
    responseType: 'blob',
  });
};

/** @deprecated usar exportAuditFilesXlsxBlob */
export const exportAuditFilesCsvBlob = exportAuditFilesXlsxBlob;

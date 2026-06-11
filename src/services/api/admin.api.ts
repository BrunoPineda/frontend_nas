import axiosInstance from '../http/axios.config';

export interface Categoria {
  id: string;
  codigo: string;
  descripcion: string;
  createdAt?: string;
}

export interface User {
  id: string;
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
}

export interface Role {
  id: string;
  nombre: string;
  descripcion: string | null;
  esSistema: boolean;
  permisos: Permission[];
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
}

export interface CreateRoleRequest {
  nombre: string;
  descripcion?: string;
  permisos?: string[];
}

// Usuarios
export const listUsers = async () => {
  const response = await axiosInstance.get<{ success: boolean; data: User[] }>('/admin/users');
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

// Permisos
export const listPermissions = async () => {
  const response = await axiosInstance.get<{ success: boolean; data: Permission[] }>('/admin/permissions');
  return response.data;
};

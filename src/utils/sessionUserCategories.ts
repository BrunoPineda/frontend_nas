import { isNasAdminUser } from './roleDisplay';

/**
 * Categorías de unidad organizacional (ej. UAS, UOP) guardadas en el usuario tras login.
 * Sesiones previas pueden no tener el campo → se mantiene el comportamiento anterior (mostrar filtros).
 */
export type SessionUserCategoria = { id: string; codigo: string; descripcion: string };

export type SessionCategoryUiState = {
  /** Usuario con rol ADMIN en sesión */
  isAdminViewer: boolean;
  /** Mostrar selectores de filtro por unidades (p. ej. sidebar en Administración · Usuarios) */
  showUnitPickers: boolean;
  categorias: SessionUserCategoria[];
};

/** Lee localStorage; si no hay sesión, asume pickers visibles (compat). */
export function readSessionCategoryUiState(): SessionCategoryUiState {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) {
      return { isAdminViewer: false, showUnitPickers: true, categorias: [] };
    }
    const u = JSON.parse(raw) as { rol?: string; categorias?: SessionUserCategoria[] };
    const isAdminViewer = isNasAdminUser(u);
    const hasCategoriasField = 'categorias' in u;
    const categorias = Array.isArray(u.categorias) ? u.categorias : [];
    const showUnitPickers = !hasCategoriasField || isAdminViewer || categorias.length >= 2;
    return { isAdminViewer, showUnitPickers, categorias };
  } catch {
    return { isAdminViewer: false, showUnitPickers: true, categorias: [] };
  }
}

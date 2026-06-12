import type { Role } from '../services/api/admin.api';

type SessionUserRol = { rol?: string; rolDisplay?: string };

/** Admin NAS: solo rol técnico ADMIN / NAS_ADMIN (COD 1072 en BDJUNTOS). */
export function isNasAdminUser(user: SessionUserRol | null | undefined): boolean {
  const u = (user?.rol ?? '').trim().toUpperCase();
  return u === 'ADMIN' || u === 'NAS_ADMIN';
}

export function sessionRolBadgeLabel(user: SessionUserRol | null | undefined): string | null {
  if (!user) return null;
  const rolTecnico = user.rol || '';
  const sinRol = !user.rolDisplay && (rolTecnico === 'USER' || rolTecnico === '');
  if (sinRol) return 'Usuario sin rol asignado';
  return user.rolDisplay || rolTecnico || null;
}

export function roleOptionLabel(role: Pick<Role, 'nombre' | 'nombreIntranet' | 'nombreConecta' | 'codIntranet'>): string {
  if (role.nombreIntranet?.trim()) return role.nombreIntranet;
  if (role.codIntranet != null && role.nombreConecta?.trim()) {
    return `${role.codIntranet} — ${role.nombreConecta.trim()}`;
  }
  return role.nombre;
}

import { useState, useEffect, useMemo } from 'react';
import {
  getRoleCategoryMatrix,
  updateRoleCategoryMatrix,
  RoleCategoryMatrixData,
} from '../../services/api/admin.api';
import toast from 'react-hot-toast';
import { roleOptionLabel } from '../../utils/roleDisplay';

function isAdminNasRole(nombre: string): boolean {
  const u = nombre.toUpperCase();
  return u === 'ADMIN' || u === 'NAS_ADMIN';
}

export const RoleCategoryMatrix = () => {
  const [data, setData] = useState<RoleCategoryMatrixData | null>(null);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getRoleCategoryMatrix();
      setData(res.data);
      setAssignments(res.data.assignments);
    } catch {
      toast.error('Error al cargar matriz roles × categorías');
    } finally {
      setLoading(false);
    }
  };

  const categorias = data?.categorias ?? [];
  const roles = data?.roles ?? [];
  const allCatIds = useMemo(() => categorias.map((c) => c.id), [categorias]);

  const toggleCell = (rolId: string, rolNombre: string, catId: string) => {
    if (isAdminNasRole(rolNombre)) return;

    setAssignments((prev) => {
      const current = new Set(prev[rolId] ?? []);
      if (current.has(catId)) {
        current.delete(catId);
      } else {
        current.add(catId);
      }
      return { ...prev, [rolId]: [...current] };
    });
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload: Record<string, string[]> = { ...assignments };
      for (const rol of roles) {
        if (isAdminNasRole(rol.nombre)) {
          payload[rol.id] = allCatIds;
        }
      }
      await updateRoleCategoryMatrix(payload);
      toast.success('Matriz guardada. Al asignar categorías en usuarios se sugerirá el rol correspondiente.');
      loadData();
    } catch (error: unknown) {
      const msg =
        error && typeof error === 'object' && 'response' in error
          ? (error as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      toast.error(msg || 'Error al guardar matriz');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8 text-stormy-dark-blue">Cargando matriz...</div>;
  }

  if (!data || roles.length === 0 || categorias.length === 0) {
    return (
      <p className="text-stormy-blue-grey text-sm">
        No hay roles NAS o categorías activas para configurar la matriz.
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-stormy-dark-blue">Roles × Categorías</h2>
          <p className="text-sm text-stormy-blue-grey mt-1 max-w-2xl">
            Roles de ConectaJuntos (COD 1072–1080). Definí qué unidades corresponde a cada uno. En usuarios,
            al marcar categorías se sugerirá el rol que coincida.
          </p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary shrink-0">
          {saving ? 'Guardando...' : 'Guardar matriz'}
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stormy-pale-blue">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="bg-cj-navy text-white">
              <th className="text-left py-3 px-4 font-semibold sticky left-0 bg-cj-navy z-10 min-w-[140px]">
                Rol
              </th>
              {categorias.map((c) => (
                <th key={c.id} className="text-center py-3 px-2 font-semibold whitespace-nowrap">
                  <span className="block">{c.codigo}</span>
                  <span className="block text-[10px] font-normal opacity-80 max-w-[88px] truncate mx-auto">
                    {c.descripcion}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roles.map((rol) => {
              const esAdmin = isAdminNasRole(rol.nombre);
              const cats = assignments[rol.id] ?? [];
              return (
                <tr key={rol.id} className="border-t border-stormy-pale-blue hover:bg-stormy-pale-blue/20">
                  <td className="py-3 px-4 sticky left-0 bg-white z-[1]">
                    <span className="block font-medium text-stormy-dark-blue">{roleOptionLabel(rol)}</span>
                    {rol.descripcion?.trim() && (
                      <span className="block text-[10px] text-stormy-blue-grey font-normal leading-snug mt-0.5 max-w-[220px]">
                        {rol.descripcion}
                      </span>
                    )}
                    {esAdmin && (
                      <span className="block text-[10px] text-stormy-blue-grey font-normal mt-0.5">
                        Todas las unidades
                      </span>
                    )}
                  </td>
                  {categorias.map((c) => {
                    const checked = esAdmin || cats.includes(c.id);
                    return (
                      <td key={c.id} className="text-center py-2 px-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={esAdmin}
                          onChange={() => toggleCell(rol.id, rol.nombre, c.id)}
                          className="rounded border-stormy-pale-blue w-4 h-4 cursor-pointer disabled:opacity-60"
                          title={`${roleOptionLabel(rol)} — ${c.codigo}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

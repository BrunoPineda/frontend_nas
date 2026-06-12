import { useCallback, useEffect, useState } from 'react';
import {
  listCategoriesManage,
  createCategory,
  updateCategory,
  inactivateCategory,
  reactivateCategory,
  type Categoria,
} from '../../services/api/admin.api';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function CategoryManagement() {
  const [categories, setCategories] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editCat, setEditCat] = useState<Categoria | null>(null);
  const [formCodigo, setFormCodigo] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await listCategoriesManage(true);
      setCategories(res.data);
    } catch {
      toast.error('Error al cargar categorías');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setFormCodigo('');
    setFormDescripcion('');
    setShowCreate(false);
    setEditCat(null);
  };

  const openCreate = () => {
    resetForm();
    setShowCreate(true);
  };

  const openEdit = (cat: Categoria) => {
    setEditCat(cat);
    setFormDescripcion(cat.descripcion);
    setShowCreate(false);
  };

  const handleCreate = async () => {
    const cod = formCodigo.trim().toUpperCase();
    const desc = formDescripcion.trim();
    if (!cod || !desc) {
      toast.error('Código y descripción son obligatorios');
      return;
    }
    if (!/^[A-Z0-9_]{2,32}$/.test(cod)) {
      toast.error('Código: 2–32 caracteres, letras, números o _');
      return;
    }
    setSaving(true);
    try {
      await createCategory(cod, desc);
      toast.success('Categoría creada');
      resetForm();
      await load();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      toast.error(msg ?? 'Error al crear categoría');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!editCat) return;
    const desc = formDescripcion.trim();
    if (!desc) {
      toast.error('La descripción es obligatoria');
      return;
    }
    setSaving(true);
    try {
      await updateCategory(editCat.id, desc);
      toast.success('Categoría actualizada');
      resetForm();
      await load();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      toast.error(msg ?? 'Error al actualizar');
    } finally {
      setSaving(false);
    }
  };

  const confirmInactivate = (cat: Categoria) => {
    const archivos = cat.archivosAsignados ?? 0;
    if (archivos > 0) {
      void Swal.fire({
        icon: 'error',
        title: 'No se puede inactivar',
        html: `<p class="text-sm text-slate-600">Solo se puede inactivar si la categoría no tiene archivos en el NAS.</p>
          <p class="text-left text-sm mt-3"><strong>Archivos en esta unidad:</strong> ${archivos}</p>
          <p class="text-xs text-slate-500 mt-3">Inactiva o mueve los archivos de esta unidad antes de continuar.</p>`,
        confirmButtonText: 'Entendido',
      });
      return;
    }

    void Swal.fire({
      title: '¿Inactivar categoría?',
      html: `<p class="text-sm text-slate-600 mb-2">No se borra del NAS; dejará de aparecer en listas y asignaciones.</p>
        <div class="font-semibold text-left px-3 py-2 bg-slate-50 rounded-lg border">${escapeHtml(cat.codigo)} — ${escapeHtml(cat.descripcion)}</div>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, inactivar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      try {
        await inactivateCategory(cat.id);
        toast.success('Categoría inactivada');
        await load();
      } catch (err: unknown) {
        const msg =
          err && typeof err === 'object' && 'response' in err
            ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
            : undefined;
        toast.error(msg ?? 'Error al inactivar');
      }
    });
  };

  const handleReactivate = async (cat: Categoria) => {
    try {
      await reactivateCategory(cat.id);
      toast.success('Categoría reactivada');
      await load();
    } catch {
      toast.error('Error al reactivar');
    }
  };

  if (loading) {
    return <div className="text-center py-8 text-stormy-dark-blue">Cargando categorías…</div>;
  }

  const modalOpen = showCreate || editCat;

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-stormy-dark-blue">Categorías (unidades NAS)</h2>
          <p className="text-sm text-stormy-blue-grey mt-1">
            Cada categoría corresponde a una carpeta física bajo STORAGE_ROOT. Solo se puede inactivar si no tiene
            archivos en el NAS.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreate}>
          Nueva categoría
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stormy-pale-blue/60 bg-white shadow-sm">
        <table className="w-full text-left text-sm min-w-[640px]">
          <thead>
            <tr className="bg-stormy-pale-blue/40 text-stormy-dark-blue border-b">
              <th className="px-4 py-3 font-semibold">Código</th>
              <th className="px-4 py-3 font-semibold">Descripción</th>
              <th className="px-4 py-3 font-semibold text-center">Usuarios</th>
              <th className="px-4 py-3 font-semibold text-center">Archivos</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3 font-semibold text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {categories.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-stormy-blue-grey">
                  No hay categorías registradas
                </td>
              </tr>
            ) : (
              categories.map((cat) => {
                const activa = cat.activa !== false;
                const usuarios = cat.usuariosAsignados ?? 0;
                const archivos = cat.archivosAsignados ?? 0;
                const bloqueadaPorArchivos = archivos > 0;
                return (
                  <tr key={cat.id} className={activa ? 'bg-white' : 'bg-gray-50/80'}>
                    <td className="px-4 py-3 font-mono font-semibold text-stormy-dark-blue">{cat.codigo}</td>
                    <td className="px-4 py-3 text-stormy-dark-blue">{cat.descripcion}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{usuarios}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{archivos}</td>
                    <td className="px-4 py-3">
                      {activa ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800">
                          Activa
                        </span>
                      ) : (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          Inactiva
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {activa && (
                          <button type="button" className="btn-secondary text-xs px-3 py-1.5" onClick={() => openEdit(cat)}>
                            Editar
                          </button>
                        )}
                        {activa ? (
                          <button
                            type="button"
                            className={`btn-secondary text-xs px-3 py-1.5 ${
                              bloqueadaPorArchivos
                                ? 'text-amber-900 border-amber-400 hover:bg-amber-50'
                                : 'text-amber-800 border-amber-300 hover:bg-amber-50'
                            }`}
                            title={
                              bloqueadaPorArchivos
                                ? `Tiene ${archivos} archivo(s) en NAS — no se puede inactivar`
                                : 'Inactivar categoría'
                            }
                            onClick={() => confirmInactivate(cat)}
                          >
                            Inactivar
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-secondary text-xs px-3 py-1.5 text-teal-800 border-teal-400 hover:bg-teal-50"
                            onClick={() => void handleReactivate(cat)}
                          >
                            Reactivar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="card w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-bold text-stormy-dark-blue mb-4">
              {editCat ? `Editar ${editCat.codigo}` : 'Nueva categoría'}
            </h3>
            {!editCat && (
              <label className="block text-sm font-medium text-stormy-dark-blue mb-3">
                Código (carpeta NAS)
                <input
                  className="input-field mt-1 w-full font-mono uppercase"
                  value={formCodigo}
                  onChange={(e) => setFormCodigo(e.target.value.toUpperCase())}
                  placeholder="UOP"
                  maxLength={32}
                />
                <span className="text-[11px] text-stormy-blue-grey">2–32 caracteres: A–Z, 0–9, _</span>
              </label>
            )}
            <label className="block text-sm font-medium text-stormy-dark-blue mb-4">
              Descripción
              <input
                className="input-field mt-1 w-full"
                value={formDescripcion}
                onChange={(e) => setFormDescripcion(e.target.value)}
                placeholder="Unidad de Operaciones"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary px-4" onClick={resetForm} disabled={saving}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn-primary px-4"
                disabled={saving}
                onClick={() => void (editCat ? handleUpdate() : handleCreate())}
              >
                {saving ? 'Guardando…' : editCat ? 'Guardar' : 'Crear'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

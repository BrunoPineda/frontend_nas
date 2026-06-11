import { useState, useEffect } from 'react';
import { listRoles, createRole, Role, CreateRoleRequest } from '../../services/api/admin.api';
import toast from 'react-hot-toast';

export const RoleManagement = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState<CreateRoleRequest>({
    nombre: '',
    descripcion: ''
  });

  useEffect(() => {
    loadRoles();
  }, []);

  const loadRoles = async () => {
    try {
      setLoading(true);
      const response = await listRoles();
      setRoles(response.data);
    } catch (error: any) {
      toast.error('Error al cargar roles');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      await createRole(formData);
      toast.success('Rol creado exitosamente');
      setShowCreateModal(false);
      setFormData({ nombre: '', descripcion: '' });
      loadRoles();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Error al crear rol');
    }
  };

  if (loading) {
    return <div className="text-center py-8 text-stormy-dark-blue">Cargando roles...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-stormy-dark-blue">Gestión de Roles</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary"
        >
          Nuevo Rol
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {roles.map((role) => (
          <div key={role.id} className="card hover:shadow-xl transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-lg font-bold text-stormy-dark-blue">{role.nombre}</h3>
                {role.esSistema && (
                  <span className="text-xs text-stormy-blue-grey">Sistema</span>
                )}
              </div>
            </div>
            {role.descripcion && (
              <p className="text-sm text-stormy-blue-grey mb-3">{role.descripcion}</p>
            )}
            <div className="mt-3">
              <p className="text-sm font-semibold text-stormy-dark-blue mb-2">
                Permisos: {role.permisos.length}
              </p>
              <div className="flex flex-wrap gap-1">
                {role.permisos.slice(0, 3).map((permiso) => (
                  <span
                    key={permiso.id}
                    className="px-2 py-1 rounded text-xs bg-stormy-pale-blue text-stormy-dark-blue"
                  >
                    {permiso.nombre}
                  </span>
                ))}
                {role.permisos.length > 3 && (
                  <span className="px-2 py-1 rounded text-xs bg-stormy-pale-blue text-stormy-dark-blue">
                    +{role.permisos.length - 3} más
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Crear Rol */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md shadow-2xl">
            <h3 className="text-xl font-bold text-stormy-dark-blue mb-4">Crear Rol</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Nombre</label>
                <input
                  type="text"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  className="input-field"
                  placeholder="Ej: Editor, Viewer, etc."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Descripción</label>
                <textarea
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  className="input-field"
                  rows={3}
                  placeholder="Descripción del rol..."
                />
              </div>
              <div className="flex gap-2">
                <button onClick={handleCreate} className="btn-primary flex-1">Crear</button>
                <button onClick={() => setShowCreateModal(false)} className="btn-secondary flex-1">Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


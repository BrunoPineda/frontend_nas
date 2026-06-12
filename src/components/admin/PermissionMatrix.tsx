import React, { useState, useEffect } from 'react';
import { listRoles, updateRolePermissions, Role } from '../../services/api/admin.api';
import { listPermissions, Permission } from '../../services/api/admin.api';
import toast from 'react-hot-toast';

export const PermissionMatrix = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [rolePermissions, setRolePermissions] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedRole) {
      setRolePermissions(new Set((selectedRole.permisos ?? []).map((p) => p.id)));
    }
  }, [selectedRole]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [rolesRes, permissionsRes] = await Promise.all([
        listRoles(),
        listPermissions()
      ]);
      setRoles(rolesRes.data ?? []);
      setPermissions(permissionsRes.data ?? []);
      if ((rolesRes.data?.length ?? 0) > 0 && !selectedRole) {
        setSelectedRole(rolesRes.data[0]);
      }
    } catch (error: any) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  const togglePermission = (permissionId: string) => {
    if (!selectedRole || selectedRole.esSistema) {
      toast.error('No se pueden modificar permisos de roles del sistema');
      return;
    }

    const newPermissions = new Set(rolePermissions);
    if (newPermissions.has(permissionId)) {
      newPermissions.delete(permissionId);
    } else {
      newPermissions.add(permissionId);
    }
    setRolePermissions(newPermissions);
  };

  const handleSave = async () => {
    if (!selectedRole) return;

    try {
      setSaving(true);
      await updateRolePermissions(selectedRole.id, Array.from(rolePermissions));
      toast.success('Permisos actualizados exitosamente');
      loadData();
    } catch (error: any) {
      toast.error('Error al actualizar permisos');
    } finally {
      setSaving(false);
    }
  };

  const groupPermissions = (perms: Permission[]) => {
    const groups: { [key: string]: Permission[] } = {};
    perms.forEach((perm) => {
      const group = (perm.nombre || 'otros').split('.')[0];
      if (!groups[group]) {
        groups[group] = [];
      }
      groups[group].push(perm);
    });
    return groups;
  };

  if (loading) {
    return <div className="text-center py-8 text-stormy-dark-blue">Cargando permisos...</div>;
  }

  const permissionGroups = groupPermissions(permissions);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-stormy-dark-blue">Matriz de Permisos</h2>
        {selectedRole && !selectedRole.esSistema && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="btn-primary"
          >
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        )}
      </div>

      {/* Selector de Rol */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-stormy-dark-blue mb-2">Seleccionar Rol</label>
        <select
          value={selectedRole?.id || ''}
          onChange={(e) => {
            const role = roles.find(r => r.id === e.target.value);
            setSelectedRole(role || null);
          }}
          className="input-field"
        >
          {roles.map(role => (
            <option key={role.id} value={role.id}>
              {role.nombre} {role.esSistema && '(Sistema)'}
            </option>
          ))}
        </select>
      </div>

      {selectedRole && (
        <div className="mb-4 p-4 bg-stormy-pale-blue rounded-xl">
          <h3 className="font-bold text-stormy-dark-blue mb-1">{selectedRole.nombre}</h3>
          {selectedRole.descripcion && (
            <p className="text-sm text-stormy-blue-grey">{selectedRole.descripcion}</p>
          )}
          {selectedRole.esSistema && (
            <p className="text-xs text-stormy-blue-grey mt-2">Este es un rol del sistema y no se puede modificar</p>
          )}
        </div>
      )}

      {/* Matriz de Permisos */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-cj-navy text-white">
              <th className="text-left py-3 px-4 font-semibold">Permiso</th>
              <th className="text-center py-3 px-4 font-semibold">Estado</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(permissionGroups).map(([group, perms]) => (
              <React.Fragment key={group}>
                <tr className="bg-stormy-pale-blue">
                  <td colSpan={2} className="py-2 px-4 font-bold text-stormy-dark-blue uppercase text-sm">
                    {group}
                  </td>
                </tr>
                {perms.map((perm) => {
                  const hasPermission = rolePermissions.has(perm.id);
                  return (
                    <tr key={perm.id} className="border-b border-stormy-pale-blue hover:bg-stormy-pale-blue/30">
                      <td className="py-3 px-4">
                        <div>
                          <div className="font-medium text-stormy-dark-blue">{perm.nombre}</div>
                          {perm.descripcion && (
                            <div className="text-xs text-stormy-blue-grey">{perm.descripcion}</div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => togglePermission(perm.id)}
                          disabled={selectedRole?.esSistema}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            hasPermission
                              ? 'bg-cj-red'
                              : 'bg-gray-300'
                          } ${selectedRole?.esSistema ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              hasPermission ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};


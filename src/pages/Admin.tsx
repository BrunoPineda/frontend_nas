import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserList } from '../components/admin/UserList';
import { RoleManagement } from '../components/admin/RoleManagement';
import { PermissionMatrix } from '../components/admin/PermissionMatrix';
import { CategoryManagement } from '../components/admin/CategoryManagement';
import toast from 'react-hot-toast';
import { isMicrofrontendEmbed } from '../config/appMode';

type TabType = 'users' | 'roles' | 'permissions' | 'categories';

export const Admin = () => {
  const [activeTab, setActiveTab] = useState<TabType>('users');
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    toast.success('Sesión cerrada exitosamente');
    navigate('/login');
  };

  return (
    <div className="min-h-screen p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <Link
                to="/"
                className="btn-icon"
                title="Volver al Dashboard"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </Link>
              <div>
                <h1 className="text-3xl font-bold text-stormy-dark-blue mb-2">Panel de Administración</h1>
                <p className="text-stormy-blue-grey">Gestiona usuarios, roles, permisos y categorías del sistema</p>
              </div>
            </div>
            {!isMicrofrontendEmbed() && (
              <button
                onClick={handleLogout}
                className="btn-icon text-red-500 hover:bg-red-50"
                title="Cerrar sesión"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-stormy-pale-blue">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-6 py-3 font-semibold transition-all duration-200 ${
              activeTab === 'users'
                ? 'text-cj-red border-b-2 border-cj-red'
                : 'text-stormy-blue-grey hover:text-stormy-dark-blue'
            }`}
          >
            Usuarios
          </button>
          <button
            onClick={() => setActiveTab('roles')}
            className={`px-6 py-3 font-semibold transition-all duration-200 ${
              activeTab === 'roles'
                ? 'text-cj-red border-b-2 border-cj-red'
                : 'text-stormy-blue-grey hover:text-stormy-dark-blue'
            }`}
          >
            Roles
          </button>
          <button
            onClick={() => setActiveTab('permissions')}
            className={`px-6 py-3 font-semibold transition-all duration-200 ${
              activeTab === 'permissions'
                ? 'text-cj-red border-b-2 border-cj-red'
                : 'text-stormy-blue-grey hover:text-stormy-dark-blue'
            }`}
          >
            Permisos
          </button>
          <button
            onClick={() => setActiveTab('categories')}
            className={`px-6 py-3 font-semibold transition-all duration-200 ${
              activeTab === 'categories'
                ? 'text-cj-red border-b-2 border-cj-red'
                : 'text-stormy-blue-grey hover:text-stormy-dark-blue'
            }`}
          >
            Categorías
          </button>
        </div>

        {/* Content: usuarios usa layout propio (sidebar + cuadrícula); el resto mantiene tarjeta */}
        {activeTab === 'users' && <UserList />}
        {activeTab === 'roles' && (
          <div className="card">
            <RoleManagement />
          </div>
        )}
        {activeTab === 'permissions' && (
          <div className="card">
            <PermissionMatrix />
          </div>
        )}
        {activeTab === 'categories' && (
          <div className="card">
            <CategoryManagement />
          </div>
        )}
      </div>
    </div>
  );
};


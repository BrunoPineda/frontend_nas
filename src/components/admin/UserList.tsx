import { useState, useEffect, useMemo } from 'react';
import {
  listUsers,
  createUser,
  updateUser,
  deactivateUser,
  activateUser,
  listRoles,
  listCategories,
  getRoleCategoryMatrix,
  createCategory,
  MIN_USER_STORAGE_BYTES,
  MAX_USER_STORAGE_BYTES,
  User,
  CreateUserRequest,
  UpdateUserRequest,
  Role,
  Categoria,
} from '../../services/api/admin.api';
import toast from 'react-hot-toast';
import { readSessionCategoryUiState } from '../../utils/sessionUserCategories';
import {
  categoriesForRoleId,
  resolveRoleIdByCategories,
} from '../../utils/roleCategoryMatrix';
import { roleOptionLabel } from '../../utils/roleDisplay';

const bytesToGiB = (b: number) => Math.round((b / (1024 * 1024 * 1024)) * 1000) / 1000;
const giBToBytes = (g: number) => Math.round(g * 1024 * 1024 * 1024);

function isAdminNasRole(nombre: string | null | undefined): boolean {
  if (!nombre) return false;
  const u = nombre.toUpperCase();
  return u === 'ADMIN' || u === 'NAS_ADMIN';
}

type ViewMode = 'grid' | 'list';
type CategoryFilter = 'all' | string;

/** Filtro inicial: una sola unidad asignada → sin sidebar, ya filtrado a esa unidad. */
function initialCategoryFilter(): CategoryFilter {
  const { isAdminViewer, showUnitPickers, categorias } = readSessionCategoryUiState();
  if (isAdminViewer || showUnitPickers) return 'all';
  if (categorias.length === 1) return categorias[0].id;
  return 'all';
}

function SidebarCategoryIcon({ variant }: { variant: number }) {
  const common = 'w-5 h-5 shrink-0';
  if (variant % 3 === 0) {
    return (
      <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    );
  }
  if (variant % 3 === 1) {
    return (
      <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
      </svg>
    );
  }
  return (
    <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  );
}

export const UserList = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>(initialCategoryFilter);

  // Filtros reactivos e instantáneos
  const [filterNombre, setFilterNombre] = useState('');
  const [filterDocumento, setFilterDocumento] = useState('');
  const [filterEmail, setFilterEmail] = useState('');

  // Paginación
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [origenIntranet, setOrigenIntranet] = useState(false);
  const [roleCategoryAssignments, setRoleCategoryAssignments] = useState<Record<string, string[]>>({});

  const { isAdminViewer, showUnitPickers, categorias: sessionCategorias } = useMemo(
    () => readSessionCategoryUiState(),
    []
  );

  const categoriasSidebar = useMemo(() => {
    if (!showUnitPickers) return [];
    if (isAdminViewer || sessionCategorias.length === 0) return categorias;
    const allowed = new Set(sessionCategorias.map((c) => c.id));
    return categorias.filter((c) => allowed.has(c.id));
  }, [categorias, isAdminViewer, sessionCategorias, showUnitPickers]);

  const showTodosEnSidebar = showUnitPickers && (isAdminViewer || categoriasSidebar.length >= 2);

  const roleNamesById = useMemo(() => new Map(roles.map((r) => [r.id, r.nombre])), [roles]);
  const allCategoryIds = useMemo(() => categorias.map((c) => c.id), [categorias]);

  const [formData, setFormData] = useState<
    CreateUserRequest & { limiteGiB: number; idCategorias: string[]; esPrivado: boolean; numeroDocumento: string }
  >({
    nombre: '',
    email: '',
    password: '',
    idRol: null,
    limiteGiB: 1,
    idCategorias: [],
    esPrivado: false,
    numeroDocumento: '',
  });
  const [nuevaCat, setNuevaCat] = useState({ codigo: '', descripcion: '' });

  useEffect(() => {
    loadData();
  }, []);

  /** Usuario con una sola unidad asignada: sin sidebar pero filtro aplicado a su unidad. */
  useEffect(() => {
    if (!showUnitPickers && sessionCategorias.length === 1) {
      setCategoryFilter(sessionCategorias[0].id);
    }
  }, [showUnitPickers, sessionCategorias]);

  const loadUsers = async (targetPage: number, targetLimit: number) => {
    try {
      setLoadingUsers(true);
      const res = await listUsers({
        page: targetPage,
        limit: targetLimit,
        nombre: filterNombre || undefined,
        numeroDocumento: filterDocumento || undefined,
        email: filterEmail || undefined,
      });
      if (res.success && res.data) {
        setUsers(res.data.items);
        setTotalItems(res.data.total);
        setTotalPages(res.data.totalPages);
        setPage(res.data.page);
        setLimit(res.data.limit);
        if (res.data.origenIntranet !== undefined) {
          setOrigenIntranet(res.data.origenIntranet);
        }
      }
    } catch {
      toast.error('Error al cargar listado de usuarios');
    } finally {
      setLoadingUsers(false);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [rolesRes, catRes, matrixRes] = await Promise.all([
        listRoles(),
        listCategories(),
        getRoleCategoryMatrix().catch(() => null),
      ]);
      setRoles(rolesRes.data);
      setCategorias(catRes.data);
      if (matrixRes?.data?.assignments) {
        setRoleCategoryAssignments(matrixRes.data.assignments);
      }
      await loadUsers(1, limit);
    } catch {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!loading) {
      const delayDebounceFn = setTimeout(() => {
        loadUsers(1, limit);
      }, 300);

      return () => clearTimeout(delayDebounceFn);
    }
  }, [filterNombre, filterDocumento, filterEmail, limit]);

  const filteredUsers = useMemo(() => {
    if (categoryFilter === 'all') return users;
    return users.filter((u) => u.categorias?.some((c) => c.id === categoryFilter));
  }, [users, categoryFilter]);

  const headerTitle =
    categoryFilter === 'all'
      ? 'Todos los usuarios'
      : categorias.find((c) => c.id === categoryFilter)?.descripcion ?? 'Categoría';
  const headerCode =
    categoryFilter === 'all' ? 'Vista general' : categorias.find((c) => c.id === categoryFilter)?.codigo ?? '';

  const rolSeleccionadoNombre = formData.idRol ? roles.find((r) => r.id === formData.idRol)?.nombre : null;
  const esRolAdmin = isAdminNasRole(rolSeleccionadoNombre);
  const editandoIntranet = Boolean(selectedUser?.origenIntranet ?? origenIntranet);

  const handleCreate = async () => {
    try {
      const lim = Math.min(
        MAX_USER_STORAGE_BYTES,
        Math.max(MIN_USER_STORAGE_BYTES, giBToBytes(formData.limiteGiB))
      );
      if (!formData.numeroDocumento || !formData.numeroDocumento.trim()) {
        toast.error('El número de documento es obligatorio');
        return;
      }
      const body: CreateUserRequest = {
        nombre: formData.nombre,
        email: formData.email,
        password: formData.password,
        idRol: formData.idRol,
        limiteAlmacenamientoBytes: lim,
        numeroDocumento: formData.numeroDocumento.trim(),
      };
      if (!esRolAdmin) {
        if (!formData.idCategorias.length) {
          toast.error('Selecciona al menos una categoría');
          return;
        }
        body.idCategorias = formData.idCategorias;
      }
      body.esPrivado = formData.esPrivado;
      await createUser(body);
      toast.success('Usuario creado exitosamente');
      setShowCreateModal(false);
      setFormData({
        nombre: '',
        email: '',
        password: '',
        idRol: null,
        limiteGiB: 1,
        idCategorias: [],
        esPrivado: false,
        numeroDocumento: '',
      });
      loadData();
    } catch (error: unknown) {
      const msg =
        error && typeof error === 'object' && 'response' in error
          ? (error as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      toast.error(msg || 'Error al crear usuario');
    }
  };

  const handleUpdate = async () => {
    if (!selectedUser) return;
    if (!esRolAdmin && !formData.idCategorias.length) {
      toast.error('Selecciona al menos una categoría');
      return;
    }
    try {
      const lim = Math.min(
        MAX_USER_STORAGE_BYTES,
        Math.max(MIN_USER_STORAGE_BYTES, giBToBytes(formData.limiteGiB))
      );

      const payload: UpdateUserRequest = editandoIntranet
        ? {
            idRol: formData.idRol,
            limiteAlmacenamientoBytes: lim,
            ...(!esRolAdmin ? { idCategorias: formData.idCategorias } : {}),
            esPrivado: formData.esPrivado,
          }
        : {
            nombre: formData.nombre,
            email: formData.email,
            idRol: formData.idRol,
            limiteAlmacenamientoBytes: lim,
            numeroDocumento: formData.numeroDocumento.trim(),
            ...(formData.password ? { password: formData.password } : {}),
            ...(!esRolAdmin ? { idCategorias: formData.idCategorias } : {}),
            esPrivado: formData.esPrivado,
          };

      if (!editandoIntranet && (!formData.numeroDocumento || !formData.numeroDocumento.trim())) {
        toast.error('El número de documento es obligatorio');
        return;
      }

      await updateUser(selectedUser.id, payload);
      toast.success('Usuario actualizado exitosamente');
      setShowEditModal(false);
      setSelectedUser(null);
      loadData();
    } catch (error: unknown) {
      const msg =
        error && typeof error === 'object' && 'response' in error
          ? (error as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      toast.error(msg || 'Error al actualizar usuario');
    }
  };

  const handleToggleActive = async (user: User) => {
    if (user.origenIntranet ?? origenIntranet) {
      toast.error('El estado activo/inactivo se gestiona en ConectaJuntos');
      return;
    }
    try {
      if (user.activo) {
        await deactivateUser(user.id);
        toast.success('Usuario inactivado');
      } else {
        await activateUser(user.id);
        toast.success('Usuario activado');
      }
      loadData();
    } catch {
      toast.error('Error al cambiar estado del usuario');
    }
  };

  const openEditModal = (user: User) => {
    setSelectedUser(user);
    setFormData({
      nombre: user.nombre,
      email: user.email,
      password: '',
      idRol: user.idRol,
      limiteGiB: bytesToGiB(user.limiteAlmacenamientoBytes),
      idCategorias: user.categorias?.map((c) => c.id) || [],
      esPrivado: user.esPrivado ?? false,
      numeroDocumento: user.numeroDocumento || '',
    });
    setShowEditModal(true);
  };

  const toggleCategoria = (id: string) => {
    setFormData((prev) => {
      const idCategorias = prev.idCategorias.includes(id)
        ? prev.idCategorias.filter((x) => x !== id)
        : [...prev.idCategorias, id];
      const rolActual = prev.idRol ? roleNamesById.get(prev.idRol) : null;
      if (isAdminNasRole(rolActual)) {
        return { ...prev, idCategorias };
      }
      const rolSugerido = resolveRoleIdByCategories(idCategorias, roleCategoryAssignments, roleNamesById);
      return {
        ...prev,
        idCategorias,
        idRol: rolSugerido ?? prev.idRol,
      };
    });
  };

  const handleRolChange = (rolId: string | null) => {
    const rolNombre = rolId ? roleNamesById.get(rolId) : null;
    const idCategorias = categoriesForRoleId(
      rolId,
      rolNombre,
      roleCategoryAssignments,
      allCategoryIds
    );
    setFormData((prev) => ({
      ...prev,
      idRol: rolId,
      idCategorias: isAdminNasRole(rolNombre) ? allCategoryIds : idCategorias,
    }));
  };

  const handleNuevaCategoria = async () => {
    if (!nuevaCat.codigo.trim() || !nuevaCat.descripcion.trim()) {
      toast.error('Código y descripción obligatorios');
      return;
    }
    try {
      await createCategory(nuevaCat.codigo, nuevaCat.descripcion);
      toast.success('Categoría creada (los administradores la reciben automáticamente)');
      setNuevaCat({ codigo: '', descripcion: '' });
      loadData();
    } catch {
      toast.error('No se pudo crear la categoría (¿código duplicado?)');
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'numeric', year: 'numeric' });
    } catch {
      return '—';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-stormy-dark-blue">
        <div className="h-10 w-10 border-2 border-cj-red border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col xl:flex-row gap-6 xl:gap-8">
      {/* ——— Barra lateral: solo si puede elegir entre 2+ unidades asignadas (o ADMIN / sesión legacy) ——— */}
      {showUnitPickers && (
      <aside className="w-full xl:w-80 shrink-0">
        <div className="rounded-2xl bg-white/90 border border-stormy-pale-blue/80 p-5 shadow-lg shadow-sky-100/40 ring-1 ring-sky-100/60">
          <h2 className="text-sm font-extrabold tracking-wide text-stormy-dark-blue uppercase">Categorías</h2>
          <p className="text-xs text-stormy-blue-grey mt-1 mb-4 leading-snug">
            {isAdminViewer
              ? 'Filtra usuarios por unidad. El acento es azul claro sobre blanco.'
              : 'Solo ves las unidades asignadas a tu usuario. Cambiá aquí para filtrar la lista.'}
          </p>

          <div className="space-y-2">
            {showTodosEnSidebar && (
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 ${
                categoryFilter === 'all'
                  ? 'bg-cj-red text-white shadow-sm shadow-red-200/30 ring-2 ring-cj-red/20'
                  : 'bg-white hover:bg-stormy-pale-blue/40 border border-stormy-pale-blue/70 text-stormy-dark-blue shadow-sm'
              }`}
            >
              <span className={categoryFilter === 'all' ? 'text-white' : 'text-stormy-link'}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </span>
              <span className="font-semibold text-sm truncate">Todas las unidades</span>
            </button>
            )}

            {categoriasSidebar.map((cat, idx) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={cat.descripcion}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 ${
                    active
                      ? 'bg-cj-red text-white shadow-sm shadow-red-200/30 ring-2 ring-cj-red/20'
                      : 'bg-white hover:bg-stormy-pale-blue/40 border border-stormy-pale-blue/70 text-stormy-dark-blue shadow-sm'
                  }`}
                >
                  <span className={active ? 'text-white' : 'text-stormy-link'}>
                    <SidebarCategoryIcon variant={idx} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold text-sm block truncate">{cat.codigo}</span>
                    <span className={`text-xs line-clamp-2 ${active ? 'text-white/90' : 'text-stormy-blue-grey'}`}>
                      {cat.descripcion}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {isAdminViewer && (
          <div className="mt-6 pt-5 border-t border-stormy-pale-blue/60">
            <p className="text-xs font-semibold text-stormy-dark-blue mb-2">Nueva categoría</p>
            <div className="space-y-2">
              <input
                className="input-field text-sm py-2"
                value={nuevaCat.codigo}
                onChange={(e) => setNuevaCat({ ...nuevaCat, codigo: e.target.value })}
                placeholder="Código (ej. UXX)"
              />
              <input
                className="input-field text-sm py-2"
                value={nuevaCat.descripcion}
                onChange={(e) => setNuevaCat({ ...nuevaCat, descripcion: e.target.value })}
                placeholder="Descripción de la unidad"
              />
              <button type="button" className="w-full btn-secondary text-sm py-2" onClick={handleNuevaCategoria}>
                Añadir categoría
              </button>
            </div>
          </div>
          )}
        </div>
      </aside>
      )}

      {/* ——— Contenido principal ——— */}
      <section className="flex-1 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-stormy-link">{headerCode}</p>
            <h2 className="text-2xl font-bold text-stormy-dark-blue mt-0.5">{headerTitle}</h2>
            <p className="text-sm text-stormy-blue-grey mt-1">
              {filteredUsers.length} usuario{filteredUsers.length === 1 ? '' : 's'} en esta vista
              {origenIntranet && (
                <span className="block text-xs mt-1">
                  Usuarios con rol NAS en ConectaJuntos (lectura BDJUNTOS). La configuración se guarda en DB_NAS al editar.
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 justify-end">
            <div
              className="inline-flex rounded-xl bg-white/90 border border-stormy-pale-blue p-1 shadow-inner"
              role="group"
              aria-label="Vista cuadrícula o lista"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-2.5 rounded-lg transition-all ${
                  viewMode === 'grid'
                    ? 'bg-cj-red text-white shadow-md'
                    : 'text-stormy-dark-blue hover:bg-stormy-pale-blue/50'
                }`}
                title="Vista en bloques"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-2.5 rounded-lg transition-all ${
                  viewMode === 'list'
                    ? 'bg-cj-red text-white shadow-md'
                    : 'text-stormy-dark-blue hover:bg-stormy-pale-blue/50'
                }`}
                title="Vista en filas"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z" />
                </svg>
              </button>
            </div>
            {!origenIntranet && (
            <button type="button" onClick={() => setShowCreateModal(true)} className="btn-primary whitespace-nowrap">
              Nuevo usuario
            </button>
            )}
          </div>
        </div>

        {/* ——— Barra de Búsqueda Instantánea ——— */}
        <div className="bg-white/80 border border-stormy-pale-blue/60 p-4 rounded-2xl shadow-sm mb-6 flex flex-col md:flex-row gap-4 items-center">
          <div className="w-full md:w-1/3">
            <label className="block text-xs font-semibold text-stormy-dark-blue mb-1 uppercase tracking-wider">Nombre</label>
            <div className="relative">
              <input
                type="text"
                value={filterNombre}
                onChange={(e) => setFilterNombre(e.target.value)}
                className="input-field text-sm py-2 pl-9"
                placeholder="Buscar por nombre..."
              />
              <span className="absolute left-3 top-2.5 text-stormy-blue-grey">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
            </div>
          </div>

          <div className="w-full md:w-1/3">
            <label className="block text-xs font-semibold text-stormy-dark-blue mb-1 uppercase tracking-wider">Número de Documento (DNI)</label>
            <div className="relative">
              <input
                type="text"
                value={filterDocumento}
                onChange={(e) => setFilterDocumento(e.target.value)}
                className="input-field text-sm py-2 pl-9"
                placeholder="Buscar DNI..."
              />
              <span className="absolute left-3 top-2.5 text-stormy-blue-grey">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0v-1" />
                </svg>
              </span>
            </div>
          </div>

          <div className="w-full md:w-1/3">
            <label className="block text-xs font-semibold text-stormy-dark-blue mb-1 uppercase tracking-wider">Email</label>
            <div className="relative">
              <input
                type="text"
                value={filterEmail}
                onChange={(e) => setFilterEmail(e.target.value)}
                className="input-field text-sm py-2 pl-9"
                placeholder="Buscar por email..."
              />
              <span className="absolute left-3 top-2.5 text-stormy-blue-grey">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </span>
            </div>
          </div>

          {(filterNombre || filterDocumento || filterEmail) && (
            <button
              type="button"
              onClick={() => {
                setFilterNombre('');
                setFilterDocumento('');
                setFilterEmail('');
              }}
              className="mt-5 shrink-0 px-4 py-2 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 transition-all"
            >
              Limpiar
            </button>
          )}
        </div>

        {loadingUsers ? (
          <div className="flex items-center justify-center py-20 text-stormy-dark-blue">
            <div className="h-10 w-10 border-2 border-cj-red border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-16 rounded-2xl border border-dashed border-stormy-pale-blue bg-white/60 text-stormy-blue-grey">
            No hay usuarios en esta categoría.
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
            {filteredUsers.map((user) => (
              <article
                key={user.id}
                className="group relative flex flex-col rounded-2xl bg-white border border-stormy-pale-blue/70 p-5 shadow-md hover:shadow-xl hover:shadow-stone-100/60 hover:border-cj-red/35 transition-all duration-300"
              >
                <h3 className="font-bold text-stormy-dark-blue text-lg leading-tight pr-2 flex flex-wrap items-center gap-2">
                  {user.nombre}
                  {user.esPrivado && (
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-slate-700 text-white">
                      Privado
                    </span>
                  )}
                </h3>
                <p className="text-sm text-stormy-blue-grey mt-2 line-clamp-2">{user.email}</p>
                <p className="text-xs text-stormy-blue-grey mt-1">
                  DNI/Doc: <span className="font-semibold text-stormy-dark-blue">{user.numeroDocumento || '—'}</span>
                </p>

                <div className="flex justify-between items-center mt-4 text-xs text-stormy-blue-grey">
                  <span className="inline-flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-stormy-link shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    {formatDate(user.createdAt)}
                  </span>
                  <span className="font-medium text-stormy-link">{(user.categorias || []).length} categorías</span>
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-stormy-link/10 text-stormy-dark-blue border border-stormy-link/25">
                    {user.rolNombre || 'Sin rol'}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                      user.activo ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-600 border border-red-200'
                    }`}
                  >
                    {user.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                <p className="text-xs text-stormy-blue-grey mt-3">
                  Cuota: <span className="font-semibold text-stormy-dark-blue">{formatBytes(user.limiteAlmacenamientoBytes)}</span>
                </p>

                <div className="flex flex-wrap gap-1.5 mt-4 pt-3 border-t border-stormy-pale-blue/50">
                  {(user.categorias || []).slice(0, 4).map((c) => (
                    <span
                      key={c.id}
                      title={c.descripcion}
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-stormy-pale-blue/50 text-stormy-dark-blue border border-stormy-pale-blue"
                    >
                      {c.codigo}
                    </span>
                  ))}
                  {(user.categorias || []).length > 4 && (
                    <span className="text-[10px] text-stormy-blue-grey self-center">+{(user.categorias || []).length - 4}</span>
                  )}
                </div>

                <div className="flex gap-2 mt-auto pt-4">
                  <button
                    type="button"
                    onClick={() => openEditModal(user)}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cj-red text-white text-sm font-semibold shadow hover:bg-cj-red-hover transition-all"
                    title="Editar"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(user)}
                    disabled={user.origenIntranet ?? origenIntranet}
                    className={`w-12 h-11 rounded-xl flex items-center justify-center shadow-sm transition-all ${
                      user.origenIntranet ?? origenIntranet
                        ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                        : user.activo
                          ? 'bg-slate-100 text-red-500 hover:bg-red-50'
                          : 'bg-emerald-500 text-white hover:bg-emerald-600'
                    }`}
                    title={
                      user.origenIntranet ?? origenIntranet
                        ? 'Estado gestionado en ConectaJuntos'
                        : user.activo
                          ? 'Inactivar'
                          : 'Activar'
                    }
                  >
                    {user.activo ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-white/95 border border-stormy-pale-blue/80 overflow-hidden shadow-lg shadow-sky-100/30 ring-1 ring-sky-50">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-stormy-pale-blue/40 border-b border-stormy-pale-blue">
                    <th className="text-left py-3 px-4 font-semibold text-stormy-dark-blue">Nombre</th>
                    <th className="text-left py-3 px-4 font-semibold text-stormy-dark-blue">Email</th>
                    <th className="text-left py-3 px-4 font-semibold text-stormy-dark-blue">DNI/Doc</th>
                    <th className="text-left py-3 px-4 font-semibold text-stormy-dark-blue">Rol</th>
                    <th className="text-left py-3 px-4 font-semibold text-stormy-dark-blue">Categorías</th>
                    <th className="text-left py-3 px-4 font-semibold text-stormy-dark-blue">Estado</th>
                    <th className="text-left py-3 px-4 font-semibold text-stormy-dark-blue">Límite</th>
                    <th className="text-right py-3 px-4 font-semibold text-stormy-dark-blue">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-stormy-pale-blue/50 hover:bg-stormy-pale-blue/25 transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-stormy-dark-blue">
                        <span className="inline-flex items-center gap-2 flex-wrap">
                          {user.nombre}
                          {user.esPrivado && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-700 text-white">
                              Privado
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-stormy-blue-grey max-w-[200px] truncate">{user.email}</td>
                      <td className="py-3 px-4 text-stormy-blue-grey whitespace-nowrap">{user.numeroDocumento || '—'}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-1 rounded-full text-xs font-semibold bg-stormy-link/15 text-stormy-link border border-stormy-link/25">
                          {user.rolNombre || 'Sin rol'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {(user.categorias || []).map((c) => (
                            <span
                              key={c.id}
                              title={c.descripcion}
                              className="px-2 py-0.5 rounded text-[10px] font-bold bg-stormy-pale-blue/60 text-stormy-dark-blue"
                            >
                              {c.codigo}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            user.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {user.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-stormy-blue-grey whitespace-nowrap">
                        {formatBytes(user.limiteAlmacenamientoBytes)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => openEditModal(user)} className="btn-icon" title="Editar">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(user)}
                            disabled={user.origenIntranet ?? origenIntranet}
                            className={`btn-icon ${
                              user.origenIntranet ?? origenIntranet
                                ? 'text-slate-300 cursor-not-allowed'
                                : user.activo
                                  ? 'text-red-500 hover:bg-red-50'
                                  : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={
                              user.origenIntranet ?? origenIntranet
                                ? 'Estado gestionado en ConectaJuntos'
                                : user.activo
                                  ? 'Inactivar'
                                  : 'Activar'
                            }
                          >
                            {user.activo ? (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ——— Paginación del Backend ——— */}
        {totalItems > 0 && (
          <div className="mt-6 bg-white/90 border border-stormy-pale-blue/60 px-5 py-3 rounded-2xl shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-center">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-stormy-dark-blue uppercase tracking-wider">Mostrar:</span>
              <select
                value={limit}
                onChange={(e) => {
                  const newLimit = Number(e.target.value);
                  setLimit(newLimit);
                  loadUsers(1, newLimit);
                }}
                className="input-field py-1 px-3 text-xs w-20 cursor-pointer bg-white"
              >
                <option value={10}>10</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-xs text-stormy-blue-grey">
                Mostrando {Math.min(totalItems, (page - 1) * limit + 1)} - {Math.min(totalItems, page * limit)} de {totalItems} usuarios
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loadingUsers}
                onClick={() => loadUsers(page - 1, limit)}
                className="px-3.5 py-2 text-xs font-bold text-stormy-dark-blue hover:text-cj-red bg-white border border-stormy-pale-blue rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                Anterior
              </button>
              <span className="text-xs font-semibold text-stormy-dark-blue mx-2">
                Página {page} de {totalPages || 1}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loadingUsers}
                onClick={() => loadUsers(page + 1, limit)}
                className="px-3.5 py-2 text-xs font-bold text-stormy-dark-blue hover:text-cj-red bg-white border border-stormy-pale-blue rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </section>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto ring-2 ring-sky-100/80">
            <h3 className="text-xl font-bold text-stormy-dark-blue mb-4">Crear usuario</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Nombre</label>
                <input
                  type="text"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Número de Documento (DNI)</label>
                <input
                  type="text"
                  value={formData.numeroDocumento}
                  onChange={(e) => setFormData({ ...formData, numeroDocumento: e.target.value })}
                  className="input-field"
                  placeholder="Ej. 70761499"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Contraseña</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">
                  Límite de almacenamiento (GiB, entre 1 y 50)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={formData.limiteGiB}
                  onChange={(e) =>
                    setFormData({ ...formData, limiteGiB: Math.min(50, Math.max(1, Number(e.target.value))) })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Rol</label>
                <select
                  value={formData.idRol || ''}
                  onChange={(e) => handleRolChange(e.target.value || null)}
                  className="input-field"
                >
                  <option value="">Sin rol</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {roleOptionLabel(role)}
                    </option>
                  ))}
                </select>
              </div>
              {!esRolAdmin && (
                <div>
                  <label className="block text-sm font-medium text-stormy-dark-blue mb-1">
                    Categorías (obligatorio, una o más)
                  </label>
                  <div className="border rounded-xl border-stormy-pale-blue p-2 max-h-36 overflow-y-auto space-y-1">
                    {categorias.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.idCategorias.includes(c.id)}
                          onChange={() => toggleCategoria(c.id)}
                        />
                        <span>
                          <strong>{c.codigo}</strong> — {c.descripcion}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {esRolAdmin && (
                <p className="text-sm text-stormy-blue-grey">
                  Los usuarios ADMIN reciben automáticamente todas las categorías existentes (y las nuevas al crearse).
                </p>
              )}
              <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-stormy-pale-blue/80 p-3 bg-white">
                <input
                  type="checkbox"
                  checked={formData.esPrivado}
                  onChange={(e) => setFormData({ ...formData, esPrivado: e.target.checked })}
                  className="mt-1 rounded border-stormy-pale-blue"
                />
                <span>
                  <span className="font-semibold text-stormy-dark-blue">Privado</span>
                  <span className="block text-xs text-stormy-blue-grey mt-1 leading-relaxed">
                    Sin marcar (predeterminado): otros usuarios con la misma categoría pueden ver tus archivos según las reglas del sistema (p. ej. carpetas compartidas).
                    Si lo activas, nadie más verá tus archivos por categoría; solo quien reciba un enlace público que tú generes.
                  </span>
                </span>
              </label>
              <div className="flex gap-2">
                <button onClick={handleCreate} className="btn-primary flex-1">
                  Crear
                </button>
                <button onClick={() => setShowCreateModal(false)} className="btn-secondary flex-1">
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditModal && selectedUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto ring-2 ring-sky-100/80">
            <h3 className="text-xl font-bold text-stormy-dark-blue mb-4">Editar usuario</h3>
            {editandoIntranet && (
              <p className="text-xs text-stormy-blue-grey mb-4 leading-relaxed rounded-xl bg-stormy-pale-blue/30 border border-stormy-pale-blue/60 p-3">
                Identidad leída de ConectaJuntos (BDJUNTOS). Al guardar solo se crea o actualiza la configuración NAS en DB_NAS: cuota, rol, categorías y privacidad.
              </p>
            )}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Nombre</label>
                <input
                  type="text"
                  value={formData.nombre}
                  readOnly={editandoIntranet}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  className={`input-field ${editandoIntranet ? 'bg-stormy-pale-blue/30 cursor-not-allowed' : ''}`}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Número de Documento (DNI)</label>
                <input
                  type="text"
                  value={formData.numeroDocumento}
                  readOnly={editandoIntranet}
                  onChange={(e) => setFormData({ ...formData, numeroDocumento: e.target.value })}
                  className={`input-field ${editandoIntranet ? 'bg-stormy-pale-blue/30 cursor-not-allowed' : ''}`}
                  placeholder="Ej. 70761499"
                  required={!editandoIntranet}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  readOnly={editandoIntranet}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className={`input-field ${editandoIntranet ? 'bg-stormy-pale-blue/30 cursor-not-allowed' : ''}`}
                />
              </div>
              {!editandoIntranet && (
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Nueva contraseña (opcional)</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="input-field"
                  placeholder="Dejar vacío para no cambiar"
                />
              </div>
              )}
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">
                  Límite de almacenamiento (GiB, entre 1 y 50)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={formData.limiteGiB}
                  onChange={(e) =>
                    setFormData({ ...formData, limiteGiB: Math.min(50, Math.max(1, Number(e.target.value))) })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Rol</label>
                <select
                  value={formData.idRol || ''}
                  onChange={(e) => handleRolChange(e.target.value || null)}
                  className="input-field"
                >
                  <option value="">Sin rol</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {roleOptionLabel(role)}
                    </option>
                  ))}
                </select>
              </div>
              {!esRolAdmin && (
                <div>
                  <label className="block text-sm font-medium text-stormy-dark-blue mb-1">Categorías</label>
                  <div className="border rounded-xl border-stormy-pale-blue p-2 max-h-36 overflow-y-auto space-y-1">
                    {categorias.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.idCategorias.includes(c.id)}
                          onChange={() => toggleCategoria(c.id)}
                        />
                        <span>
                          <strong>{c.codigo}</strong> — {c.descripcion}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {esRolAdmin && <p className="text-sm text-stormy-blue-grey">Este rol tiene asignadas todas las categorías.</p>}
              <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-stormy-pale-blue/80 p-3 bg-white">
                <input
                  type="checkbox"
                  checked={formData.esPrivado}
                  onChange={(e) => setFormData({ ...formData, esPrivado: e.target.checked })}
                  className="mt-1 rounded border-stormy-pale-blue"
                />
                <span>
                  <span className="font-semibold text-stormy-dark-blue">Privado</span>
                  <span className="block text-xs text-stormy-blue-grey mt-1 leading-relaxed">
                    Sin marcar (predeterminado): otros usuarios con la misma categoría pueden ver tus archivos según las reglas del sistema.
                    Si lo activas, solo se exponen archivos mediante enlaces públicos que tú compartas.
                  </span>
                </span>
              </label>
              <div className="flex gap-2">
                <button onClick={handleUpdate} className="btn-primary flex-1">
                  Guardar
                </button>
                <button onClick={() => setShowEditModal(false)} className="btn-secondary flex-1">
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

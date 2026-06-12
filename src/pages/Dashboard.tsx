import { useState, useEffect, useRef } from 'react';
import { FileUpload } from '../components/files/FileUpload';
import { FileList } from '../components/files/FileList';
import type { BrowseMode } from '../components/folders/FolderTree';
import { Breadcrumb } from '../components/folders/Breadcrumb';
import { CreateFolderModal } from '../components/folders/CreateFolderModal';
import { FolderUploadPermissionsModal } from '../components/folders/FolderUploadPermissionsModal';
import { FileListViewToggle, FileListLayout } from '../components/files/FileListViewToggle';
import type { MimeFileCategory } from '../utils/mimeCategory';
import {
  ExplorerFiltersDrawer,
  countActiveExplorerFilters,
} from '../components/explorer/ExplorerFiltersDrawer';
import { LinkList } from '../components/links/LinkList';
import { Header } from '../components/common/Header';
import { StorageStats } from '../components/common/StorageStats';
import {
  getEffectiveUploadPolicy,
  listFolders,
  type EffectiveUploadPolicyDto,
  type FolderItem,
} from '../services/api/folders.api';
import { isNasAdminUser } from '../utils/roleDisplay';

export const Dashboard = () => {
  const [refreshKey, setRefreshKey] = useState(0);
  const [browseMode, setBrowseMode] = useState<BrowseMode>('mine');
  const [sharedRootId, setSharedRootId] = useState<string | null>(null);
  const [sharedRootNombre, setSharedRootNombre] = useState('');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [fileLayout, setFileLayout] = useState<FileListLayout>('table');
  const [explorerItemCount, setExplorerItemCount] = useState(0);
  const [mimeCategoryFilter, setMimeCategoryFilter] = useState<MimeFileCategory>('all');
  const [explorerSearchQuery, setExplorerSearchQuery] = useState('');
  const [uploadExpanded, setUploadExpanded] = useState(true);
  const [showUploadPolicyModal, setShowUploadPolicyModal] = useState(false);
  const [effectiveUploadPolicy, setEffectiveUploadPolicy] = useState<EffectiveUploadPolicyDto | null>(null);
  const [uploadPolicyNonce, setUploadPolicyNonce] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const uploadPickerApiRef = useRef<{ open: () => void } | null>(null);

  const activeFilterCount = countActiveExplorerFilters(mimeCategoryFilter, browseMode);

  const handleToolbarSubirArchivo = () => {
    setUploadExpanded(true);
    requestAnimationFrame(() => {
      uploadPickerApiRef.current?.open();
    });
  };

  useEffect(() => {
    const user = localStorage.getItem('user');
    if (user) {
      try {
        const userData = JSON.parse(user);
        setIsAdmin(isNasAdminUser(userData));
        setUserId(userData.id ?? null);
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }
  }, []);

  useEffect(() => {
    if (fileLayout === 'table') {
      setUploadExpanded(false);
    } else {
      setUploadExpanded(true);
    }
  }, [fileLayout]);

  useEffect(() => {
    if (browseMode !== 'mine') {
      setEffectiveUploadPolicy(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await getEffectiveUploadPolicy(currentFolderId);
        if (!cancelled) setEffectiveUploadPolicy(res.data);
      } catch {
        if (!cancelled) setEffectiveUploadPolicy(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [browseMode, currentFolderId, uploadPolicyNonce]);

  const handleBrowseMine = () => {
    setBrowseMode('mine');
    setSharedRootId(null);
    setSharedRootNombre('');
    setCurrentFolderId(null);
  };

  const handleBrowseShared = (rootId: string, nombre: string) => {
    setBrowseMode('shared');
    setSharedRootId(rootId);
    setSharedRootNombre(nombre);
    setCurrentFolderId(rootId);
  };

  const loadFolders = async () => {
    try {
      if (browseMode === 'mine') {
        const response = await listFolders(undefined, true);
        setFolders(response.data);
      } else if (sharedRootId) {
        const response = await listFolders(undefined, true, sharedRootId);
        setFolders(response.data);
      } else {
        setFolders([]);
      }
    } catch (err) {
      console.error('Dashboard loadFolders:', err);
    }
  };

  useEffect(() => {
    loadFolders();
  }, [browseMode, sharedRootId, refreshKey]);

  const handleUploadComplete = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const handleFileDeleted = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const handleFolderCreated = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const isSharedView = browseMode === 'shared';
  const currentFolder = currentFolderId
    ? folders.find((f) => f.id === currentFolderId)
    : undefined;
  const isOthersFolder =
    !!currentFolderId &&
    !!currentFolder?.idUsuario &&
    !!userId &&
    currentFolder.idUsuario !== userId;
  const explorerReadOnly = isSharedView || isOthersFolder;

  return (
    <div className="min-h-screen p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-4 sm:mb-6">
          <Header />
        </div>

        {!showLinks && <StorageStats refreshKey={refreshKey} />}

        <div>
          {!showLinks && (
            <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3 sm:gap-4 mb-4 sm:mb-5">
              <label className="sr-only" htmlFor="explorer-buscar-archivo">
                Buscar archivo o carpeta por nombre
              </label>
              <div className="relative flex-1 min-w-[12rem] max-w-md">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#80868b] pointer-events-none"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  id="explorer-buscar-archivo"
                  type="search"
                  autoComplete="off"
                  placeholder="Buscar en esta carpeta…"
                  value={explorerSearchQuery}
                  onChange={(e) => setExplorerSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-sm border border-[#dadce0] rounded-full bg-[#f1f3f4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a73e8]/25 focus:border-[#1a73e8] transition-colors"
                />
              </div>
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                title="Abrir filtros del explorador"
                className={`explorer-filters-toolbar-btn shrink-0${
                  activeFilterCount > 0 ? ' explorer-filters-toolbar-btn--active' : ''
                }`}
              >
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                  />
                </svg>
                <span>Filtros</span>
                {activeFilterCount > 0 ? (
                  <span className="explorer-filters-badge" aria-label={`${activeFilterCount} filtros activos`}>
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
              {!isSharedView && (
              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto lg:justify-end">
                <button
                  type="button"
                  onClick={handleToolbarSubirArchivo}
                  title="Seleccionar archivos para subir"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm px-4 py-2.5 shadow-sm transition-colors min-h-[42px]"
                >
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <span>Subir archivo</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowUploadPolicyModal(true)}
                    title="Permisos y tipos permitidos por carpeta"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-cj-navy hover:brightness-110 text-white font-semibold text-sm px-4 py-2.5 shadow-sm transition-all min-h-[42px]"
                  >
                    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V9a4 4 0 10-8 0v4h8z"
                      />
                    </svg>
                    <span>Permisos</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCreateFolder(true)}
                  title="Nueva carpeta"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-stormy-pale-blue bg-white text-stormy-dark-blue hover:bg-cj-pale/60 hover:border-cj-red/30 font-semibold text-sm px-4 py-2.5 shadow-sm transition-all min-h-[42px]"
                >
                  <svg className="w-5 h-5 shrink-0 text-cj-red" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span className="hidden sm:inline">Nueva carpeta</span>
                  <span className="sm:hidden">Carpeta</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLinks(!showLinks)}
                  title="Ver enlaces públicos"
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border-2 font-semibold text-sm px-4 py-2.5 shadow-sm transition-all min-h-[42px] ${
                    showLinks
                      ? 'border-cj-red bg-cj-red text-white hover:bg-cj-red-hover'
                      : 'border-stormy-pale-blue bg-white text-stormy-dark-blue hover:bg-cj-pale/60 hover:border-cj-red/30'
                  }`}
                >
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                    />
                  </svg>
                  <span className="hidden sm:inline">Enlaces</span>
                  <span className="sm:hidden">Links</span>
                </button>
              </div>
            )}
            {isSharedView && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowLinks(!showLinks)}
                  title="Ver enlaces públicos"
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border-2 font-semibold text-sm px-4 py-2.5 shadow-sm transition-all min-h-[42px] ${
                    showLinks
                      ? 'border-cj-red bg-cj-red text-white hover:bg-cj-red-hover'
                      : 'border-stormy-pale-blue bg-white text-stormy-dark-blue hover:bg-cj-pale/60'
                  }`}
                >
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                    />
                  </svg>
                  <span>Enlaces</span>
                </button>
              </div>
            )}
          </div>
          )}

          {showLinks ? (
            <div className="card">
              <h2 className="text-2xl font-bold mb-6 text-stormy-dark-blue">Mis Enlaces</h2>
              <LinkList />
            </div>
          ) : (
            <>
              {!isSharedView && (
                <details
                  className="card mb-6 [&_summary::-webkit-details-marker]:hidden"
                  open={uploadExpanded}
                  onToggle={(e) => setUploadExpanded(e.currentTarget.open)}
                >
                  <summary className="cursor-pointer flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-gray-100/80 mb-4 list-none select-none">
                    <h2 className="text-xl font-bold text-stormy-dark-blue">Subir archivos</h2>
                    <p className="text-xs text-stormy-blue-grey max-w-xl">
                      Pliega o despliega esta zona cuando necesites más lugar — en vista tabla se contrae sola al entrar para dar prioridad a la lista de archivos.
                    </p>
                  </summary>
                  <FileUpload
                    folderId={currentFolderId}
                    onUploadComplete={handleUploadComplete}
                    effectivePolicy={effectiveUploadPolicy}
                    onPickerApiReady={(api) => {
                      uploadPickerApiRef.current = api;
                    }}
                  />
                </details>
              )}

              {explorerReadOnly && (
                <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/80 px-3 py-2 text-sm text-indigo-900">
                  {isSharedView
                    ? 'Estás viendo una carpeta compartida por otro usuario (solo lectura).'
                    : `Estás viendo archivos de ${currentFolder?.usuarioResponsableNombre ?? 'otro usuario'} de tu unidad (solo lectura).`}
                </div>
              )}

              <div className="card drive-explorer-card !p-0 overflow-hidden border-[#e8eaed] shadow-sm">
                <div className="px-3 sm:px-4 md:px-6 pt-4 sm:pt-5 pb-3 sm:pb-4 border-b border-[#e8eaed] bg-white">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                    <Breadcrumb
                      currentFolderId={currentFolderId}
                      onFolderClick={setCurrentFolderId}
                      browseMode={browseMode}
                      sharedRootId={sharedRootId}
                      sharedRootNombre={sharedRootNombre}
                      allFolders={folders}
                      itemCount={explorerItemCount}
                      className="flex-1 min-w-0"
                    />
                    <FileListViewToggle value={fileLayout} onChange={setFileLayout} />
                  </div>
                </div>
                <div className="px-1 sm:px-2 md:px-4 py-2 sm:py-3 md:py-4">
                <FileList
                  key={`${refreshKey}-${browseMode}-${sharedRootId}-${currentFolderId}`}
                  folderId={currentFolderId}
                  onFileDeleted={handleFileDeleted}
                  onFoldersChanged={handleFileDeleted}
                  onItemCountChange={setExplorerItemCount}
                  rootLabel={isSharedView ? sharedRootNombre || 'Compartidos' : 'Mis archivos'}
                  allFolders={folders}
                  onEnterFolder={setCurrentFolderId}
                  folders={folders.map((f) => ({ id: f.id, nombre: f.nombre }))}
                  readOnly={explorerReadOnly}
                  layout={fileLayout}
                  mimeCategoryFilter={mimeCategoryFilter}
                  searchQuery={explorerSearchQuery}
                  showAdminFileControls={isAdmin && !isSharedView}
                />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {!showLinks && (
        <ExplorerFiltersDrawer
          isOpen={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          mimeCategoryFilter={mimeCategoryFilter}
          onMimeCategoryChange={setMimeCategoryFilter}
          browseMode={browseMode}
          sharedRootId={sharedRootId}
          onBrowseMine={handleBrowseMine}
          onBrowseShared={handleBrowseShared}
          refreshKey={refreshKey}
        />
      )}

      <CreateFolderModal
        isOpen={showCreateFolder && !isSharedView}
        onClose={() => setShowCreateFolder(false)}
        onSuccess={handleFolderCreated}
        parentFolderId={currentFolderId}
      />

      {isAdmin && !isSharedView && (
        <FolderUploadPermissionsModal
          isOpen={showUploadPolicyModal}
          onClose={() => setShowUploadPolicyModal(false)}
          onSaved={() => {
            setUploadPolicyNonce((n) => n + 1);
          }}
          browseFolderId={currentFolderId}
        />
      )}
    </div>
  );
};

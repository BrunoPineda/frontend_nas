import { useState, useEffect } from 'react';
import { FileUpload } from '../components/files/FileUpload';
import { FileList } from '../components/files/FileList';
import { FolderTree, BrowseMode } from '../components/folders/FolderTree';
import { Breadcrumb } from '../components/folders/Breadcrumb';
import { CreateFolderModal } from '../components/folders/CreateFolderModal';
import { LinkList } from '../components/links/LinkList';
import { Header } from '../components/common/Header';
import { StorageStats } from '../components/common/StorageStats';
import { CategoryIcons } from '../components/common/CategoryIcons';
import { listFolders } from '../services/api/folders.api';
import { listFiles as listFilesApi } from '../services/api/files.api';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

export const Dashboard = () => {
  const [refreshKey, setRefreshKey] = useState(0);
  const [browseMode, setBrowseMode] = useState<BrowseMode>('mine');
  const [sharedRootId, setSharedRootId] = useState<string | null>(null);
  const [sharedRootNombre, setSharedRootNombre] = useState('');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [folders, setFolders] = useState<Array<{ id: string; nombre: string }>>([]);
  const [stats, setStats] = useState({
    images: 0,
    documents: 0,
    videos: 0,
    audio: 0,
    other: 0,
  });
  const [userRol, setUserRol] = useState<string | null>(null);

  useEffect(() => {
    const user = localStorage.getItem('user');
    if (user) {
      try {
        const userData = JSON.parse(user);
        setUserRol(userData.rol || null);
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }
  }, []);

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
        setFolders(response.data.map((f) => ({ id: f.id, nombre: f.nombre })));
      } else if (sharedRootId) {
        const response = await listFolders(undefined, true, sharedRootId);
        setFolders(response.data.map((f) => ({ id: f.id, nombre: f.nombre })));
      } else {
        setFolders([]);
      }
    } catch {
      toast.error('Error al cargar carpetas');
    }
  };

  const loadStats = async () => {
    try {
      const response = await listFilesApi();
      const files = response.data;

      const newStats = {
        images: 0,
        documents: 0,
        videos: 0,
        audio: 0,
        other: 0,
      };

      files.forEach((file: { mimeType: string }) => {
        if (file.mimeType.startsWith('image/')) {
          newStats.images++;
        } else if (
          file.mimeType.includes('pdf') ||
          file.mimeType.includes('document') ||
          file.mimeType.includes('text')
        ) {
          newStats.documents++;
        } else if (file.mimeType.startsWith('video/')) {
          newStats.videos++;
        } else if (file.mimeType.startsWith('audio/')) {
          newStats.audio++;
        } else {
          newStats.other++;
        }
      });

      setStats(newStats);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  useEffect(() => {
    loadFolders();
  }, [browseMode, sharedRootId, refreshKey]);

  useEffect(() => {
    loadStats();
  }, [refreshKey]);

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

  return (
    <div className="min-h-screen p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-4 sm:mb-6">
          <Header />
          {userRol === 'ADMIN' && (
            <Link
              to="/admin"
              className="btn-secondary flex items-center justify-center gap-2 text-sm sm:text-base px-3 sm:px-4 py-2"
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="hidden sm:inline">Administración</span>
              <span className="sm:hidden">Admin</span>
            </Link>
          )}
        </div>

        {!showLinks && (
          <>
            <StorageStats refreshKey={refreshKey} />
            <CategoryIcons stats={stats} />
          </>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="lg:col-span-1 order-2 lg:order-1">
            <FolderTree
              browseMode={browseMode}
              sharedRootId={sharedRootId}
              currentFolderId={currentFolderId}
              onBrowseMine={handleBrowseMine}
              onBrowseShared={handleBrowseShared}
              onFolderSelect={setCurrentFolderId}
              refreshKey={refreshKey}
            />
          </div>

          <div className="lg:col-span-3 order-1 lg:order-2">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
              <div className="flex-1 min-w-0">
                <Breadcrumb
                  currentFolderId={currentFolderId}
                  onFolderClick={setCurrentFolderId}
                  browseMode={browseMode}
                  sharedRootId={sharedRootId}
                  sharedRootNombre={sharedRootNombre}
                />
              </div>
              {!isSharedView && (
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => setShowCreateFolder(true)}
                    className="btn-icon"
                    title="Nueva Carpeta"
                    type="button"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                  <button
                    onClick={() => setShowLinks(!showLinks)}
                    className={`btn-icon ${showLinks ? 'bg-stormy-sky-blue text-white' : ''}`}
                    title="Ver Enlaces"
                    type="button"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                      />
                    </svg>
                  </button>
                </div>
              )}
              {isSharedView && (
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => setShowLinks(!showLinks)}
                    className={`btn-icon ${showLinks ? 'bg-stormy-sky-blue text-white' : ''}`}
                    title="Ver Enlaces"
                    type="button"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                      />
                    </svg>
                  </button>
                </div>
              )}
            </div>

            {showLinks ? (
              <div className="card">
                <h2 className="text-2xl font-bold mb-6 text-stormy-dark-blue">Mis Enlaces</h2>
                <LinkList />
              </div>
            ) : (
              <>
                {!isSharedView && (
                  <div className="card mb-6">
                    <h2 className="text-xl font-bold mb-4 text-stormy-dark-blue">Subir Archivos</h2>
                    <FileUpload folderId={currentFolderId} onUploadComplete={handleUploadComplete} />
                  </div>
                )}

                {isSharedView && (
                  <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/80 px-3 py-2 text-sm text-indigo-900">
                    Estás viendo una carpeta compartida por otro usuario (solo lectura).
                  </div>
                )}

                <div className="card">
                  <h2 className="text-xl font-bold mb-4 text-stormy-dark-blue">
                    {isSharedView ? `Archivos compartidos · ${sharedRootNombre}` : 'Mis Archivos'}
                  </h2>
                  <FileList
                    key={`${refreshKey}-${browseMode}-${sharedRootId}-${currentFolderId}`}
                    folderId={currentFolderId}
                    onFileDeleted={handleFileDeleted}
                    folders={folders}
                    readOnly={isSharedView}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <CreateFolderModal
        isOpen={showCreateFolder && !isSharedView}
        onClose={() => setShowCreateFolder(false)}
        onSuccess={handleFolderCreated}
        parentFolderId={currentFolderId}
      />
    </div>
  );
};

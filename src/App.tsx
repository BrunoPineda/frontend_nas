import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { useEffect, useState, useRef, useCallback } from 'react';
import { Toaster } from 'react-hot-toast';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Admin } from './pages/Admin';

const PrivateRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token');
  return token ? <>{children}</> : <Navigate to="/login" />;
};

// Componente para ver archivos públicos por token
const PublicFileView = () => {
  const { token } = useParams<{ token: string }>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fileInfo, setFileInfo] = useState<{
    name: string;
    url: string;
    variant: 'image' | 'video' | 'pdf' | 'audio' | 'downloaded';
  } | null>(null);
  const lastBlobUrlRef = useRef<string | null>(null);

  const revokeBlob = useCallback(() => {
    if (lastBlobUrlRef.current) {
      URL.revokeObjectURL(lastBlobUrlRef.current);
      lastBlobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    const fetchFile = async () => {
      if (!token) {
        setError('Token no válido');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await fetch(`${import.meta.env.VITE_API_URL}/v/${token}`);

        if (!response.ok) {
          let errorMessage = 'Error al acceder al archivo';
          try {
            const errorData = await response.json();
            errorMessage = errorData.error || errorMessage;
          } catch {
            errorMessage = response.statusText || errorMessage;
          }
          setError(errorMessage);
          setLoading(false);
          return;
        }

        const contentType = response.headers.get('content-type') || '';
        const contentDisposition = response.headers.get('content-disposition') || '';
        const fileName =
          contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)?.[1]?.replace(/['"]/g, '') ||
          'archivo';

        revokeBlob();

        if (contentType.startsWith('image/')) {
          const blob = await response.blob();
          const imageUrl = URL.createObjectURL(blob);
          lastBlobUrlRef.current = imageUrl;
          setFileInfo({ name: fileName, url: imageUrl, variant: 'image' });
        } else if (contentType.startsWith('video/')) {
          const blob = await response.blob();
          const videoUrl = URL.createObjectURL(blob);
          lastBlobUrlRef.current = videoUrl;
          setFileInfo({ name: fileName, url: videoUrl, variant: 'video' });
        } else if (contentType.startsWith('audio/')) {
          const blob = await response.blob();
          const audioUrl = URL.createObjectURL(blob);
          lastBlobUrlRef.current = audioUrl;
          setFileInfo({ name: fileName, url: audioUrl, variant: 'audio' });
        } else if (
          contentType.includes('pdf') ||
          contentType === 'application/x-pdf' ||
          (contentType.startsWith('application/octet-stream') && fileName.toLowerCase().endsWith('.pdf'))
        ) {
          const blob = await response.blob();
          const pdfBlob =
            blob.type && blob.type !== 'application/octet-stream'
              ? blob
              : new Blob([blob], { type: 'application/pdf' });
          const pdfUrl = URL.createObjectURL(pdfBlob);
          lastBlobUrlRef.current = pdfUrl;
          setFileInfo({ name: fileName, url: pdfUrl, variant: 'pdf' });
        } else if (
          /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(fileName) &&
          (contentType.startsWith('application/octet-stream') ||
            contentType.includes('octet-stream') ||
            !contentType.trim())
        ) {
          const blob = await response.blob();
          const type =
            fileName.toLowerCase().endsWith('.mp3') || fileName.toLowerCase().endsWith('.m4a')
              ? 'audio/mpeg'
              : fileName.toLowerCase().endsWith('.wav')
                ? 'audio/wav'
                : fileName.toLowerCase().endsWith('.ogg')
                  ? 'audio/ogg'
                  : 'audio/mpeg';
          const audioBlob = new Blob([blob], { type });
          const audioUrl = URL.createObjectURL(audioBlob);
          lastBlobUrlRef.current = audioUrl;
          setFileInfo({ name: fileName, url: audioUrl, variant: 'audio' });
        } else {
          const blob = await response.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          setFileInfo({ name: fileName, url: '', variant: 'downloaded' });
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Error al cargar el archivo');
      } finally {
        setLoading(false);
      }
    };

    fetchFile();
    return () => revokeBlob();
  }, [token, revokeBlob]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stormy-pale-blue via-stormy-sky-blue/20 to-stormy-blue-grey/10 flex items-center justify-center p-4">
        <div className="card max-w-md w-full text-center">
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 border-4 border-stormy-sky-blue border-t-transparent rounded-full animate-spin"></div>
            <div>
              <h2 className="text-xl font-bold text-stormy-dark-blue mb-2">Cargando archivo...</h2>
              <p className="text-stormy-blue-grey">Por favor espera un momento</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stormy-pale-blue via-stormy-sky-blue/20 to-stormy-blue-grey/10 flex items-center justify-center p-4">
        <div className="card max-w-lg w-full text-center shadow-2xl">
          <div className="flex flex-col items-center gap-6">
            <div className="w-24 h-24 bg-gradient-to-br from-red-100 to-red-200 rounded-full flex items-center justify-center shadow-lg">
              <svg className="w-12 h-12 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-stormy-dark-blue">Error al acceder al archivo</h2>
              <div className="bg-stormy-pale-blue/50 rounded-lg p-4 border-2 border-stormy-sky-blue/30">
                <p className="text-stormy-blue-grey text-lg font-medium">{error}</p>
              </div>
            </div>
            <div className="flex gap-3 w-full">
              <button
                onClick={() => window.location.reload()}
                className="btn-secondary flex-1 flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Reintentar
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="btn-primary flex-1 flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                Volver al inicio
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (
    fileInfo &&
    fileInfo.url &&
    (fileInfo.variant === 'image' ||
      fileInfo.variant === 'video' ||
      fileInfo.variant === 'pdf' ||
      fileInfo.variant === 'audio')
  ) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stormy-pale-blue via-stormy-sky-blue/20 to-stormy-blue-grey/10 flex items-center justify-center p-4">
        <div className="card max-w-4xl w-full">
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-xl font-bold text-stormy-dark-blue break-all pr-2">{fileInfo.name}</h2>
            <a
              href={fileInfo.url}
              download={fileInfo.name}
              className="btn-primary flex items-center justify-center gap-2 shrink-0"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Descargar
            </a>
          </div>
          <div className="bg-stormy-pale-blue/30 rounded-xl p-4 border-2 border-stormy-sky-blue">
            {fileInfo.variant === 'image' ? (
              <img
                src={fileInfo.url}
                alt={fileInfo.name}
                className="max-w-full h-auto rounded-lg shadow-lg mx-auto"
              />
            ) : fileInfo.variant === 'video' ? (
              <video
                src={fileInfo.url}
                controls
                playsInline
                preload="metadata"
                className="max-w-full w-full rounded-lg shadow-lg bg-black max-h-[80vh]"
              >
                Tu navegador no admite reproducción de video HTML5.
              </video>
            ) : fileInfo.variant === 'pdf' ? (
              <iframe
                src={fileInfo.url}
                title={fileInfo.name}
                className="w-full min-h-[78vh] rounded-lg shadow-lg border-2 border-stormy-pale-blue bg-white"
              />
            ) : (
              <audio
                src={fileInfo.url}
                controls
                preload="metadata"
                className="w-full rounded-lg shadow-md"
              >
                Tu navegador no admite audio HTML5.
              </audio>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-stormy-pale-blue via-stormy-sky-blue/20 to-stormy-blue-grey/10 flex items-center justify-center p-4">
      <div className="card max-w-md w-full text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-stormy-dark-blue mb-2">Descarga iniciada</h2>
            <p className="text-stormy-blue-grey mb-2">
              El archivo se está descargando automáticamente.
            </p>
            {fileInfo?.name ? (
              <p className="text-sm font-semibold text-stormy-dark-blue break-all mb-4">{fileInfo.name}</p>
            ) : null}
            <button onClick={() => (window.location.href = '/')} className="btn-secondary mt-4">
              Volver al inicio
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/v/:token" element={<PublicFileView />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <Dashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <PrivateRoute>
                <Admin />
              </PrivateRoute>
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster 
        position="top-right"
        toastOptions={{
          style: {
            background: '#6A89A7',
            color: '#fff',
          },
          success: {
            style: {
              background: '#88BDF2',
              color: '#384959',
            },
          },
          error: {
            style: {
              background: '#dc2626',
              color: '#fff',
            },
          },
        }}
      />
    </>
  );
}

export default App;


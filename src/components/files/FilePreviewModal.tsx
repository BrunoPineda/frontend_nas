import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FileItem } from '../../services/api/files.api';
import { downloadFile } from '../../services/api/files.api';
import { getFilePreviewKind, readTextPreview } from '../../utils/filePreview';

interface FilePreviewModalProps {
  file: FileItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export function FilePreviewModal({ file, isOpen, onClose }: FilePreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !file) {
      setLoading(false);
      setError(null);
      setBlobUrl(null);
      setTextContent(null);
      return;
    }

    const kind = getFilePreviewKind(file.mimeType, file.nombre);
    if (kind === 'unsupported') {
      setLoading(false);
      setError('Vista previa no disponible. Descargue el archivo, por favor.');
      setBlobUrl(null);
      setTextContent(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    setLoading(true);
    setError(null);
    setBlobUrl(null);
    setTextContent(null);

    void (async () => {
      try {
        const blob = await downloadFile(file.id);
        if (cancelled) return;

        const typedBlob =
          blob.type && blob.type !== 'application/octet-stream'
            ? blob
            : new Blob([blob], { type: file.mimeType || blob.type });

        if (kind === 'text') {
          const text = await readTextPreview(typedBlob);
          if (cancelled) return;
          setTextContent(text);
        } else {
          objectUrl = URL.createObjectURL(typedBlob);
          if (cancelled) {
            URL.revokeObjectURL(objectUrl);
            return;
          }
          setBlobUrl(objectUrl);
        }
      } catch {
        if (!cancelled) {
          setError('No se pudo cargar la vista previa. Descargue el archivo, por favor.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, file?.id, file?.mimeType, file?.nombre]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  if (!isOpen || !file) return null;

  const kind = getFilePreviewKind(file.mimeType, file.nombre);

  const previewBody = (() => {
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-stormy-blue-grey">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-stormy-pale-blue border-t-cj-red" />
          <p className="text-sm font-medium">Cargando vista previa…</p>
        </div>
      );
    }

    if (error || kind === 'unsupported') {
      return (
        <div className="flex flex-col items-center justify-center gap-4 py-16 px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          </div>
          <p className="text-sm font-medium text-stormy-dark-blue max-w-md">
            {error ?? 'Vista previa no disponible. Descargue el archivo, por favor.'}
          </p>
        </div>
      );
    }

    if (kind === 'text' && textContent != null) {
      return (
        <pre className="max-h-[min(70dvh,640px)] overflow-auto rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs sm:text-sm text-stormy-dark-blue whitespace-pre-wrap break-words font-mono">
          {textContent}
        </pre>
      );
    }

    if (!blobUrl) return null;

    switch (kind) {
      case 'image':
        return (
          <div className="flex items-center justify-center max-h-[min(75dvh,720px)] overflow-auto">
            <img
              src={blobUrl}
              alt={file.nombre}
              className="max-h-[min(75dvh,720px)] max-w-full object-contain rounded-lg shadow-sm"
            />
          </div>
        );
      case 'pdf':
        return (
          <iframe
            src={blobUrl}
            title={file.nombre}
            className="w-full h-[min(75dvh,720px)] rounded-xl border border-gray-200 bg-white"
          />
        );
      case 'video':
        return (
          <video
            src={blobUrl}
            controls
            className="w-full max-h-[min(75dvh,720px)] rounded-xl bg-black"
            playsInline
          >
            Vista previa no disponible. Descargue el archivo, por favor.
          </video>
        );
      case 'audio':
        return (
          <div className="flex flex-col items-center justify-center gap-6 py-10 px-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-yellow-100 text-yellow-700">
              <svg className="h-10 w-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
                />
              </svg>
            </div>
            <audio src={blobUrl} controls className="w-full max-w-lg">
              Vista previa no disponible. Descargue el archivo, por favor.
            </audio>
          </div>
        );
      default:
        return (
          <p className="text-center py-12 text-sm text-stormy-blue-grey">
            Vista previa no disponible. Descargue el archivo, por favor.
          </p>
        );
    }
  })();

  return createPortal(
    <div
      className="fixed inset-0 z-[140] overflow-y-auto bg-stormy-dark-blue/50 p-4 backdrop-blur-[2px] sm:p-6"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex min-h-full justify-center items-start py-2 sm:items-center sm:py-4">
        <div
          role="dialog"
          aria-labelledby="file-preview-title"
          aria-modal="true"
          className="flex w-full max-w-4xl max-h-[min(92dvh,calc(100dvh-2rem))] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="shrink-0 border-b border-gray-100 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 id="file-preview-title" className="font-bold text-stormy-dark-blue truncate">
                Previsualizar
              </h3>
              <p className="text-xs text-stormy-blue-grey truncate" title={file.nombre}>
                {file.nombre}
              </p>
            </div>
            <button type="button" className="btn-secondary text-xs px-3 py-1.5 shrink-0" onClick={onClose}>
              Cerrar
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">{previewBody}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

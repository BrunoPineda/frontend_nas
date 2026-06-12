import { useEffect, useState, useCallback } from 'react';
import {
  getStorageSummary,
  type StorageBreakdownItem,
  type StorageMimeBucket,
} from '../../services/api/files.api';

type StorageStatsProps = {
  /** Incrementar tras subir/borrar archivos para recalcular uso */
  refreshKey?: number;
};

const TIPO_LABELS: Record<StorageMimeBucket, string> = {
  documents: 'Documentos',
  images: 'Imágenes',
  videos: 'Videos',
  audio: 'Audio',
  other: 'Otros',
};

const TIPO_COLORS: Record<StorageMimeBucket, string> = {
  documents: 'bg-emerald-500',
  images: 'bg-sky-500',
  videos: 'bg-violet-500',
  audio: 'bg-amber-500',
  other: 'bg-slate-400',
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
}

function BreakdownRow({
  item,
  totalBytes,
}: {
  item: StorageBreakdownItem;
  totalBytes: number;
}) {
  const pct = totalBytes > 0 ? (item.bytes / totalBytes) * 100 : 0;
  if (item.cantidad === 0 && item.bytes === 0) return null;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium text-stormy-dark-blue">{TIPO_LABELS[item.tipo]}</span>
        <span className="text-stormy-blue-grey shrink-0">
          {formatBytes(item.bytes)}
          <span className="text-stormy-blue-grey/80">
            {' '}
            · {item.cantidad} {item.cantidad === 1 ? 'archivo' : 'archivos'}
          </span>
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-cj-pale overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${TIPO_COLORS[item.tipo]}`}
          style={{ width: `${Math.max(pct, item.bytes > 0 ? 2 : 0)}%` }}
        />
      </div>
      <p className="text-xs text-stormy-blue-grey text-right">{Math.round(pct)}% del espacio usado</p>
    </div>
  );
}

export const StorageStats = ({ refreshKey = 0 }: StorageStatsProps) => {
  const [stats, setStats] = useState({
    totalFiles: 0,
    totalSize: 0,
    limit: 1073741824,
  });
  const [porTipo, setPorTipo] = useState<StorageBreakdownItem[]>([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getStorageSummary();
      const data = response.data;
      setStats({
        totalFiles: data.totalFiles,
        totalSize: data.totalBytes,
        limit: data.limitBytes,
      });
      setPorTipo(data.porTipo);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [refreshKey, loadStats]);

  const percentage = stats.limit > 0 ? (stats.totalSize / stats.limit) * 100 : 0;
  const freeSpace = Math.max(0, stats.limit - stats.totalSize);

  const toggleDetails = () => setDetailsOpen((o) => !o);

  return (
    <div className="card mb-4 sm:mb-6 overflow-hidden">
      <button
        type="button"
        onClick={toggleDetails}
        className="w-full text-left rounded-lg transition-colors hover:bg-cj-pale/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-cj-red/40 -m-0 p-0"
        aria-expanded={detailsOpen}
        aria-controls="storage-details-panel"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h3 className="text-xl sm:text-2xl font-bold text-stormy-dark-blue">Mi Almacenamiento</h3>
              <span className="text-xs font-medium text-cj-red bg-cj-pale px-2 py-0.5 rounded-full">
                {detailsOpen ? 'Ocultar detalle' : 'Más detalles'}
              </span>
            </div>
            <p className="text-stormy-blue-grey text-sm sm:text-base">
              {formatBytes(freeSpace)} disponibles
              {!loading && stats.totalFiles > 0 && (
                <span className="text-stormy-blue-grey/80">
                  {' '}
                  · {stats.totalFiles} {stats.totalFiles === 1 ? 'archivo' : 'archivos'}
                </span>
              )}
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0 flex items-center sm:flex-col gap-2 sm:gap-0">
            <p className="text-2xl sm:text-3xl font-bold text-cj-red">{Math.round(percentage)}%</p>
            <p className="text-stormy-blue-grey text-xs sm:text-sm">usado</p>
            <svg
              className={`w-5 h-5 text-stormy-blue-grey sm:hidden transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        <div className="relative w-full h-3 sm:h-4 bg-cj-pale rounded-full mb-3 sm:mb-4 pointer-events-none">
          <div
            className="absolute top-0 left-0 h-full rounded-full bg-cj-red transition-all duration-500"
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-0 text-stormy-dark-blue pointer-events-none">
          <span className="text-xs sm:text-sm">{formatBytes(stats.totalSize)} usado</span>
          <span className="text-xs sm:text-sm text-stormy-blue-grey">{formatBytes(stats.limit)} total</span>
        </div>
      </button>

      {detailsOpen && (
        <div
          id="storage-details-panel"
          className="mt-4 pt-4 border-t border-gray-100 space-y-4"
          role="region"
          aria-label="Desglose por tipo de archivo"
        >
          <p className="text-sm font-semibold text-stormy-dark-blue">Uso por tipo de archivo</p>
          {loading ? (
            <p className="text-sm text-stormy-blue-grey">Cargando detalle…</p>
          ) : stats.totalFiles === 0 ? (
            <p className="text-sm text-stormy-blue-grey">Aún no tenés archivos almacenados.</p>
          ) : (
            <div className="space-y-4">
              {porTipo.map((item) => (
                <BreakdownRow key={item.tipo} item={item} totalBytes={stats.totalSize} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

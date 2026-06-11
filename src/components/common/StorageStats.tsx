import { useEffect, useState } from 'react';
import { listFiles, type FileItem } from '../../services/api/files.api';

function bytesFromFile(file: FileItem): number {
  const n = file.tamaño;
  return typeof n === 'number' && !Number.isNaN(n) ? n : 0;
}

type StorageStatsProps = {
  /** Incrementar tras subir/borrar archivos para recalcular uso */
  refreshKey?: number;
};

export const StorageStats = ({ refreshKey = 0 }: StorageStatsProps) => {
  const [stats, setStats] = useState({
    totalFiles: 0,
    totalSize: 0,
    limit: 1073741824 // 1GB por defecto
  });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const response = await listFiles();
        const files = response.data;
        
        let totalSize = 0;

        files.forEach((file) => {
          totalSize += bytesFromFile(file);
        });

        setStats(prev => ({
          ...prev,
          totalFiles: files.length,
          totalSize,
          limit: 1073741824
        }));
      } catch (error) {
        console.error('Error loading stats:', error);
      }
    };

    loadStats();
  }, [refreshKey]);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const percentage = (stats.totalSize / stats.limit) * 100;
  const freeSpace = stats.limit - stats.totalSize;

  return (
    <div className="card-gradient mb-4 sm:mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-xl sm:text-2xl font-bold text-white mb-1">Mi Almacenamiento</h3>
          <p className="text-white/80 text-sm sm:text-base">{formatBytes(freeSpace)} disponibles</p>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <p className="text-2xl sm:text-3xl font-bold text-white">{Math.round(percentage)}%</p>
          <p className="text-white/80 text-xs sm:text-sm">usado</p>
        </div>
      </div>
      
      <div className="relative w-full h-3 sm:h-4 bg-white/20 rounded-full mb-3 sm:mb-4">
        <div
          className="absolute top-0 left-0 h-full bg-white rounded-full transition-all duration-500"
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
      
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-0 text-white/90">
        <span className="text-xs sm:text-sm">{formatBytes(stats.totalSize)} usado</span>
        <span className="text-xs sm:text-sm">{formatBytes(stats.limit)} total</span>
      </div>
    </div>
  );
};


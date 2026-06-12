import type { FileItem } from '../services/api/files.api';

export function etiquetaCategoriasArchivo(file: FileItem): string {
  const cats = file.categoriasNas;
  if (!cats?.length) return '—';
  return cats.join(', ');
}

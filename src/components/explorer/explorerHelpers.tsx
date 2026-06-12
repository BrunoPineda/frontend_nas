import type { FolderItem } from '../../services/api/folders.api';

/** Fecha relativa estilo Google Drive: "Hoy", "Ayer", "2 jun", etc. */
export function formatDriveDate(iso: string, withTime = false): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';

    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round((startToday.getTime() - startTarget.getTime()) / 86_400_000);

    if (diffDays === 0) {
      if (withTime) {
        return `Hoy, ${d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`;
      }
      return 'Hoy';
    }
    if (diffDays === 1) return 'Ayer';
    if (diffDays > 1 && diffDays < 7) {
      return d.toLocaleDateString('es-PE', { weekday: 'long' });
    }
    return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
  } catch {
    return '—';
  }
}

export function formatExplorerDate(iso: string, withTime = false): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    if (withTime) {
      return d.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
    }
    return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '—';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Math.round((bytes / k ** i) * 10) / 10} ${sizes[i]}`;
}

export function ownerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function avatarColorFromName(name: string): string {
  const palette = [
    'bg-blue-500',
    'bg-emerald-500',
    'bg-violet-500',
    'bg-amber-500',
    'bg-rose-500',
    'bg-cyan-600',
    'bg-indigo-500',
    'bg-teal-600',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return palette[Math.abs(hash) % palette.length];
}

export function responsableDeFolder(folder: FolderItem): string {
  return (folder.usuarioResponsableNombre && folder.usuarioResponsableNombre.trim()) || '—';
}

export function responsableDeArchivo(file: { usuarioResponsableNombre?: string }): string {
  return (file.usuarioResponsableNombre && file.usuarioResponsableNombre.trim()) || '—';
}

export function OwnerAvatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  const initials = ownerInitials(name);
  const color = avatarColorFromName(name);
  const dim = size === 'md' ? 'w-8 h-8 text-xs' : 'w-6 h-6 text-[10px]';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${color} ${dim}`}
      title={name}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function ResponsableBadge({ nombre }: { nombre: string }) {
  return (
    <span
      className="shrink-0 text-[10px] sm:text-xs font-medium text-stormy-blue-grey bg-stormy-pale-blue/50 rounded-lg px-2 py-1 max-w-[7.5rem] truncate text-right"
      title={nombre}
    >
      {nombre}
    </span>
  );
}

/** Icono carpeta estilo Google Drive (amarillo). */
export function DriveFolderIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 7.5C4 6.12 5.12 5 6.5 5H9.6c.45 0 .88.2 1.17.55l1.23 1.37H17.5C18.88 7 20 8.12 20 9.5V17c0 1.38-1.12 2.5-2.5 2.5h-11C5.12 19.5 4 18.38 4 17V7.5z"
        fill="#FFC107"
        stroke="#E6A800"
        strokeWidth="0.5"
      />
      <path d="M4 8h16v9.5c0 1.1-.9 2-2 2h-12c-1.1 0-2-.9-2-2V8z" fill="#FFCA28" />
    </svg>
  );
}

export function FolderIconSvg({ className = 'w-6 h-6 sm:w-7 sm:h-7 text-cj-red' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
      />
    </svg>
  );
}

/** Icono compacto por tipo MIME para filas de lista. */
export function DriveFileTypeIcon({ mimeType, className = 'w-6 h-6' }: { mimeType: string; className?: string }) {
  if (mimeType.startsWith('image/')) {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden>
        <rect x="4" y="3" width="16" height="18" rx="2" fill="#34A853" />
        <circle cx="9" cy="9" r="2" fill="#fff" opacity="0.9" />
        <path d="M6 17l4-4 3 3 5-6 3 4v3H6z" fill="#fff" opacity="0.85" />
      </svg>
    );
  }
  if (mimeType.includes('pdf')) {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden>
        <rect x="4" y="2" width="16" height="20" rx="2" fill="#EA4335" />
        <text x="12" y="14" textAnchor="middle" fill="#fff" fontSize="6" fontWeight="bold" fontFamily="Arial,sans-serif">
          PDF
        </text>
      </svg>
    );
  }
  if (mimeType.includes('word') || mimeType.includes('document') || mimeType.includes('text')) {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden>
        <rect x="4" y="2" width="16" height="20" rx="2" fill="#4285F4" />
        <rect x="7" y="7" width="10" height="1.5" rx="0.5" fill="#fff" opacity="0.9" />
        <rect x="7" y="10.5" width="10" height="1.5" rx="0.5" fill="#fff" opacity="0.7" />
        <rect x="7" y="14" width="7" height="1.5" rx="0.5" fill="#fff" opacity="0.7" />
      </svg>
    );
  }
  if (mimeType.startsWith('video/')) {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden>
        <rect x="3" y="5" width="18" height="14" rx="2" fill="#9334E6" />
        <path d="M10 9.5v5l5-2.5-5-2.5z" fill="#fff" />
      </svg>
    );
  }
  if (mimeType.startsWith('audio/')) {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden>
        <rect x="4" y="3" width="16" height="18" rx="2" fill="#FBBC04" />
        <path d="M9 16c0 1.1.9 2 2 2s2-.9 2-2V9l3-1.5v8" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (mimeType.includes('sheet') || mimeType.includes('excel')) {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden>
        <rect x="4" y="2" width="16" height="20" rx="2" fill="#0F9D58" />
        <rect x="7" y="7" width="4" height="3" fill="#fff" opacity="0.85" />
        <rect x="13" y="7" width="4" height="3" fill="#fff" opacity="0.65" />
        <rect x="7" y="12" width="4" height="3" fill="#fff" opacity="0.65" />
        <rect x="13" y="12" width="4" height="3" fill="#fff" opacity="0.85" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <rect x="4" y="2" width="16" height="20" rx="2" fill="#9AA0A6" />
      <rect x="7" y="7" width="10" height="1.5" rx="0.5" fill="#fff" opacity="0.85" />
      <rect x="7" y="10.5" width="10" height="1.5" rx="0.5" fill="#fff" opacity="0.65" />
      <rect x="7" y="14" width="7" height="1.5" rx="0.5" fill="#fff" opacity="0.65" />
    </svg>
  );
}

/** Resuelve nombre de carpeta padre para columna ubicación. */
export function nombreCarpetaPadre(
  idPadre: string | null | undefined,
  allFolders: FolderItem[],
  rootLabel: string
): string {
  if (!idPadre) return rootLabel;
  const padre = allFolders.find((f) => f.id === idPadre);
  return padre?.nombre ?? rootLabel;
}

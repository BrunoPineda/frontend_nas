import type { MimeFileCategory } from '../../utils/mimeCategory';

interface DashboardMimeCategoryFilterProps {
  value: MimeFileCategory;
  onChange: (value: MimeFileCategory) => void;
}

const OPTIONS: { value: MimeFileCategory; label: string }[] = [
  { value: 'all', label: 'Todos los tipos' },
  { value: 'documents', label: 'Documentos' },
  { value: 'images', label: 'Imágenes' },
  { value: 'videos', label: 'Videos' },
  { value: 'audio', label: 'Audio' },
  { value: 'other', label: 'Otros' },
];

/** Filtro por tipo MIME en el panel lateral del explorador. */
export function DashboardMimeCategoryFilter({ value, onChange }: DashboardMimeCategoryFilterProps) {
  return (
    <label className="flex flex-col gap-1.5 min-w-0 w-full">
      <span className="text-xs font-medium text-stormy-blue-grey">Tipo de contenido</span>
      <select
        aria-label="Filtrar archivos por tipo de contenido (documento, imagen, vídeo…)"
        title="Filtrar archivos por tipo de contenido"
        className="input-field text-sm py-2 pr-9 w-full"
        value={value}
        onChange={(e) => onChange(e.target.value as MimeFileCategory)}
      >
        {OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

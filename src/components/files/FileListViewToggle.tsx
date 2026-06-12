export type FileListLayout = 'grid' | 'table';

interface FileListViewToggleProps {
  value: FileListLayout;
  onChange: (layout: FileListLayout) => void;
}

const btn =
  'flex h-9 w-9 sm:h-9 sm:w-9 items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cj-red focus-visible:ring-offset-2';

/** Bloques · tabla tipo explorador. */
export function FileListViewToggle({ value, onChange }: FileListViewToggleProps) {
  const active = `${btn} bg-cj-red text-white shadow-sm`;
  const inactive = `${btn} text-stormy-dark-blue hover:bg-gray-50`;

  return (
    <div
      className="inline-flex flex-wrap justify-end items-center rounded-xl border border-gray-200 bg-white p-1 shadow-sm gap-0.5"
      role="group"
      aria-label="Cambiar vista de explorador"
    >
      <button
        type="button"
        aria-pressed={value === 'grid'}
        aria-label="Vista en bloques"
        title="Vista en bloques"
        onClick={() => onChange('grid')}
        className={value === 'grid' ? active : inactive}
      >
        <svg className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h6v6H4V6zm10 0h6v6h-6V6zM4 16h6v6H4v-6zm10 0h6v6h-6v-6z" />
        </svg>
      </button>
      <button
        type="button"
        aria-pressed={value === 'table'}
        aria-label="Vista lista estilo explorador"
        title="Vista lista"
        onClick={() => onChange('table')}
        className={value === 'table' ? active : inactive}
      >
        <svg className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 5h16v6H4V5zm0 8h16v6H4v-6zm4-6v4h8V7H8zm0 8v4h8v-4H8"
          />
        </svg>
      </button>
    </div>
  );
}

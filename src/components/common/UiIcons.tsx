import type { ReactNode } from 'react';

type IconProps = {
  className?: string;
};

const stroke = {
  fill: 'none' as const,
  stroke: 'currentColor',
  viewBox: '0 0 24 24',
  'aria-hidden': true,
};

export function IconFolder({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg className={className} {...stroke}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
  );
}

export function IconPhoto({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg className={className} {...stroke}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  );
}

export function IconVideo({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg className={className} {...stroke}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
      />
    </svg>
  );
}

export function IconDocument({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg className={className} {...stroke}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
      />
    </svg>
  );
}

export function IconArchive({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg className={className} {...stroke}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
      />
    </svg>
  );
}

/** Icono en pastilla de color para opciones de tipo de archivo. */
export function FileTypeOptionIcon({
  icon,
  bgClass,
  textClass,
}: {
  icon: ReactNode;
  bgClass: string;
  textClass: string;
}) {
  return (
    <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${bgClass}`}>
      <span className={textClass}>{icon}</span>
    </span>
  );
}

import { useEffect, useRef, useLayoutEffect, useState, useCallback, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type DriveMenuItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'default' | 'danger';
  dividerBefore?: boolean;
};

const MENU_MIN_W = 240;
const VIEWPORT_PAD = 8;
const GAP = 4;

function MoreVertIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
    </svg>
  );
}

function computeMenuCoords(
  anchor: HTMLElement,
  menu: HTMLElement,
  floatingPosition: { x: number; y: number } | null
): { left: number; top: number } {
  const menuW = menu.offsetWidth || MENU_MIN_W;
  const menuH = menu.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left: number;
  let top: number;

  if (floatingPosition) {
    left = floatingPosition.x;
    top = floatingPosition.y;
  } else {
    const rect = anchor.getBoundingClientRect();
    left = rect.right - menuW;
    top = rect.bottom + GAP;

    if (top + menuH > vh - VIEWPORT_PAD) {
      const above = rect.top - menuH - GAP;
      if (above >= VIEWPORT_PAD) {
        top = above;
      } else {
        top = Math.max(VIEWPORT_PAD, vh - menuH - VIEWPORT_PAD);
      }
    }
  }

  left = Math.max(VIEWPORT_PAD, Math.min(left, vw - menuW - VIEWPORT_PAD));
  top = Math.max(VIEWPORT_PAD, Math.min(top, vh - menuH - VIEWPORT_PAD));

  return { left, top };
}

type DriveRowMenuTriggerProps = {
  isOpen: boolean;
  onOpen: (anchor: HTMLElement) => void;
};

/** Botón ⋮ por fila (sin portal propio). */
export function DriveRowMenuTrigger({ isOpen, onOpen }: DriveRowMenuTriggerProps) {
  return (
    <div
      className={`drive-row-menu-wrap${isOpen ? ' drive-row-menu-wrap--open' : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="drive-row-menu-trigger"
        onClick={(e) => {
          e.stopPropagation();
          onOpen(e.currentTarget);
        }}
        aria-label="Más acciones"
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        <MoreVertIcon />
      </button>
    </div>
  );
}

type DriveContextMenuPanelProps = {
  items: DriveMenuItem[];
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  floatingPosition?: { x: number; y: number } | null;
  onClose: () => void;
};

/** Un solo menú flotante para toda la lista. */
export function DriveContextMenuPanel({
  items,
  isOpen,
  anchorEl,
  floatingPosition = null,
  onClose,
}: DriveContextMenuPanelProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);

  const reposition = useCallback(() => {
    const menu = menuRef.current;
    if (!menu) return;

    if (floatingPosition) {
      setCoords(computeMenuCoords(menu, menu, floatingPosition));
      return;
    }

    if (!anchorEl || !document.contains(anchorEl)) {
      onClose();
      return;
    }

    setCoords(computeMenuCoords(anchorEl, menu, null));
  }, [floatingPosition, anchorEl, onClose]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    reposition();
  }, [isOpen, floatingPosition, items, anchorEl, reposition]);

  useEffect(() => {
    if (!isOpen) return;

    const onScroll = (e: Event) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target)) return;
      reposition();
    };

    const onResize = () => reposition();

    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [isOpen, reposition]);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      onClose();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, anchorEl]);

  if (!isOpen || items.length === 0) return null;

  return createPortal(
    <div
      ref={menuRef}
      className="drive-context-menu"
      style={{
        position: 'fixed',
        left: coords?.left ?? -9999,
        top: coords?.top ?? -9999,
        visibility: coords ? 'visible' : 'hidden',
        zIndex: 9999,
      }}
      role="menu"
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {items.map((item) => (
        <div key={item.id}>
          {item.dividerBefore && <div className="drive-context-menu-divider" role="separator" />}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={`drive-context-menu-item${item.variant === 'danger' ? ' drive-context-menu-item--danger' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              if (item.disabled) return;
              onClose();
              item.onClick();
            }}
          >
            {item.icon ? <span className="drive-context-menu-icon">{item.icon}</span> : null}
            <span className="truncate">{item.label}</span>
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}

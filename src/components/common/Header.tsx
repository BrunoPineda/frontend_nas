import { useState, useEffect, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { isMicrofrontendEmbed } from '../../config/appMode';
import { isNasAdminUser, sessionRolBadgeLabel } from '../../utils/roleDisplay';

/** Saludo según la hora local (zona del navegador). */
function saludoSegunHora(date = new Date()): string {
  const h = date.getHours();
  // 06:00–11:59 → Buenos días · 12:00–19:59 → Buenas tardes · resto → Buenas noches (madrugada incl.)
  if (h >= 6 && h < 12) {
    return 'Buenos días';
  }
  if (h >= 12 && h < 20) {
    return 'Buenas tardes';
  }
  return 'Buenas noches';
}

interface HeaderProps {
  onSearchClick?: () => void;
  /** Área opcional centrada entre el saludo/usuario y las acciones (p. ej. filtro por categoría). */
  centerSlot?: ReactNode;
}

export const Header = ({ onSearchClick, centerSlot }: HeaderProps) => {
  const [greeting, setGreeting] = useState(() => saludoSegunHora());
  const [userName, setUserName] = useState('Usuario');
  const navigate = useNavigate();

  useEffect(() => {
    setGreeting(saludoSegunHora());

    const user = localStorage.getItem('user');
    if (user) {
      try {
        const userData = JSON.parse(user);
        setUserName(userData.nombre || 'Usuario');
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    toast.success('Sesión cerrada exitosamente');
    navigate('/login');
  };

  const user = localStorage.getItem('user');
  let userData: { rol?: string; rolDisplay?: string } | null = null;
  if (user) {
    try {
      userData = JSON.parse(user);
    } catch (e) {
      console.error('Error parsing user data:', e);
    }
  }
  const userRolBadge = sessionRolBadgeLabel(userData);
  const isAdmin = isNasAdminUser(userData);
  const embedded = isMicrofrontendEmbed();

  return (
    <div
      className={`flex flex-col xl:flex-row xl:items-start gap-3 sm:gap-4 w-full min-w-0 ${
        embedded ? 'xl:justify-end' : 'xl:justify-between'
      }`}
    >
      {!embedded && (
        <div className="flex-1 min-w-0 xl:max-w-[min(100%,42rem)]">
          <h1 className="text-2xl sm:text-3xl font-bold text-stormy-dark-blue mb-1 truncate">
            {greeting}
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-stormy-blue-grey text-base sm:text-lg truncate">
              {userName}
            </p>
            {userRolBadge && (
              <span className="px-2 py-1 text-xs sm:text-sm bg-cj-red text-white rounded-full font-medium">
                {userRolBadge}
              </span>
            )}
          </div>
        </div>
      )}
      {centerSlot && (
        <div className="flex-shrink-0 w-full xl:w-auto xl:max-w-sm flex xl:justify-end">{centerSlot}</div>
      )}
      <div className="flex items-center gap-2 shrink-0 xl:self-center xl:justify-end xl:min-w-fit">
        {onSearchClick && (
          <button
            onClick={onSearchClick}
            className="btn-icon"
            aria-label="Buscar"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        )}
        {isAdmin && (
          <>
            <Link
              to="/admin"
              className="btn-secondary flex items-center justify-center gap-2 text-sm sm:text-base px-3 sm:px-4 py-2 rounded-lg shrink-0"
              title="Panel de administración"
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="hidden sm:inline">Administración</span>
              <span className="sm:hidden">Admin</span>
            </Link>
            <Link
              to="/auditoria"
              className="btn-secondary flex items-center justify-center gap-2 text-sm px-3 sm:px-4 py-2 rounded-lg shrink-0"
              title="Auditoría de archivos"
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
              <span className="hidden sm:inline">Auditoría</span>
            </Link>
          </>
        )}
        {!embedded && (
          <button
            onClick={handleLogout}
            className="btn-icon text-red-500 hover:bg-red-50"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};


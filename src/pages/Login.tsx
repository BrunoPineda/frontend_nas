import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { login, syncExternalUser } from '../services/api/auth.api';
import logoImage from '../media/logo.jpg';

const CONECTAJUNTOS_URL = import.meta.env.VITE_CONECTAJUNTOS_URL || 'http://localhost:3005';
const NAS_SSO_FLAG = import.meta.env.VITE_NAS_SSO_FLAG || 'NAS_SSO_2026';

function saludoSegunHora(date = new Date()): string {
  const h = date.getHours();
  if (h >= 6 && h < 12) return 'Buenos días';
  if (h >= 12 && h < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

export const Login = () => {
  const [documento, setDocumento] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingSso, setCheckingSso] = useState(true);
  const navigate = useNavigate();

  const greeting = useMemo(() => saludoSegunHora(), []);

  useEffect(() => {
    document.title = 'Iniciar sesión · Almacenamiento';
  }, []);

  // ─── Auto-login SSO ConectaJuntos ────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const tryAutoLogin = async () => {
      try {
        const res = await fetch(`${CONECTAJUNTOS_URL}/Workers/Obtener_DatosSesion`, {
          signal: AbortSignal.timeout(3000),
          headers: { 'X-NAS-SSO-Flag': NAS_SSO_FLAG },
        });

        if (!res.ok) throw new Error('No SSO');

        const data = await res.json();

        // El microservicio devuelve { IdResultado: 0, Datos: { ... } } cuando hay sesión
        const coduser = data.Datos?.coduser;
        if (cancelled || data.IdResultado !== 0 || !coduser) {
          return;
        }

        toast.loading('Detectando sesión institucional…', { id: 'sso' });

        const syncResult = await syncExternalUser({
          dniEncrypted: coduser,
          ssoFlag: NAS_SSO_FLAG,
        });

        if (cancelled) return;

        if (syncResult.success && syncResult.data) {
          localStorage.setItem('token', syncResult.data.token);
          localStorage.setItem('refreshToken', syncResult.data.refreshToken);
          localStorage.setItem('user', JSON.stringify(syncResult.data.user));

          toast.success(
            `¡Bienvenido, ${syncResult.data.user.nombre}! (sesión ConectaJuntos)`,
            { id: 'sso', duration: 3000 }
          );
          navigate('/');
        }
      } catch (error: unknown) {
        const err = error as { response?: { data?: { error?: string }; status?: number } };
        const msg = err.response?.data?.error;
        if (err.response?.status === 403 && msg) {
          toast.error(msg, { id: 'sso', duration: 6000 });
        }
        // Sin SSO o microservicio no disponible → login manual
      } finally {
        if (!cancelled) setCheckingSso(false);
      }
    };

    tryAutoLogin();
    return () => { cancelled = true; };
  }, [navigate]);
  // ─────────────────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await login({ documento: documento.trim(), password });

      if (response.success && response.data) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('refreshToken', response.data.refreshToken);
        localStorage.setItem('user', JSON.stringify(response.data.user));

        toast.success(`Bienvenido, ${response.data.user.nombre}`);
        navigate('/');
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || 'Error al iniciar sesión';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-white">
      <div className="card w-full max-w-md shadow-2xl border border-cj-pale">
        <div className="text-center mb-6">
          <p className="mb-3 text-sm font-semibold tracking-wide">
            <span className="text-cj-red text-lg sm:text-xl">Conecta</span>{' '}
            <span className="text-cj-navy text-lg sm:text-xl">Juntos</span>
          </p>
          <div className="flex items-center justify-center mx-auto mb-5">
            <img src={logoImage} alt="Logo" className="w-28 h-28 sm:w-32 sm:h-32 object-contain" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-cj-navy mb-1">
            ¡{greeting}!{' '}
            <span className="inline-block" aria-hidden>
              👋
            </span>
          </h1>
          <p className="text-stormy-blue-grey text-sm sm:text-base mt-2">
            Inicia sesión en tu cuenta para acceder al almacenamiento.
          </p>

          {/* Indicador de verificación SSO */}
          {checkingSso && (
            <div className="flex items-center justify-center gap-2 mt-3 text-xs text-stormy-blue-grey animate-pulse">
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              Verificando sesión institucional…
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-stormy-blue-grey">
              DNI o número de documento
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={documento}
              onChange={(e) => setDocumento(e.target.value.replace(/\s/g, ''))}
              className="input-field"
              placeholder="Ej. 76455600"
              autoComplete="username"
              required
            />
          </div>
          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-stormy-blue-grey">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading || checkingSso}
            className="btn-primary w-full rounded-lg py-3.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Iniciando sesión...' : checkingSso ? 'Verificando…' : 'Iniciar sesión'}
          </button>
        </form>
      </div>
    </div>
  );
};

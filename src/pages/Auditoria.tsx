import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  exportAuditFilesXlsxBlob,
  listFileAuditLogs,
  type FileAuditLogItem,
} from '../services/api/admin.api';
import { isMicrofrontendEmbed } from '../config/appMode';
import { isNasAdminUser } from '../utils/roleDisplay';

function leerEsAdmin(): boolean {
  const raw = localStorage.getItem('user');
  if (!raw) return false;
  try {
    return isNasAdminUser(JSON.parse(raw));
  } catch {
    return false;
  }
}

const ACCION_OPTS = [
  { value: '', label: 'Todas las acciones' },
  { value: 'ARCHIVO_ELIMINADO', label: 'Eliminar archivo (hist.)' },
  { value: 'ARCHIVO_INACTIVADO', label: 'Inactivar archivo' },
  { value: 'ARCHIVO_REACTIVADO', label: 'Recuperar archivo' },
  { value: 'ARCHIVO_SUBIDO', label: 'Subir archivo' },
  { value: 'ARCHIVO_VIGENCIA_ACTUALIZADA', label: 'Actualizar vigencia de archivo' },
  { value: 'CARPETA_INACTIVADA', label: 'Inactivar carpeta' },
  { value: 'CARPETA_REACTIVADA', label: 'Recuperar carpeta' },
] as const;

function etiquetaAccion(codigo: string): string {
  if (codigo === 'ARCHIVO_ELIMINADO') return 'Eliminar archivo (hist.)';
  if (codigo === 'ARCHIVO_INACTIVADO') return 'Inactivar archivo';
  if (codigo === 'ARCHIVO_REACTIVADO') return 'Recuperar archivo';
  if (codigo === 'ARCHIVO_SUBIDO') return 'Subir archivo';
  if (codigo === 'ARCHIVO_VIGENCIA_ACTUALIZADA') return 'Actualizar vigencia de archivo';
  if (codigo === 'CARPETA_INACTIVADA') return 'Inactivar carpeta';
  if (codigo === 'CARPETA_REACTIVADA') return 'Recuperar carpeta';
  return codigo;
}

const DETALLE_ETIQUETAS: Record<string, string> = {
  nombreOriginal: 'Nombre original',
  nombreCarpeta: 'Nombre carpeta',
  mimeType: 'Tipo MIME',
  tamanoBytes: 'Tamaño del archivo',
  idUsuarioPropietario: 'ID usuario propietario',
  rutasArchivo: 'Ruta del archivo',
  rutaArchivo: 'Ruta del archivo',
  areasNasFisicas: 'Áreas físicas (registro anterior)',
  idPadre: 'ID carpeta padre',
  carpetasInactivadas: 'Carpetas inactivadas',
  modoAdmin: 'Modo administrador',
};

const DETALLE_ORDEN = [
  'nombreOriginal',
  'rutasArchivo',
  'rutaArchivo',
  'areasNasFisicas',
  'mimeType',
  'tamanoBytes',
  'idUsuarioPropietario',
  'nombreCarpeta',
  'idPadre',
  'carpetasInactivadas',
  'modoAdmin',
] as const;

function parsearDetalleJson(detalle: string | null): { objeto: Record<string, unknown> | null; texto: string } {
  const t = detalle?.trim() ?? '';
  if (!t) return { objeto: null, texto: '' };
  try {
    const o = JSON.parse(t) as unknown;
    if (o !== null && typeof o === 'object' && !Array.isArray(o)) {
      return { objeto: o as Record<string, unknown>, texto: t };
    }
  } catch {
    /* texto plano o JSON inválido */
  }
  return { objeto: null, texto: t };
}

function formatearValorDetalle(clave: string, valor: unknown): string {
  if (valor === null || valor === undefined) return '—';
  if (clave === 'tamanoBytes') {
    const n = typeof valor === 'number' ? valor : Number(String(valor).replace(/\s/g, ''));
    if (!Number.isNaN(n)) {
      return `${n.toLocaleString('es-PE')} bytes (${(n / 1024).toFixed(1)} KB aprox.)`;
    }
  }
  if (clave === 'rutasArchivo' && Array.isArray(valor)) {
    return valor.map(String).join('\n');
  }
  if (clave === 'areasNasFisicas' && Array.isArray(valor)) {
    return valor.map(String).join(', ');
  }
  return String(valor);
}

function nombreDesdeContentDisposition(cd: string | undefined): string | null {
  if (!cd) return null;
  const mStar = cd.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (mStar) {
    try {
      return decodeURIComponent(mStar[1].trim()).replace(/^"+|"+$/g, '');
    } catch {
      return mStar[1].trim();
    }
  }
  const mQ = cd.match(/filename="([^"]+)"/i);
  if (mQ) return mQ[1].trim();
  const mPlain = cd.match(/filename=([^;\n]+)/i);
  return mPlain ? mPlain[1].trim().replace(/^"+|"+$/g, '') : null;
}

export const Auditoria = () => {
  const navigate = useNavigate();
  const [isAdmin] = useState(() => leerEsAdmin());
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<FileAuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [accion, setAccion] = useState('');
  const [buscar, setBuscar] = useState('');
  const [buscarDebounced, setBuscarDebounced] = useState('');
  /** Fila cuyo detalle se muestra en el modal */
  const [filaDetalle, setFilaDetalle] = useState<FileAuditLogItem | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilaDetalle(null);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setBuscarDebounced(buscar.trim()), 400);
    return () => clearTimeout(t);
  }, [buscar]);

  const load = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await listFileAuditLogs({
        page,
        limit,
        accion: accion || undefined,
        buscar: buscarDebounced || undefined,
      });
      setItems(res.data);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'No se pudo cargar la auditoría';
      toast.error(msg);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, page, limit, accion, buscarDebounced]);

  useEffect(() => {
    load();
  }, [load]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen p-4 md:p-8 flex items-center justify-center">
        <div className="card max-w-md text-center p-8">
          <p className="text-stormy-dark-blue font-semibold mb-4">No tienes acceso a esta sección.</p>
          <Link to="/" className="btn-primary inline-block">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    toast.success('Sesión cerrada exitosamente');
    navigate('/login');
  };

  const handleDescargarExcel = async () => {
    setExporting(true);
    try {
      const res = await exportAuditFilesXlsxBlob({
        accion: accion || undefined,
        buscar: buscarDebounced || undefined,
      });
      const ct = String(res.headers['content-type'] || '');
      const blob = res.data;
      if (ct.includes('application/json')) {
        try {
          const j = JSON.parse(await blob.text()) as { error?: string };
          toast.error(j.error || 'No se pudo exportar');
        } catch {
          toast.error('No se pudo exportar');
        }
        return;
      }
      const nombre =
        nombreDesdeContentDisposition(res.headers['content-disposition']) ||
        `auditoria-archivos-${new Date().toISOString().slice(0, 10)}.xlsx`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Excel descargado correctamente');
    } catch (e: unknown) {
      const resp = e as {
        response?: { data?: Blob };
      };
      let mensaje = 'No se pudo descargar el archivo';
      if (resp.response?.data instanceof Blob) {
        try {
          const t = await resp.response.data.text();
          const j = JSON.parse(t) as { error?: string };
          if (j.error) mensaje = j.error;
        } catch {
          /* noop */
        }
      }
      toast.error(mensaje);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/" className="btn-icon shrink-0" title="Volver al Dashboard">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-stormy-dark-blue truncate">Auditoría de archivos</h1>
              <p className="text-stormy-blue-grey text-sm sm:text-base">
                Subidas y eliminaciones de archivos (IP, usuario y detalle).
              </p>
            </div>
          </div>
          {!isMicrofrontendEmbed() && (
            <button
              type="button"
              onClick={handleLogout}
              className="btn-icon text-red-500 hover:bg-red-50 self-end sm:self-auto"
              title="Cerrar sesión"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          )}
        </div>

        <section className="card p-4 sm:p-6 mb-6 space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-end lg:flex-wrap">
            <div className="flex-1 min-w-[12rem]">
              <label className="block text-xs font-semibold uppercase tracking-wide text-stormy-blue-grey mb-1">
                Buscar
              </label>
              <input
                type="search"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-stormy-dark-blue"
                placeholder="Usuario, correo, ID de archivo…"
                value={buscar}
                onChange={(e) => {
                  setBuscar(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="w-full sm:w-auto min-w-[10rem]">
              <label className="block text-xs font-semibold uppercase tracking-wide text-stormy-blue-grey mb-1">
                Acción
              </label>
              <select
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-stormy-dark-blue"
                value={accion}
                onChange={(e) => {
                  setAccion(e.target.value);
                  setPage(1);
                }}
              >
                {ACCION_OPTS.map((o) => (
                  <option key={o.value || 'all'} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2 w-full lg:w-auto">
              <button
                type="button"
                className="btn-secondary px-4 py-2 inline-flex items-center justify-center gap-2"
                onClick={() => load()}
                disabled={loading}
              >
                Actualizar
              </button>
              <button
                type="button"
                className="btn-secondary px-4 py-2 inline-flex items-center justify-center gap-2"
                onClick={handleDescargarExcel}
                disabled={loading || exporting}
                title="Excel (.xlsx) con hasta 15 000 registros según los filtros actuales"
              >
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                {exporting ? 'Generando…' : 'Descargar Excel'}
              </button>
            </div>
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center gap-2">
            <h2 className="font-semibold text-stormy-dark-blue">Registros</h2>
            <span className="text-sm text-stormy-blue-grey">{total} total</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-stormy-pale-blue/40 text-stormy-dark-blue">
                <tr>
                  <th className="px-3 py-2 font-semibold whitespace-nowrap">Fecha</th>
                  <th className="px-3 py-2 font-semibold">Usuario</th>
                  <th className="px-3 py-2 font-semibold">Acción</th>
                  <th className="px-3 py-2 font-semibold">ID archivo</th>
                  <th className="px-3 py-2 font-semibold whitespace-nowrap">IP</th>
                  <th className="px-3 py-2 font-semibold min-w-[8rem]">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-stormy-blue-grey">
                      Cargando…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-stormy-blue-grey">
                      No hay registros.
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr key={row.idAuditoria} className="border-t border-gray-100 hover:bg-gray-50/80">
                      <td className="px-3 py-2 whitespace-nowrap text-stormy-blue-grey">
                        {new Date(row.fechaRegistro).toLocaleString('es-PE')}
                      </td>
                      <td className="px-3 py-2">
                        <div className="text-stormy-dark-blue font-medium truncate max-w-[14rem]" title={row.usuarioNombre || ''}>
                          {row.usuarioNombre || '—'}
                        </div>
                        <div className="text-xs text-stormy-blue-grey truncate max-w-[14rem]" title={row.usuarioEmail || ''}>
                          {row.usuarioEmail || row.idUsuario || '—'}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={
                            row.tipoAccion === 'ARCHIVO_SUBIDO'
                              ? 'inline-block px-2 py-0.5 rounded-full text-xs bg-stormy-dark-blue text-white'
                              : row.tipoAccion === 'ARCHIVO_REACTIVADO'
                              ? 'inline-block px-2 py-0.5 rounded-full text-xs bg-teal-100 text-teal-900'
                              : 'inline-block px-2 py-0.5 rounded-full text-xs bg-gray-200 text-stormy-dark-blue'
                          }
                        >
                          {etiquetaAccion(row.tipoAccion)}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-xs break-all max-w-[10rem]" title={row.idArchivo || ''}>
                        {row.idArchivo ? `${row.idArchivo.slice(0, 8)}…` : '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{row.ip || '—'}</td>
                      <td className="px-3 py-2">
                        {row.detalle?.trim() ? (
                          <button
                            type="button"
                            className="btn-secondary inline-flex items-center gap-1.5 text-xs px-3 py-1.5 whitespace-nowrap"
                            onClick={() => setFilaDetalle(row)}
                          >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                            Ver detalle
                          </button>
                        ) : (
                          <span className="text-xs text-stormy-blue-grey">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-gray-100 flex justify-between items-center gap-2">
              <button
                type="button"
                className="btn-secondary text-sm px-3 py-1.5 disabled:opacity-50"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Anterior
              </button>
              <span className="text-sm text-stormy-blue-grey">
                Página {page} de {totalPages}
              </span>
              <button
                type="button"
                className="btn-secondary text-sm px-3 py-1.5 disabled:opacity-50"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente
              </button>
            </div>
          )}
        </section>

        {filaDetalle && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auditoria-detalle-titulo"
            onClick={(e) => {
              if (e.target === e.currentTarget) setFilaDetalle(null);
            }}
          >
            <div
              className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[85vh] overflow-hidden flex flex-col border border-gray-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-3 bg-stormy-pale-blue/30">
                <div className="min-w-0">
                  <h2 id="auditoria-detalle-titulo" className="text-lg font-bold text-stormy-dark-blue">
                    Detalle del registro
                  </h2>
                  <p className="text-xs text-stormy-blue-grey mt-1">
                    {new Date(filaDetalle.fechaRegistro).toLocaleString('es-PE')} · {etiquetaAccion(filaDetalle.tipoAccion)}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-icon shrink-0 text-stormy-blue-grey hover:bg-gray-100"
                  onClick={() => setFilaDetalle(null)}
                  aria-label="Cerrar"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="px-5 py-4 overflow-y-auto text-sm space-y-4">
                <dl className="grid gap-3 text-stormy-dark-blue">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-stormy-blue-grey">ID auditoría</dt>
                    <dd className="font-mono text-xs break-all mt-0.5">{filaDetalle.idAuditoria}</dd>
                  </div>
                  {filaDetalle.idArchivo ? (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-stormy-blue-grey">ID archivo</dt>
                      <dd className="font-mono text-xs break-all mt-0.5">{filaDetalle.idArchivo}</dd>
                    </div>
                  ) : null}
                  {(() => {
                    const { objeto, texto } = parsearDetalleJson(filaDetalle.detalle);
                    if (objeto && Object.keys(objeto).length > 0) {
                      const clavesOrdenadas = [
                        ...DETALLE_ORDEN.filter((k) => k in objeto),
                        ...Object.keys(objeto).filter(
                          (k) => !DETALLE_ORDEN.includes(k as (typeof DETALLE_ORDEN)[number])
                        ),
                      ];
                      return clavesOrdenadas.map((clave) => {
                        const valor = objeto[clave];
                        const esRuta = clave === 'rutasArchivo' || clave === 'rutaArchivo';
                        return (
                          <div key={clave}>
                            <dt className="text-xs font-semibold uppercase tracking-wide text-stormy-blue-grey">
                              {DETALLE_ETIQUETAS[clave] ?? clave}
                            </dt>
                            <dd
                              className={`mt-0.5 break-words${esRuta ? ' font-mono text-xs whitespace-pre-wrap' : ''}`}
                            >
                              {formatearValorDetalle(clave, valor)}
                            </dd>
                          </div>
                        );
                      });
                    }
                    if (texto) {
                      return (
                        <div>
                          <dt className="text-xs font-semibold uppercase tracking-wide text-stormy-blue-grey mb-1">
                            Contenido
                          </dt>
                          <dd>
                            <pre className="text-xs bg-gray-50 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap font-mono text-stormy-dark-blue border border-gray-100">
                              {texto}
                            </pre>
                          </dd>
                        </div>
                      );
                    }
                    return (
                      <p className="text-stormy-blue-grey text-sm">Sin datos adicionales.</p>
                    );
                  })()}
                </dl>
              </div>
              <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/80 flex justify-end">
                <button type="button" className="btn-primary text-sm px-4 py-2" onClick={() => setFilaDetalle(null)}>
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

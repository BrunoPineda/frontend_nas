import { useEffect, useState } from 'react';
import { listLinks, revokeLink, LinkItem } from '../../services/api/links.api';
import toast from 'react-hot-toast';

export const LinkList = () => {
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLinks = async () => {
    try {
      setLoading(true);
      const response = await listLinks();
      setLinks(response.data);
    } catch (error: any) {
      toast.error('Error al cargar enlaces');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLinks();
  }, []);

  const handleRevoke = async (id: string) => {
    if (!confirm('¿Estás seguro de revocar este enlace?')) return;

    try {
      await revokeLink(id);
      toast.success('Enlace revocado');
      loadLinks();
    } catch (error: any) {
      toast.error('Error al revocar enlace');
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('Enlace copiado');
  };

  const formatDate = (date: string | null) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('es-ES');
  };

  if (loading) {
    return <div className="text-center py-8 text-stormy-blue-grey">Cargando enlaces...</div>;
  }

  if (links.length === 0) {
    return <div className="text-center py-8 text-stormy-blue-grey">No hay enlaces creados</div>;
  }

  return (
    <div className="space-y-4">
      {links.map((link) => (
        <div key={link.id} className="card p-4 hover:shadow-lg transition-shadow">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  link.esTemporal 
                    ? 'bg-yellow-100 text-yellow-800 border border-yellow-300' 
                    : 'bg-green-100 text-green-800 border border-green-300'
                }`}>
                  {link.esTemporal ? 'Temporal' : 'Permanente'}
                </span>
                {link.estaExpirado && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-300">
                    Expirado
                  </span>
                )}
                {!link.activo && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-800 border border-gray-300">
                    Revocado
                  </span>
                )}
              </div>
              <div className="space-y-1 text-sm text-stormy-blue-grey">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-stormy-dark-blue">Expiración:</span>
                  <span>{link.fechaExpiracion ? formatDate(link.fechaExpiracion) : 'Nunca'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-stormy-dark-blue">Visitas:</span>
                  <span>
                    {link.maxVisitas 
                      ? `${link.visitasActuales} / ${link.maxVisitas}`
                      : link.visitasActuales
                    }
                  </span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-stormy-pale-blue/30 rounded-lg p-3 border border-stormy-sky-blue/30">
            <label className="block text-xs font-semibold text-stormy-dark-blue mb-2">
              Enlace de acceso:
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="text"
                value={link.url}
                readOnly
                className="input-field flex-1 text-xs bg-white font-mono"
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
              <button
                onClick={() => copyToClipboard(link.url)}
                className="btn-primary px-4 py-2 flex items-center gap-2 whitespace-nowrap"
                title="Copiar enlace"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Copiar
              </button>
            </div>
            <p className="text-xs text-stormy-blue-grey mt-2">
              Haz clic en el enlace para seleccionarlo o usa el botón copiar
            </p>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              onClick={() => handleRevoke(link.id)}
              className="btn-danger text-sm px-4 py-2"
              disabled={!link.activo}
            >
              {link.activo ? 'Revocar enlace' : 'Enlace revocado'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};


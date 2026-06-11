import { useState } from 'react';
import { createLink, CreateLinkRequest } from '../../services/api/links.api';
import toast from 'react-hot-toast';

interface CreateLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  fileId: string;
  fileName: string;
}

export const CreateLinkModal = ({ isOpen, onClose, onSuccess, fileId, fileName }: CreateLinkModalProps) => {
  const [tipo, setTipo] = useState<'permanent' | 'temporary'>('permanent');
  const [expiresAt, setExpiresAt] = useState('');
  const [maxVisits, setMaxVisits] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdLink, setCreatedLink] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (tipo === 'temporary' && !expiresAt && !maxVisits) {
      toast.error('Los enlaces temporales deben tener fecha de expiración o máximo de visitas');
      return;
    }

    setLoading(true);
    try {
      const request: CreateLinkRequest = {
        fileId,
        tipo,
        expiresAt: expiresAt || undefined,
        maxVisits: maxVisits ? parseInt(maxVisits) : undefined
      };

      const response = await createLink(request);
      // La respuesta tiene estructura: { success: boolean, data: LinkItem }
      // LinkItem tiene la propiedad 'url'
      const linkUrl = response.data?.url || '';
      if (!linkUrl) {
        toast.error('Error: No se recibió la URL del enlace');
        return;
      }
      setCreatedLink(linkUrl);
      toast.success('Enlace creado correctamente');
      // No llamar onSuccess() aquí para que el usuario pueda copiar el enlace
      // onSuccess se llamará cuando el usuario cierre el modal
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Error al crear enlace');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (createdLink) {
      navigator.clipboard.writeText(createdLink);
      toast.success('Enlace copiado al portapapeles');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4">
      <div className="card w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-stormy-sky-blue rounded-lg sm:rounded-xl flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl sm:text-2xl font-bold text-stormy-dark-blue truncate">Generar Enlace</h2>
            <p className="text-xs sm:text-sm text-stormy-blue-grey truncate" title={fileName}>Archivo: {fileName}</p>
          </div>
        </div>

        {createdLink ? (
          <div className="space-y-4">
            <div className="bg-stormy-pale-blue/30 rounded-xl p-4 border-2 border-stormy-sky-blue">
              <p className="text-sm font-semibold text-stormy-dark-blue mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-stormy-sky-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                Enlace generado exitosamente
              </p>
              <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                <input
                  type="text"
                  value={createdLink}
                  readOnly
                  className="input-field flex-1 text-xs sm:text-sm bg-white font-mono min-w-0"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <button 
                  onClick={copyToClipboard} 
                  className="btn-primary px-3 sm:px-4 py-2 flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  title="Copiar enlace"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  <span className="hidden sm:inline">Copiar</span>
                  <span className="sm:hidden">Copiar</span>
                </button>
              </div>
              <p className="text-xs text-stormy-blue-grey mt-2">
                Haz clic en el enlace para seleccionarlo o usa el botón copiar
              </p>
            </div>
            <button 
              onClick={() => {
                onSuccess(); // Recargar lista de enlaces
                onClose(); // Cerrar modal
              }} 
              className="btn-secondary w-full"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2 text-stormy-dark-blue">Tipo</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as 'permanent' | 'temporary')}
                className="input-field"
              >
                <option value="permanent">Permanente</option>
                <option value="temporary">Temporal</option>
              </select>
            </div>

            {tipo === 'temporary' && (
              <>
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2 text-stormy-dark-blue">
                    Fecha de expiración (opcional)
                  </label>
                  <input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2 text-stormy-dark-blue">
                    Máximo de visitas (opcional)
                  </label>
                  <input
                    type="number"
                    value={maxVisits}
                    onChange={(e) => setMaxVisits(e.target.value)}
                    className="input-field"
                    min="1"
                    placeholder="Ej: 5"
                  />
                </div>
              </>
            )}

            <div className="flex gap-2">
              <button type="submit" disabled={loading} className="btn-primary flex-1">
                {loading ? 'Creando...' : 'Crear Enlace'}
              </button>
              <button type="button" onClick={onClose} className="btn-secondary flex-1">
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};


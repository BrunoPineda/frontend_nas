import { useState } from 'react';
import { createFolder } from '../../services/api/folders.api';
import toast from 'react-hot-toast';

interface CreateFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  parentFolderId?: string | null;
}

export const CreateFolderModal = ({ isOpen, onClose, onSuccess, parentFolderId }: CreateFolderModalProps) => {
  const [nombre, setNombre] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      toast.error('El nombre de la carpeta es requerido');
      return;
    }

    setLoading(true);
    try {
      await createFolder({ nombre: nombre.trim(), idPadre: parentFolderId || null });
      toast.success('Carpeta creada correctamente');
      setNombre('');
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Error al crear carpeta');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4">
      <div className="card w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-stormy-sky-blue rounded-lg sm:rounded-xl flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-stormy-dark-blue">Crear Carpeta</h2>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-stormy-dark-blue">Nombre</label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="input-field text-sm sm:text-base"
              placeholder="Nombre de la carpeta"
              autoFocus
              required
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button type="submit" disabled={loading} className="btn-primary flex-1 text-sm sm:text-base py-2">
              {loading ? 'Creando...' : 'Crear'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary flex-1 text-sm sm:text-base py-2">
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


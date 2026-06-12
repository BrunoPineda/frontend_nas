import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { listUsers, User } from '../../services/api/admin.api';
import {
  getUploadPolicySettings,
  saveUploadPolicy,
  deleteUploadPolicyScope,
  UploadPolicySettingsDto,
} from '../../services/api/folders.api';
import {
  IconArchive,
  IconDocument,
  IconFolder,
  IconPhoto,
  IconVideo,
  FileTypeOptionIcon,
} from '../common/UiIcons';

interface FolderUploadPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** Carpeta seleccionada en el árbol (contexto de navegación). */
  browseFolderId: string | null;
  /** Etiqueta legible de la carpeta actual (opcional). */
  currentFolderLabel?: string;
}

export function FolderUploadPermissionsModal({
  isOpen,
  onClose,
  onSaved,
  browseFolderId,
  currentFolderLabel,
}: FolderUploadPermissionsModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [scopeIsRoot, setScopeIsRoot] = useState(true);
  const [form, setForm] = useState<UploadPolicySettingsDto | null>(null);

  const scopeFolderIdForApi = scopeIsRoot ? null : browseFolderId;

  useEffect(() => {
    if (!isOpen) return;
    let cancel = false;
    (async () => {
      try {
        setLoading(true);
        const [uRes, pRes] = await Promise.all([
          listUsers({ page: 1, limit: 500 }),
          getUploadPolicySettings(
            browseFolderId,
            scopeIsRoot ? '__root__' : browseFolderId || '__root__'
          ),
        ]);
        if (cancel) return;
        setUsers(uRes.data?.items ?? []);
        setForm({
          ...pRes.data,
          exemptionsUserIds: pRes.data.exemptionsUserIds ?? [],
          extensionsCsv: pRes.data.extensionsCsv ?? '',
        });
      } catch {
        if (!cancel) toast.error('No se pudo cargar la configuración');
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [isOpen, browseFolderId, scopeIsRoot]);

  if (!isOpen) return null;

  const toggleExemption = (userId: string) => {
    if (!form) return;
    const set = new Set(form.exemptionsUserIds ?? []);
    if (set.has(userId)) set.delete(userId);
    else set.add(userId);
    setForm({ ...form, exemptionsUserIds: [...set] });
  };

  const handleSave = async () => {
    if (!form) return;
    const scopeKey = scopeIsRoot ? null : browseFolderId;
    if (!scopeIsRoot && !browseFolderId) {
      toast.error('Selecciona una carpeta en el árbol para aplicar la política a esa carpeta');
      return;
    }
    setSaving(true);
    try {
      const maxNum =
        form.maxMbPerFile != null && !Number.isNaN(Number(form.maxMbPerFile))
          ? Number(form.maxMbPerFile)
          : null;
      await saveUploadPolicy({
        browseFolderId,
        scopeFolderId: scopeKey === null ? '__root__' : scopeKey,
        allowPhotos: form.allowPhotos,
        allowVideos: form.allowVideos,
        allowDocuments: form.allowDocuments,
        allowOthers: form.allowOthers,
        allowMultiple: form.allowMultiple,
        maxMbPerFile: maxNum,
        extensionsCsv: form.extensionsCsv || '',
        exemptionsUserIds: form.exemptionsUserIds ?? [],
      });
      toast.success('Política guardada');
      onSaved();
      onClose();
    } catch (e: any) {
      toast.error(e.response?.data?.error || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePolicy = async () => {
    if (!form?.configured) {
      toast('No hay política propia en este ámbito');
      return;
    }
    if (!confirm('¿Eliminar esta política y volver a heredar / libre por defecto?')) return;
    setSaving(true);
    try {
      await deleteUploadPolicyScope(
        browseFolderId,
        scopeFolderIdForApi === null ? '__root__' : scopeFolderIdForApi
      );
      toast.success('Política eliminada');
      onSaved();
      onClose();
    } catch (e: any) {
      toast.error(e.response?.data?.error || 'Error al eliminar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
      <div className="card max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl relative">
        <button
          type="button"
          className="absolute top-3 right-3 btn-icon"
          aria-label="Cerrar"
          onClick={onClose}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h2 className="text-xl font-bold text-stormy-dark-blue pr-10 mb-1">Configuración de archivos</h2>
        <p className="text-sm text-stormy-blue-grey mb-4">
          Define qué tipos de archivo se permiten subir. Sin reglas guardadas, se acepta todo (comportamiento
          anterior). Cada carpeta puede tener su propia política; si no, se hereda la de carpetas superiores o la
          política general del espacio.
        </p>

        <div className="flex flex-col gap-3 mb-4">
          <span className="text-sm font-semibold text-stormy-dark-blue">Ámbito de la política</span>
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <input
              type="radio"
              name="scope"
              checked={scopeIsRoot}
              onChange={() => setScopeIsRoot(true)}
            />
            General del espacio (raíz / herencia por defecto)
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <input
              type="radio"
              name="scope"
              checked={!scopeIsRoot}
              onChange={() => setScopeIsRoot(false)}
              disabled={!browseFolderId}
            />
            Solo la carpeta actual
            {browseFolderId ? (
              <span className="text-stormy-link font-medium">
                ({currentFolderLabel || browseFolderId.slice(0, 8) + '…'})
              </span>
            ) : (
              <span className="text-stormy-blue-grey">(elige una carpeta en el panel izquierdo)</span>
            )}
          </label>
        </div>

        {loading || !form ? (
          <p className="py-8 text-center text-stormy-blue-grey">Cargando…</p>
        ) : (
          <>
            <div className="border border-amber-100 bg-amber-50/40 rounded-xl p-3 mb-4 flex gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <IconFolder className="w-5 h-5" />
              </span>
              <div className="text-sm text-stormy-dark-blue">
                <p className="font-semibold mb-1">Configuración de archivos</p>
                <label className="flex items-center gap-2 mt-2">
                  <input
                    type="checkbox"
                    checked={form.allowMultiple}
                    onChange={(e) => setForm({ ...form, allowMultiple: e.target.checked })}
                  />
                  Permitir múltiples archivos
                </label>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-stormy-dark-blue mb-1">
                Peso máximo por archivo (MB)
              </label>
              <input
                type="number"
                min={1}
                className="input-field text-sm"
                placeholder="Ej. 100 (vacío = límite del usuario / servidor)"
                value={form.maxMbPerFile ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    maxMbPerFile: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
              />
            </div>

            <div className="mb-4">
              <p className="text-sm font-semibold text-stormy-dark-blue mb-2">Tipos de archivo permitidos</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer border rounded-lg p-2 hover:bg-gray-50/80">
                  <input
                    type="checkbox"
                    checked={form.allowPhotos}
                    onChange={(e) => setForm({ ...form, allowPhotos: e.target.checked })}
                  />
                  <FileTypeOptionIcon
                    icon={<IconPhoto className="w-4 h-4" />}
                    bgClass="bg-green-100"
                    textClass="text-green-600"
                  />
                  <span>Fotos</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer border rounded-lg p-2 hover:bg-gray-50/80">
                  <input
                    type="checkbox"
                    checked={form.allowVideos}
                    onChange={(e) => setForm({ ...form, allowVideos: e.target.checked })}
                  />
                  <FileTypeOptionIcon
                    icon={<IconVideo className="w-4 h-4" />}
                    bgClass="bg-purple-100"
                    textClass="text-purple-600"
                  />
                  <span>Videos</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer border rounded-lg p-2 hover:bg-gray-50/80">
                  <input
                    type="checkbox"
                    checked={form.allowDocuments}
                    onChange={(e) => setForm({ ...form, allowDocuments: e.target.checked })}
                  />
                  <FileTypeOptionIcon
                    icon={<IconDocument className="w-4 h-4" />}
                    bgClass="bg-red-100"
                    textClass="text-red-600"
                  />
                  <span>Documentos</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer border rounded-lg p-2 hover:bg-gray-50/80">
                  <input
                    type="checkbox"
                    checked={form.allowOthers}
                    onChange={(e) => setForm({ ...form, allowOthers: e.target.checked })}
                  />
                  <FileTypeOptionIcon
                    icon={<IconArchive className="w-4 h-4" />}
                    bgClass="bg-gray-100"
                    textClass="text-gray-600"
                  />
                  <span>Otros</span>
                </label>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-stormy-dark-blue mb-1">
                Extensiones permitidas (opcional, separadas por coma)
              </label>
              <input
                type="text"
                className="input-field text-sm font-mono"
                placeholder="jpg, png, pdf, docx"
                value={form.extensionsCsv}
                onChange={(e) => setForm({ ...form, extensionsCsv: e.target.value })}
              />
              <p className="text-xs text-stormy-blue-grey mt-1">
                Si especificás una lista, además debe coincidir el tipo marcado arriba.
              </p>
            </div>

            <div className="mb-6 border-t border-gray-100 pt-4">
              <p className="text-sm font-semibold text-stormy-dark-blue mb-2">
                Usuarios exentos (ignoran restricción de tipo)
              </p>
              <p className="text-xs text-stormy-blue-grey mb-2">
                Los administradores del sistema ya pueden subir sin estas restricciones. Marcá usuarios que
                también deban estar exentos en esta ubicación.
              </p>
              <div className="max-h-40 overflow-y-auto border rounded-xl p-2 space-y-1">
                {users.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-sm py-1 cursor-pointer hover:bg-gray-50 rounded px-1">
                    <input
                      type="checkbox"
                      checked={(form.exemptionsUserIds ?? []).includes(u.id)}
                      onChange={() => toggleExemption(u.id)}
                    />
                    <span className="truncate">{u.nombre}</span>
                    <span className="text-xs text-stormy-blue-grey truncate">{u.email}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-end border-t pt-4">
              <button type="button" className="btn-secondary px-4" onClick={onClose} disabled={saving}>
                Cancelar
              </button>
              {form.configured && (
                <button type="button" className="btn-secondary px-4 text-red-600 border-red-100" onClick={handleDeletePolicy} disabled={saving}>
                  Quitar política
                </button>
              )}
              <button type="button" className="btn-primary px-4 bg-emerald-600 hover:bg-emerald-700" onClick={handleSave} disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { FileItem, UploadVigenciaOptions } from '../../services/api/files.api';
import { updateFileVigencia } from '../../services/api/files.api';
import {
  buildVigenciaPayload,
  isoToLocalDatetimeInput,
  isSameLocalDay,
  floorToMinute,
  nowIsoLocalDatetime,
} from '../../utils/vigenciaHelpers';
import toast from 'react-hot-toast';

interface EditFileVigenciaModalProps {
  file: FileItem;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function EditFileVigenciaModal({ file, isOpen, onClose, onSaved }: EditFileVigenciaModalProps) {
  const [permanente, setPermanente] = useState(file.esPermanente !== false);
  const [inicio, setInicio] = useState('');
  const [fin, setFin] = useState('');
  const [ahoraMin, setAhoraMin] = useState(() => nowIsoLocalDatetime());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPermanente(file.esPermanente !== false);
    setInicio(isoToLocalDatetimeInput(file.fechaInicioVigencia));
    setFin(isoToLocalDatetimeInput(file.fechaFinVigencia));
    setAhoraMin(nowIsoLocalDatetime());
  }, [isOpen, file]);

  useEffect(() => {
    if (!isOpen || permanente) return;

    const tick = () => {
      const now = nowIsoLocalDatetime();
      const nowDate = new Date();
      setAhoraMin(now);
      setInicio((prev) => {
        if (!prev.trim()) return now;
        const inicioDate = new Date(prev);
        if (Number.isNaN(inicioDate.getTime())) return now;
        if (
          isSameLocalDay(inicioDate, nowDate) &&
          floorToMinute(inicioDate).getTime() <= floorToMinute(nowDate).getTime()
        ) {
          return now;
        }
        return prev;
      });
    };

    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, [isOpen, permanente]);

  if (!isOpen) return null;

  const handleSave = async () => {
    const payload: UploadVigenciaOptions | null = buildVigenciaPayload(permanente, inicio, fin);
    if (!payload) return;

    setSaving(true);
    try {
      await updateFileVigencia(file.id, payload);
      toast.success('Permanencia actualizada');
      onSaved();
      onClose();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      toast.error(msg ?? 'Error al actualizar permanencia');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-stormy-dark-blue/40 p-4 backdrop-blur-[2px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-vigencia-title"
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="edit-vigencia-title" className="font-bold text-stormy-dark-blue text-lg mb-1">
          Editar permanencia
        </h3>
        <p className="text-xs text-stormy-blue-grey mb-4 break-words">{file.nombre}</p>

        <label className="flex items-start gap-2 cursor-pointer mb-4">
          <input
            type="checkbox"
            className="mt-1 rounded border-gray-300"
            checked={permanente}
            onChange={(e) => {
              setPermanente(e.target.checked);
              if (e.target.checked) {
                setInicio('');
                setFin('');
              } else {
                setInicio(nowIsoLocalDatetime());
              }
            }}
          />
          <span>
            <span className="font-semibold text-stormy-dark-blue text-sm">Permanente</span>
            <span className="block text-[11px] text-stormy-blue-grey mt-0.5">
              Sin fecha ni hora de inicio ni fin (siempre disponible hasta inactivarlo).
            </span>
          </span>
        </label>

        {!permanente && (
          <div className="space-y-3 mb-5 pl-6">
            <p className="text-[11px] text-stormy-blue-grey">
              Ventana de disponibilidad; al vencer la fecha fin el archivo quedará inactivo.
            </p>
            <label className="block text-xs font-medium text-stormy-dark-blue">
              Fecha y hora inicio
              <input
                type="datetime-local"
                className="input-field mt-1 text-sm w-full"
                min={ahoraMin}
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
              />
            </label>
            <label className="block text-xs font-medium text-stormy-dark-blue">
              Fecha y hora fin <span className="text-cj-red">*</span>
              <input
                type="datetime-local"
                className="input-field mt-1 text-sm w-full"
                min={inicio || ahoraMin}
                value={fin}
                onChange={(e) => setFin(e.target.value)}
                required
              />
            </label>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <button type="button" className="btn-secondary text-sm px-4" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button type="button" className="btn-primary text-sm px-4 py-2" onClick={() => void handleSave()} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}

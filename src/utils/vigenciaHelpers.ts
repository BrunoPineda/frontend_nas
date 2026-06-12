import type { UploadVigenciaOptions } from '../services/api/files.api';
import toast from 'react-hot-toast';

export function nowIsoLocalDatetime(): string {
  const n = new Date();
  n.setSeconds(0, 0);
  const y = n.getFullYear();
  const m = String(n.getMonth() + 1).padStart(2, '0');
  const d = String(n.getDate()).padStart(2, '0');
  const h = String(n.getHours()).padStart(2, '0');
  const mi = String(n.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${h}:${mi}`;
}

export function floorToMinute(d: Date): Date {
  const x = new Date(d.getTime());
  x.setSeconds(0, 0);
  x.setMilliseconds(0);
  return x;
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isoToLocalDatetimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${mi}`;
}

function resolveInicioVigencia(inicio: string, now: Date): Date | 'invalid' | 'past-day' {
  let inicioDate = inicio.trim() ? new Date(inicio.trim()) : now;
  if (Number.isNaN(inicioDate.getTime())) return 'invalid';

  if (isSameLocalDay(inicioDate, now)) {
    return inicioDate.getTime() < now.getTime() ? now : inicioDate;
  }

  if (floorToMinute(inicioDate).getTime() < floorToMinute(now).getTime()) {
    return 'past-day';
  }

  return inicioDate;
}

export function buildVigenciaPayload(
  permanente: boolean,
  inicio: string,
  fin: string,
  opts?: { silentAdjust?: boolean }
): UploadVigenciaOptions | null {
  if (permanente) return { permanente: true };
  const finTrim = fin.trim();
  if (!finTrim) {
    toast.error('Indica la fecha y hora fin o marca el archivo como permanente');
    return null;
  }
  const finDate = new Date(finTrim);
  if (Number.isNaN(finDate.getTime())) {
    toast.error('Fecha y hora fin inválida');
    return null;
  }
  const now = new Date();
  const inicioResolved = resolveInicioVigencia(inicio, now);
  if (inicioResolved === 'invalid') {
    toast.error('Fecha y hora de inicio inválida');
    return null;
  }
  if (inicioResolved === 'past-day') {
    toast.error('La fecha de inicio no puede ser anterior a hoy');
    return null;
  }
  const inicioDate = inicioResolved;
  const ajustoInicio =
    inicio.trim() !== '' &&
    isSameLocalDay(new Date(inicio.trim()), now) &&
    new Date(inicio.trim()).getTime() < now.getTime();
  if (finDate.getTime() < inicioDate.getTime()) {
    toast.error('La fecha y hora fin debe ser igual o posterior al inicio');
    return null;
  }
  const finIso = new Date(finTrim).toISOString();
  if (!opts?.silentAdjust && ajustoInicio) {
    toast('La hora de inicio se ajustó al momento actual (hoy).', { icon: 'ℹ️' });
  }
  return {
    permanente: false,
    fechaInicio: inicioDate.toISOString(),
    fechaFin: finIso,
  };
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDropzone } from 'react-dropzone';
import { uploadFile, getUploadLimits, type UploadVigenciaOptions } from '../../services/api/files.api';
import { listCategories } from '../../services/api/admin.api';
import type { Categoria } from '../../services/api/admin.api';
import type { EffectiveUploadPolicyDto } from '../../services/api/folders.api';
import toast from 'react-hot-toast';
import {
  buildVigenciaPayload,
  floorToMinute,
  isSameLocalDay,
  nowIsoLocalDatetime,
} from '../../utils/vigenciaHelpers';
import {
  FALLBACK_MAX_BULK_UPLOAD_FILES,
  FALLBACK_MAX_FILE_SIZE_BYTES,
  formatByteLimit,
} from '../../utils/uploadLimits';

interface FileUploadProps {
  folderId?: string | null;
  onUploadComplete?: () => void;
  effectivePolicy?: EffectiveUploadPolicyDto | null;
  onPickerApiReady?: (api: { open: () => void }) => void;
}

type SessionInfo = {
  rol: string;
  categoriasCodigos: string[];
};

function readSessionInfo(): SessionInfo {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return { rol: 'USER', categoriasCodigos: [] };
    const u = JSON.parse(raw) as { rol?: string; categorias?: { codigo?: string }[] };
    const rol = (u.rol || 'USER').toUpperCase();
    const categoriasCodigos =
      Array.isArray(u.categorias) ?
        [...new Set(u.categorias.map((c) => String(c.codigo || '').trim().toUpperCase()).filter(Boolean))]
      : [];
    return { rol, categoriasCodigos: categoriasCodigos.sort() };
  } catch {
    return { rol: 'USER', categoriasCodigos: [] };
  }
}

interface StagedRow {
  key: string;
  file: File;
  /** AUTO | * | codigo único NAS */
  areaChoice: string;
  previewUrl: string | null;
}

function dragEventHasFiles(dt: DataTransfer | null): boolean {
  if (!dt?.types) return false;
  const arr = [...dt.types];
  return arr.includes('Files') || arr.includes('application/x-moz-file');
}

function describeUploadPolicy(pol: EffectiveUploadPolicyDto): string | null {
  if (pol.inheritsOnly) {
    return null;
  }

  const partes: string[] = [];
  const ext = pol.extensionsCsv?.trim();

  if (!pol.allowMultiple) {
    partes.push('un archivo por vez');
  }

  if (pol.maxMbPerFile != null && pol.maxMbPerFile > 0) {
    partes.push(`máximo ${pol.maxMbPerFile} MB por archivo`);
  }

  const todasLosTipos = pol.allowPhotos && pol.allowVideos && pol.allowDocuments && pol.allowOthers;
  if (!todasLosTipos) {
    const tipos: string[] = [];
    if (pol.allowPhotos) tipos.push('imágenes');
    if (pol.allowVideos) tipos.push('vídeo');
    if (pol.allowDocuments) tipos.push('documentos');
    if (pol.allowOthers) tipos.push('otros tipos');

    partes.push(tipos.length ? `tipos permitidos: ${tipos.join(', ')}` : 'restricción de tipo aplicada por el espacio');

    if (ext) {
      partes.push(`además debe coincidir la extensión: ${ext}`);
    }
  } else if (ext) {
    partes.push(`solo extensiones: ${ext}`);
  }

  if (partes.length === 0) return null;

  return `Esta ubicación tiene reglas activas · ${partes.join(' · ')}.`;
}

function mimeAcceptHint(pol: EffectiveUploadPolicyDto): Record<string, string[]> | undefined {
  if (pol.inheritsOnly) return undefined;
  if (pol.extensionsCsv?.trim()) return undefined;

  const permite = [pol.allowPhotos, pol.allowVideos, pol.allowDocuments, pol.allowOthers].filter(Boolean).length;

  const rec: Record<string, string[]> = {};
  if (pol.allowPhotos) rec['image/*'] = [];
  if (pol.allowVideos) rec['video/*'] = [];
  if (pol.allowDocuments) {
    rec['application/pdf'] = [];
    rec['text/*'] = [];
    rec['application/msword'] = [];
    rec['application/vnd.openxmlformats-officedocument.wordprocessingml.document'] = [];
    rec['application/vnd.ms-excel'] = [];
    rec['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] = [];
  }
  if (pol.allowOthers) {
    if (permite !== 1) return undefined;
  }

  const keys = Object.keys(rec);
  if (keys.length === 0) return undefined;

  if (permite > 2) return undefined;
  if (!pol.allowOthers && permite >= 2) return rec;
  if (pol.allowOthers && permite > 1) return undefined;

  return rec;
}

export const FileUpload = ({ folderId, onUploadComplete, effectivePolicy, onPickerApiReady }: FileUploadProps) => {
  const [uploading, setUploading] = useState(false);
  const [wndFileDragActive, setWndFileDragActive] = useState(false);
  const wndDragDepthRef = useRef(0);

  const [sessionSnap] = useState(() => readSessionInfo());
  const [catsAll, setCatsAll] = useState<Categoria[]>([]);

  const [stagingOpen, setStagingOpen] = useState(false);
  const [stagedRows, setStagedRows] = useState<StagedRow[]>([]);
  const [maxFileSizeBytes, setMaxFileSizeBytes] = useState(FALLBACK_MAX_FILE_SIZE_BYTES);
  const [maxBulkUploadFiles, setMaxBulkUploadFiles] = useState(FALLBACK_MAX_BULK_UPLOAD_FILES);
  const [defaultAreaChoice, setDefaultAreaChoice] = useState('AUTO');
  const [vigenciaPermanente, setVigenciaPermanente] = useState(true);
  const [vigenciaInicio, setVigenciaInicio] = useState('');
  const [vigenciaFin, setVigenciaFin] = useState('');

  const [ahoraMin, setAhoraMin] = useState(() => nowIsoLocalDatetime());

  useEffect(() => {
    if (stagingOpen) {
      setAhoraMin(nowIsoLocalDatetime());
    }
  }, [stagingOpen]);

  const showStagingModal = stagingOpen && !uploading;

  /** Mantiene inicio al minuto actual si es hoy y no es una hora futura elegida a mano. */
  useEffect(() => {
    if (!showStagingModal || vigenciaPermanente) return;

    const tick = () => {
      const now = nowIsoLocalDatetime();
      const nowDate = new Date();
      setAhoraMin(now);
      setVigenciaInicio((prev) => {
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
  }, [showStagingModal, vigenciaPermanente]);

  const pickerReadyRef = useRef(onPickerApiReady);
  pickerReadyRef.current = onPickerApiReady;

  const allowMultiple = effectivePolicy?.allowMultiple ?? true;

  useEffect(() => {
    let cancelled = false;
    getUploadLimits()
      .then((res) => {
        if (cancelled || !res.success || !res.data) return;
        setMaxFileSizeBytes(res.data.maxFileSizeBytes);
        setMaxBulkUploadFiles(res.data.maxBulkUploadFiles);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listCategories()
      .then((res) => {
        if (!cancelled && res.success && res.data) setCatsAll(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const acceptMime = useMemo(
    () => (effectivePolicy ? mimeAcceptHint(effectivePolicy) : undefined),
    [effectivePolicy]
  );

  const hintPolicy = useMemo(() => (effectivePolicy ? describeUploadPolicy(effectivePolicy) : null), [effectivePolicy]);

  const todasCodigosBd = useMemo(
    () => [...new Set(catsAll.map((c) => c.codigo.trim().toUpperCase()).filter(Boolean))].sort(),
    [catsAll]
  );

  /** Unidades a las que aplica "Todas": asignadas al usuario; admin → todas las del sistema. */
  const codigosTodasOpcion = useMemo(() => {
    if (sessionSnap.rol === 'ADMIN') return todasCodigosBd;
    return sessionSnap.categoriasCodigos;
  }, [sessionSnap.rol, sessionSnap.categoriasCodigos, todasCodigosBd]);

  const etiquetaOpcionTodas = useMemo(() => {
    const n = codigosTodasOpcion.length;
    const lista = codigosTodasOpcion.join(', ');
    if (sessionSnap.rol === 'ADMIN') {
      return `Todas las unidades (${n})`;
    }
    return `Todas mis unidades asignadas (${n}${lista ? `: ${lista}` : ''})`;
  }, [codigosTodasOpcion, sessionSnap.rol]);

  /** Etiqueta visible: UTI - descripción (según categorías cargadas de la API). */
  const etiquetaAreaNas = useCallback(
    (codigoRaw: string, opts?: { soloAdmin?: boolean }) => {
      const cod = codigoRaw.trim().toUpperCase();
      const c = catsAll.find((x) => x.codigo.trim().toUpperCase() === cod);
      const desc = c?.descripcion?.trim();
      let s = desc ? `${cod} - ${desc}` : cod;
      if (opts?.soloAdmin) s += ' (admin)';
      return s;
    },
    [catsAll]
  );

  const puedeTodasFisicas = codigosTodasOpcion.length >= 2;

  const resetWndDrag = useCallback(() => {
    wndDragDepthRef.current = 0;
    setWndFileDragActive(false);
  }, []);

  const revokePreviews = useCallback((rows: StagedRow[]) => {
    for (const r of rows) {
      if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
    }
  }, []);

  const clearStaging = useCallback(() => {
    setStagingOpen(false);
    setStagedRows((prev) => {
      revokePreviews(prev);
      return [];
    });
  }, [revokePreviews]);

  const openStaging = useCallback(
    (files: File[]) => {
      let slice = allowMultiple ? files : files.slice(0, 1);
      if (slice.length === 0) return;

      const oversized = slice.filter((f) => f.size > maxFileSizeBytes);
      if (oversized.length > 0) {
        toast.error(
          `${oversized.length} archivo(s) superan el máximo de ${formatByteLimit(maxFileSizeBytes)} por archivo`
        );
        slice = slice.filter((f) => f.size <= maxFileSizeBytes);
      }

      if (allowMultiple && slice.length > maxBulkUploadFiles) {
        toast.error(`Máximo ${maxBulkUploadFiles} archivos por subida masiva. Se tomaron los primeros ${maxBulkUploadFiles}.`);
        slice = slice.slice(0, maxBulkUploadFiles);
      }

      if (slice.length === 0) return;

      const rows: StagedRow[] = slice.map((file, idx) => {
        const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
        return {
          key: `${Date.now()}-${idx}-${file.name}-${file.size}`,
          file,
          areaChoice: defaultAreaChoice,
          previewUrl,
        };
      });
      setStagedRows((prev) => {
        revokePreviews(prev);
        return rows;
      });
      setStagingOpen(true);
      resetWndDrag();
    },
    [allowMultiple, defaultAreaChoice, maxBulkUploadFiles, maxFileSizeBytes, resetWndDrag, revokePreviews]
  );

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      resetWndDrag();
      openStaging(acceptedFiles);
    },
    [openStaging, resetWndDrag]
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    multiple: allowMultiple,
    accept: acceptMime,
    disabled: uploading,
    noClick: true,
    noKeyboard: true,
  });

  useEffect(() => {
    pickerReadyRef.current?.({ open });
  }, [open]);

  useEffect(() => {
    const bumpEnter = (e: DragEvent) => {
      if (!dragEventHasFiles(e.dataTransfer)) return;
      e.preventDefault();
      wndDragDepthRef.current += 1;
      if (wndDragDepthRef.current === 1) {
        setWndFileDragActive(true);
      }
    };

    const bumpLeave = (e: DragEvent) => {
      if (!dragEventHasFiles(e.dataTransfer)) return;
      e.preventDefault();
      wndDragDepthRef.current -= 1;
      if (wndDragDepthRef.current <= 0) {
        wndDragDepthRef.current = 0;
        setWndFileDragActive(false);
      }
    };

    const onDragOver = (e: DragEvent) => {
      if (!dragEventHasFiles(e.dataTransfer)) return;
      e.preventDefault();
    };

    const onDropCaptureNative = (e: DragEvent) => {
      if (!dragEventHasFiles(e.dataTransfer)) return;
      e.preventDefault();
    };

    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || uploading) return;
      resetWndDrag();
      if (stagingOpen) clearStaging();
    };

    window.addEventListener('dragenter', bumpEnter);
    window.addEventListener('dragleave', bumpLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDropCaptureNative, true);
    window.addEventListener('keydown', onEsc);

    return () => {
      window.removeEventListener('dragenter', bumpEnter);
      window.removeEventListener('dragleave', bumpLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDropCaptureNative, true);
      window.removeEventListener('keydown', onEsc);
    };
  }, [uploading, resetWndDrag, stagingOpen, clearStaging]);

  const applyDefaultToAllRows = () => {
    setStagedRows((rows) => rows.map((r) => ({ ...r, areaChoice: defaultAreaChoice })));
  };

  const confirmUploadStaging = async () => {
    if (stagedRows.length === 0) return;
    const vigencia = buildVigenciaPayload(vigenciaPermanente, vigenciaInicio, vigenciaFin);
    if (!vigencia) return;

    const batch = stagedRows.slice();
    setStagingOpen(false);
    setStagedRows([]);
    revokePreviews(batch);
    setUploading(true);
    try {
      for (const row of batch) {
        try {
          await uploadFile(row.file, folderId, row.areaChoice, vigencia);
          toast.success(`${row.file.name} subido`);
          onUploadComplete?.();
        } catch (error: unknown) {
          const msg =
            error && typeof error === 'object' && 'response' in error
              ? (error as { response?: { data?: { error?: string } } }).response?.data?.error
              : undefined;
          toast.error(`${row.file.name}: ${msg ?? 'Error al subir'}`);
        }
      }
    } finally {
      setUploading(false);
    }
  };

  const showDragOverlay = wndFileDragActive || isDragActive || uploading;
  /** Panel fijo cuando hay arrastre o subida en curso (el modal de confirmación va en portal) */
  const fullscreenPanel = showDragOverlay || uploading;

  const rootInactive =
    'fixed top-0 left-0 z-[-2] flex h-px w-px items-center overflow-hidden border-0 p-0 opacity-0 pointer-events-none';

  const overlayZClass = uploading ? 'z-[130]' : 'z-[110]';

  return (
    <div>
      <div className="mb-4">
        <label className="flex flex-wrap items-center gap-2 text-sm font-medium text-stormy-dark-blue">
          <span className="shrink-0">Área por defecto:</span>
          <select
            className="input-field py-1.5 text-xs sm:text-sm flex-1 min-w-[180px]"
            value={defaultAreaChoice}
            onChange={(e) => setDefaultAreaChoice(e.target.value)}
            disabled={stagingOpen || uploading}
            aria-label="Área física NAS por defecto"
          >
            <option value="AUTO">Automático (primera unidad del usuario)</option>
            {puedeTodasFisicas && <option value="*">{etiquetaOpcionTodas}</option>}
            {sessionSnap.categoriasCodigos.map((code) => (
              <option key={code} value={code}>
                {etiquetaAreaNas(code)}
              </option>
            ))}
            {sessionSnap.rol === 'ADMIN' &&
              todasCodigosBd
                .filter((c) => !sessionSnap.categoriasCodigos.includes(c))
                .map((code) => (
                  <option key={`adm-${code}`} value={code}>
                    {etiquetaAreaNas(code, { soloAdmin: true })}
                  </option>
                ))}
          </select>
        </label>
      </div>

      <div
        {...getRootProps()}
        aria-hidden={!fullscreenPanel}
        tabIndex={fullscreenPanel ? undefined : -1}
        className={
          fullscreenPanel
            ? `${overlayZClass} fixed inset-0 flex cursor-default items-center justify-center bg-stormy-dark-blue/40 p-4 backdrop-blur-[2px] outline-none transition-opacity duration-150 ${
                uploading ? 'backdrop-blur-sm' : ''
              }`
            : `${rootInactive} outline-none relative z-10`
        }
      >
        <input {...getInputProps()} />

        {showDragOverlay && !showStagingModal && (
          <div className={`relative mx-auto w-full max-w-lg ${isDragActive ? 'scale-[1.01]' : ''} transition-transform`}>
            <div className="rounded-2xl bg-white shadow-2xl ring-1 ring-black/10">
              <div
                className={`m-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors duration-150 sm:p-11 ${
                  isDragActive
                    ? 'border-cj-red bg-cj-pale shadow-inner'
                    : 'border-stormy-blue-grey/45 bg-white'
                }`}
              >
                {hintPolicy ? (
                  <p className="mb-5 text-xs leading-relaxed text-stormy-blue-grey">{hintPolicy}</p>
                ) : null}

                {uploading ? (
                  <div className="flex flex-col items-center pt-4">
                    <div className="mb-4 h-14 w-14 animate-spin rounded-full border-4 border-cj-red border-t-transparent" />
                    <p className="text-lg font-semibold text-stormy-dark-blue">Subiendo archivos…</p>
                  </div>
                ) : (
                  <>
                    <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-cj-pale">
                      <svg className="h-11 w-11 text-cj-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                        />
                      </svg>
                    </div>
                    <p
                      className={`mb-3 text-xl font-bold ${isDragActive ? 'text-cj-red' : 'text-stormy-dark-blue'}`}
                    >
                      {isDragActive ? 'Soltá para revisar destino NAS' : 'Solta tus archivos aquí'}
                    </p>
                    <p className="mb-4 text-sm text-stormy-blue-grey">
                      Vas a poder elegir <strong className="text-stormy-dark-blue">en qué carpeta física NAS</strong> guarda cada
                      uno (una unidad o replicado a todas las que tenés asignadas).
                    </p>
                    <p className="text-xs text-stormy-blue-grey">
                      {allowMultiple
                        ? `Podés soltar hasta ${maxBulkUploadFiles} archivos (${formatByteLimit(maxFileSizeBytes)} máx. c/u).`
                        : `Un solo archivo por operación (${formatByteLimit(maxFileSizeBytes)} máx.).`}{' '}
                      · ESC cancela vista previa abierta · Tecla ESC cierra también este overlay si no hay modal.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {showStagingModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[133] overflow-y-auto bg-stormy-dark-blue/40 p-4 backdrop-blur-[2px] sm:p-6"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) clearStaging();
            }}
          >
            <div className="flex min-h-full justify-center items-start py-2 sm:items-center sm:py-4">
              <div
                role="dialog"
                aria-labelledby="staging-upload-title"
                aria-modal="true"
                className="flex w-full max-w-2xl max-h-[min(90dvh,calc(100dvh-2rem))] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="shrink-0 border-b border-gray-100 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 id="staging-upload-title" className="font-bold text-stormy-dark-blue">
                    Confirmar subida ({stagedRows.length} archivo{stagedRows.length !== 1 ? 's' : ''})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-secondary text-xs px-3 py-1.5" onClick={applyDefaultToAllRows}>
                      Aplicar área superior a todos
                    </button>
                    <button type="button" className="btn-secondary text-xs px-3 py-1.5" onClick={() => clearStaging()}>
                      Cancelar
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  <div className="px-4 py-3 border-b border-gray-100 bg-cj-pale/20 space-y-3">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-1 rounded border-gray-300"
                        checked={vigenciaPermanente}
                        onChange={(e) => {
                          setVigenciaPermanente(e.target.checked);
                          if (e.target.checked) {
                            setVigenciaInicio('');
                            setVigenciaFin('');
                          } else {
                            setVigenciaInicio(nowIsoLocalDatetime());
                          }
                        }}
                      />
                      <span>
                        <span className="font-semibold text-stormy-dark-blue text-sm">Permanente</span>
                        <span className="block text-[11px] text-stormy-blue-grey mt-0.5">
                          Si está activado, el archivo no tendrá fecha ni hora de inicio ni fin (siempre disponible).
                        </span>
                      </span>
                    </label>
                    {!vigenciaPermanente && (
                      <>
                        <p className="text-[11px] text-stormy-blue-grey pl-6">
                          Pasado el plazo de la fecha y hora fin, el archivo quedará inactivo automáticamente.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-6 pb-1">
                          <label className="block text-xs font-medium text-stormy-dark-blue">
                            Fecha y hora inicio
                            <input
                              type="datetime-local"
                              className="input-field mt-1 text-sm w-full"
                              min={ahoraMin}
                              value={vigenciaInicio}
                              onChange={(e) => setVigenciaInicio(e.target.value)}
                            />
                            <span className="text-[10px] text-stormy-blue-grey font-normal">
                              Hoy: se actualiza al pasar el minuto; al subir usa el momento actual si ya pasó
                            </span>
                          </label>
                          <label className="block text-xs font-medium text-stormy-dark-blue">
                            Fecha y hora fin <span className="text-cj-red">*</span>
                            <input
                              type="datetime-local"
                              className="input-field mt-1 text-sm w-full"
                              min={vigenciaInicio || ahoraMin}
                              value={vigenciaFin}
                              onChange={(e) => setVigenciaFin(e.target.value)}
                              required
                            />
                          </label>
                        </div>
                      </>
                    )}
                  </div>

                  <ul className="divide-y divide-gray-100 px-4 py-2">
                    {stagedRows.map((row, idx) => (
                      <li key={row.key} className="flex flex-col sm:flex-row gap-3 py-3">
                        <div className="shrink-0 w-full sm:w-24 h-20 rounded-lg bg-gray-100 overflow-hidden flex items-center justify-center">
                          {row.previewUrl ? (
                            <img src={row.previewUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[10px] text-stormy-blue-grey px-2 text-center">Sin vista previa</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <p className="font-medium text-sm text-stormy-dark-blue truncate">{row.file.name}</p>
                          <p className="text-[11px] text-stormy-blue-grey tabular-nums">
                            {(row.file.size / 1024).toFixed(1)} KB · archivo {idx + 1}/{stagedRows.length}
                          </p>
                          <label className="block text-[11px] font-medium text-stormy-blue-grey">
                            Carpeta física NAS (Área)
                            <select
                              className="input-field mt-1 text-sm py-1.5 w-full"
                              value={row.areaChoice}
                              onChange={(e) =>
                                setStagedRows((rows) =>
                                  rows.map((r) =>
                                    r.key === row.key ? { ...r, areaChoice: e.target.value } : r
                                  )
                                )
                              }
                            >
                              <option value="AUTO">Automático</option>
                              {puedeTodasFisicas && <option value="*">{etiquetaOpcionTodas}</option>}
                              {sessionSnap.categoriasCodigos.map((code) => (
                                <option key={`${row.key}-${code}`} value={code}>
                                  {etiquetaAreaNas(code)}
                                </option>
                              ))}
                              {sessionSnap.rol === 'ADMIN' &&
                                todasCodigosBd
                                  .filter((c) => !sessionSnap.categoriasCodigos.includes(c))
                                  .map((code) => (
                                    <option key={`${row.key}-adm-${code}`} value={code}>
                                      {etiquetaAreaNas(code, { soloAdmin: true })}
                                    </option>
                                  ))}
                            </select>
                          </label>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="shrink-0 border-t border-gray-200 bg-gray-50 px-4 py-3 flex justify-end gap-2">
                  <button type="button" className="btn-secondary text-sm px-4" onClick={() => clearStaging()}>
                    Volver
                  </button>
                  <button
                    type="button"
                    className="btn-primary text-sm px-4 py-2"
                    onClick={() => void confirmUploadStaging()}
                  >
                    Subir ahora
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

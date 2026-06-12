export const NAS_FILE_DRAG_MIME = 'application/x-nas-file-id';

export type FileDragPayload = {
  fileId: string;
  fileName: string;
  sourceFolderId: string | null;
  fileOwnerId?: string | null;
};

export function serializeFileDragPayload(payload: FileDragPayload): string {
  return JSON.stringify(payload);
}

export function parseFileDragPayload(raw: string | null | undefined): FileDragPayload | null {
  if (!raw?.trim()) return null;
  try {
    const o = JSON.parse(raw) as Partial<FileDragPayload>;
    if (typeof o.fileId === 'string' && o.fileId.trim()) {
      return {
        fileId: o.fileId,
        fileName: typeof o.fileName === 'string' ? o.fileName : '',
        sourceFolderId: o.sourceFolderId ?? null,
        fileOwnerId: o.fileOwnerId ?? null,
      };
    }
  } catch {
    /* fallback abajo */
  }
  if (/^[0-9a-f-]{36}$/i.test(raw.trim())) {
    return { fileId: raw.trim(), fileName: '', sourceFolderId: null, fileOwnerId: null };
  }
  return null;
}

export function readFileDragFromDataTransfer(dt: DataTransfer): FileDragPayload | null {
  const custom = parseFileDragPayload(dt.getData(NAS_FILE_DRAG_MIME));
  if (custom) return custom;
  return parseFileDragPayload(dt.getData('text/plain'));
}

export function assignFileDragData(dt: DataTransfer, payload: FileDragPayload): void {
  const serialized = serializeFileDragPayload(payload);
  dt.setData(NAS_FILE_DRAG_MIME, serialized);
  dt.setData('text/plain', payload.fileId);
  dt.effectAllowed = 'move';
}

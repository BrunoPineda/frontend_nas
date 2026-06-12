export function formatByteLimit(bytes: number): string {
  if (bytes >= 1073741824) {
    const gb = bytes / 1073741824;
    return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(2)} GB`;
  }
  const mb = bytes / 1048576;
  return Number.isInteger(mb) ? `${mb} MB` : `${mb.toFixed(1)} MB`;
}

export const FALLBACK_MAX_FILE_SIZE_BYTES = 1073741824;
export const FALLBACK_MAX_BULK_UPLOAD_FILES = 10;

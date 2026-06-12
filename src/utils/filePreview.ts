export type FilePreviewKind = 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'unsupported';

const TEXT_PREVIEW_MAX_BYTES = 512 * 1024;

export function getFilePreviewKind(mimeType: string, fileName?: string): FilePreviewKind {
  const mime = (mimeType || '').toLowerCase().trim();
  const lowerName = (fileName || '').toLowerCase();

  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf' || mime.includes('pdf')) return 'pdf';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'text/xml' ||
    mime === 'application/javascript' ||
    mime === 'text/javascript'
  ) {
    return 'text';
  }

  if (/\.(jpe?g|png|gif|webp|bmp|svg|ico|avif)$/.test(lowerName)) return 'image';
  if (/\.pdf$/.test(lowerName)) return 'pdf';
  if (/\.(mp4|webm|ogg|ogv|mov|m4v)$/.test(lowerName)) return 'video';
  if (/\.(mp3|wav|ogg|m4a|aac|flac|opus)$/.test(lowerName)) return 'audio';
  if (/\.(txt|csv|json|xml|log|md|yml|yaml|ini|cfg)$/.test(lowerName)) return 'text';

  return 'unsupported';
}

export function canPreviewFile(mimeType: string, fileName?: string): boolean {
  return getFilePreviewKind(mimeType, fileName) !== 'unsupported';
}

export async function readTextPreview(blob: Blob): Promise<string> {
  const slice = blob.size > TEXT_PREVIEW_MAX_BYTES ? blob.slice(0, TEXT_PREVIEW_MAX_BYTES) : blob;
  const text = await slice.text();
  if (blob.size > TEXT_PREVIEW_MAX_BYTES) {
    return `${text}\n\n… (vista previa truncada; descargue el archivo completo)`;
  }
  return text;
}

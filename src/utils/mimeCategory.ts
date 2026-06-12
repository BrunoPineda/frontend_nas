/** Alineado con los conteos de categorías del panel (Dashboard / CategoryIcons). */
export type MimeFileCategory = 'all' | 'documents' | 'images' | 'videos' | 'audio' | 'other';

export function fileMimeBucket(mimeType: string): Exclude<MimeFileCategory, 'all'> {
  if (mimeType.startsWith('image/')) return 'images';
  if (
    mimeType.includes('pdf') ||
    mimeType.includes('document') ||
    mimeType.includes('text')
  ) {
    return 'documents';
  }
  if (mimeType.startsWith('video/')) return 'videos';
  if (mimeType.startsWith('audio/')) return 'audio';
  return 'other';
}

export function matchesMimeCategory(file: { mimeType: string }, filter: MimeFileCategory): boolean {
  if (filter === 'all') return true;
  return fileMimeBucket(file.mimeType) === filter;
}

/** The library UI stores local files here; this adapter does not migrate or upload them. */
export const LIBRARY_KEY = 'studybuddy_documents';
export const SOURCE_LIMIT = 12000;

export interface LibraryFile {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadDate: string | Date;
  content: string;
  thumbnail?: string;
}

export function readLibrary(storage: Pick<Storage, 'getItem'> = localStorage): LibraryFile[] {
  try {
    const value = JSON.parse(storage.getItem(LIBRARY_KEY) || '[]');
    return Array.isArray(value) ? value.filter(file =>
      file && typeof file.id === 'string' && typeof file.name === 'string' &&
      typeof file.type === 'string' && typeof file.content === 'string') : [];
  } catch { return []; }
}

export function isTextSource(file: LibraryFile): boolean {
  return (file.type.startsWith('text/') || /\.(txt|md|markdown)$/i.test(file.name)) &&
    !file.content.startsWith('data:') && !!file.content.trim();
}

export function sourceContext(file: LibraryFile): { context: string; truncated: boolean } | null {
  if (!isTextSource(file)) return null;
  const text = file.content.trim();
  return {
    context: text.slice(0, SOURCE_LIMIT),
    truncated: text.length > SOURCE_LIMIT
  };
}

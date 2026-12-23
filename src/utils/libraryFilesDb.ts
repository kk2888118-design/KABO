// IndexedDB helper for storing uploaded PDF and e-book files without hitting localStorage limits

const DB_NAME = 'ro_kabo_library_files_db';
const DB_VERSION = 1;
const STORE_NAME = 'files';

interface StoredLibraryFile {
  key: string;
  blob: Blob;
  fileName: string;
  mimeType: string;
  size: number;
  savedAt: string;
}

function openLibraryFilesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveLibraryFileBlob(
  key: string,
  file: Blob,
  fileName: string,
  mimeType: string
): Promise<void> {
  const db = await openLibraryFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredLibraryFile = {
      key,
      blob: file,
      fileName,
      mimeType,
      size: file.size,
      savedAt: new Date().toISOString(),
    };
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to save file'));
  });
}

export async function getLibraryFileBlob(key: string): Promise<StoredLibraryFile | null> {
  const db = await openLibraryFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as StoredLibraryFile | undefined) || null);
    req.onerror = () => reject(req.error || new Error('Failed to read file'));
  });
}

export async function deleteLibraryFileBlob(key: string): Promise<void> {
  const db = await openLibraryFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to delete file'));
  });
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

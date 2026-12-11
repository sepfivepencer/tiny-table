/**
 * Original photos and their thumbnails, stored as Blobs in IndexedDB.
 * localStorage only holds the album text, so photo count is limited by disk space, not by a 5 MB quota.
 */
const DB_NAME = 'album-photos';
const STORE = 'blobs';

export type BlobKind = 'original' | 'thumb';
export const blobKey = (photoId: string, kind: BlobKind) => `${photoId}:${kind}`;

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('This browser cannot store photos.'));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Could not open photo storage.'));
    });
    opening.catch(() => { opening = null; });
  }
  return opening;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error ?? new Error('Photo storage failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Photo storage is full.'));
  });
}

export async function putBlobs(entries: [string, Blob][]): Promise<void> {
  await run('readwrite', (store) => {
    for (const [key, blob] of entries) store.put(blob, key);
  });
}

export async function getBlob(key: string): Promise<Blob | undefined> {
  const value = await run<unknown>('readonly', (store) => store.get(key));
  return value instanceof Blob ? value : undefined;
}

export async function deleteBlobs(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await run('readwrite', (store) => {
    for (const key of keys) store.delete(key);
  });
}

/** For tests: forget the cached connection. */
export const resetDbConnection = () => { opening = null; };

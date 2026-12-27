import type { FolderRecord, QRRecord } from '../types/qr';

const DB_NAME = 'qr-studio-db';
const DB_VERSION = 1;
const QR_STORE = 'qrcodes';
const FOLDER_STORE = 'folders';

export const DEFAULT_FOLDERS: FolderRecord[] = [
  { id: 'folder-work', name: 'Work & Links', color: '#6D4AFF', createdAt: 1700000000000 },
  { id: 'folder-wifi', name: 'Wi-Fi & Access', color: '#22C59E', createdAt: 1700000001000 },
  { id: 'folder-print', name: 'Print & Events', color: '#1E1B24', createdAt: 1700000002000 },
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(QR_STORE)) {
        const store = db.createObjectStore(QR_STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
        store.createIndex('folderId', 'folderId', { unique: false });
        store.createIndex('payloadType', 'payloadType', { unique: false });
      }
      if (!db.objectStoreNames.contains(FOLDER_STORE)) {
        db.createObjectStore(FOLDER_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB.'));
    };
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
  });
}

export async function getAllQRCodes(): Promise<QRRecord[]> {
  const db = await openDB();
  const tx = db.transaction(QR_STORE, 'readonly');
  const items = await reqToPromise<QRRecord[]>(tx.objectStore(QR_STORE).getAll());
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getQRCodeById(id: string): Promise<QRRecord | undefined> {
  const db = await openDB();
  const tx = db.transaction(QR_STORE, 'readonly');
  return reqToPromise<QRRecord | undefined>(tx.objectStore(QR_STORE).get(id));
}

export async function saveQRCode(record: QRRecord): Promise<QRRecord> {
  const db = await openDB();
  const tx = db.transaction(QR_STORE, 'readwrite');
  tx.objectStore(QR_STORE).put(record);
  await txDone(tx);
  return record;
}

export async function saveManyQRCodes(records: QRRecord[]): Promise<void> {
  if (!records.length) return;
  const db = await openDB();
  const tx = db.transaction(QR_STORE, 'readwrite');
  const store = tx.objectStore(QR_STORE);
  for (const r of records) {
    store.put(r);
  }
  await txDone(tx);
}

export async function deleteQRCode(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(QR_STORE, 'readwrite');
  tx.objectStore(QR_STORE).delete(id);
  await txDone(tx);
}

export async function getAllFolders(): Promise<FolderRecord[]> {
  const db = await openDB();
  const tx = db.transaction(FOLDER_STORE, 'readonly');
  const folders = await reqToPromise<FolderRecord[]>(tx.objectStore(FOLDER_STORE).getAll());
  if (folders.length === 0) {
    const seedTx = db.transaction(FOLDER_STORE, 'readwrite');
    const store = seedTx.objectStore(FOLDER_STORE);
    for (const f of DEFAULT_FOLDERS) store.put(f);
    await txDone(seedTx);
    return [...DEFAULT_FOLDERS];
  }
  return folders.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveFolder(folder: FolderRecord): Promise<FolderRecord> {
  const db = await openDB();
  const tx = db.transaction(FOLDER_STORE, 'readwrite');
  tx.objectStore(FOLDER_STORE).put(folder);
  await txDone(tx);
  return folder;
}

export async function deleteFolder(folderId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([FOLDER_STORE, QR_STORE], 'readwrite');
  tx.objectStore(FOLDER_STORE).delete(folderId);
  const all = await reqToPromise<QRRecord[]>(tx.objectStore(QR_STORE).getAll());
  const qrStore = tx.objectStore(QR_STORE);
  for (const item of all) {
    if (item.folderId === folderId) {
      qrStore.put({ ...item, folderId: null, updatedAt: Date.now() });
    }
  }
  await txDone(tx);
}

export async function exportDatabaseBackup(): Promise<{
  version: number;
  exportedAt: string;
  folders: FolderRecord[];
  qrcodes: QRRecord[];
}> {
  const [folders, qrcodes] = await Promise.all([getAllFolders(), getAllQRCodes()]);
  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    folders,
    qrcodes,
  };
}

export async function importDatabaseBackup(data: {
  folders?: FolderRecord[];
  qrcodes?: QRRecord[];
}): Promise<{ foldersAdded: number; qrcodesAdded: number }> {
  const db = await openDB();
  const tx = db.transaction([FOLDER_STORE, QR_STORE], 'readwrite');
  let foldersAdded = 0;
  let qrcodesAdded = 0;

  if (Array.isArray(data.folders)) {
    const fStore = tx.objectStore(FOLDER_STORE);
    for (const f of data.folders) {
      if (f && typeof f.id === 'string' && typeof f.name === 'string') {
        fStore.put(f);
        foldersAdded++;
      }
    }
  }
  if (Array.isArray(data.qrcodes)) {
    const qStore = tx.objectStore(QR_STORE);
    for (const q of data.qrcodes) {
      if (q && typeof q.id === 'string' && typeof q.encodedContent === 'string') {
        qStore.put(q);
        qrcodesAdded++;
      }
    }
  }
  await txDone(tx);
  return { foldersAdded, qrcodesAdded };
}

export async function clearAllDatabaseData(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([QR_STORE, FOLDER_STORE], 'readwrite');
  tx.objectStore(QR_STORE).clear();
  tx.objectStore(FOLDER_STORE).clear();
  await txDone(tx);
}

export function makeId(prefix = 'qr'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

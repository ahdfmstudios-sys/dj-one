import type {
  FolderSource,
  ImportMode,
  LibraryBackupPayload,
  StorageStats,
  TrackRecord,
} from "@/lib/library/types";

const DB_NAME = "dj-one-library";
const DB_VERSION = 1;

const STORE_TRACKS = "tracks";
const STORE_BLOBS = "blobs";
const STORE_HANDLES = "handles";
const STORE_FOLDERS = "folders";
const STORE_FOLDER_HANDLES = "folderHandles";
const STORE_PREFS = "prefs";

interface StoredAudioBlob {
  id: string;
  blob: Blob;
  fileName: string;
  mimeType: string;
  size: number;
}

interface StoredFileHandle {
  id: string;
  handle: FileSystemFileHandle;
}

interface StoredFolderHandle {
  id: string;
  handle: FileSystemDirectoryHandle;
}

interface StoredPref {
  key: string;
  value: string;
}

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function openLibraryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error("IndexedDB is not available in this environment."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_FOLDER_HANDLES)) {
        db.createObjectStore(STORE_FOLDER_HANDLES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open DJ ONE storage."));
  });
}

function txPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
  });
}

export async function loadAllTracks(): Promise<TrackRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(STORE_TRACKS, "readonly");
    const records = await txPromise(tx.objectStore(STORE_TRACKS).getAll() as IDBRequest<TrackRecord[]>);
    return records.sort((a, b) => b.addedAt - a.addedAt);
  } finally {
    db.close();
  }
}

export async function saveTrackRecord(
  track: TrackRecord,
  options?: { blob?: Blob; fileHandle?: FileSystemFileHandle },
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLibraryDb();
  try {
    const stores = [STORE_TRACKS, STORE_BLOBS, STORE_HANDLES];
    const tx = db.transaction(stores, "readwrite");
    tx.objectStore(STORE_TRACKS).put(track);

    if (options?.blob) {
      const entry: StoredAudioBlob = {
        id: track.id,
        blob: options.blob,
        fileName: track.fileName,
        mimeType: track.mimeType,
        size: track.size,
      };
      tx.objectStore(STORE_BLOBS).put(entry);
    }

    if (options?.fileHandle) {
      const entry: StoredFileHandle = { id: track.id, handle: options.fileHandle };
      tx.objectStore(STORE_HANDLES).put(entry);
    }

    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function updateStoredTrack(track: TrackRecord): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(STORE_TRACKS, "readwrite");
    tx.objectStore(STORE_TRACKS).put(track);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function deleteStoredTrack(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction([STORE_TRACKS, STORE_BLOBS, STORE_HANDLES], "readwrite");
    tx.objectStore(STORE_TRACKS).delete(id);
    tx.objectStore(STORE_BLOBS).delete(id);
    tx.objectStore(STORE_HANDLES).delete(id);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function clearAllLibraryData(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(
      [STORE_TRACKS, STORE_BLOBS, STORE_HANDLES, STORE_FOLDERS, STORE_FOLDER_HANDLES],
      "readwrite",
    );
    tx.objectStore(STORE_TRACKS).clear();
    tx.objectStore(STORE_BLOBS).clear();
    tx.objectStore(STORE_HANDLES).clear();
    tx.objectStore(STORE_FOLDERS).clear();
    tx.objectStore(STORE_FOLDER_HANDLES).clear();
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function getStoredTrackBlob(id: string): Promise<StoredAudioBlob | null> {
  if (!isIndexedDbAvailable()) return null;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(STORE_BLOBS, "readonly");
    const result = await txPromise(
      tx.objectStore(STORE_BLOBS).get(id) as IDBRequest<StoredAudioBlob | undefined>,
    );
    return result ?? null;
  } finally {
    db.close();
  }
}

export async function loadAllFolders(): Promise<FolderSource[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(STORE_FOLDERS, "readonly");
    const records = await txPromise(
      tx.objectStore(STORE_FOLDERS).getAll() as IDBRequest<FolderSource[]>,
    );
    return records.sort((a, b) => b.lastScannedAt - a.lastScannedAt);
  } finally {
    db.close();
  }
}

export async function saveFolderSource(
  folder: FolderSource,
  handle?: FileSystemDirectoryHandle,
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction([STORE_FOLDERS, STORE_FOLDER_HANDLES], "readwrite");
    tx.objectStore(STORE_FOLDERS).put(folder);
    if (handle) {
      const entry: StoredFolderHandle = { id: folder.id, handle };
      tx.objectStore(STORE_FOLDER_HANDLES).put(entry);
    }
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function getStoredFolderHandle(
  id: string,
): Promise<FileSystemDirectoryHandle | null> {
  if (!isIndexedDbAvailable()) return null;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(STORE_FOLDER_HANDLES, "readonly");
    const entry = await txPromise(
      tx.objectStore(STORE_FOLDER_HANDLES).get(id) as IDBRequest<StoredFolderHandle | undefined>,
    );
    return entry?.handle ?? null;
  } finally {
    db.close();
  }
}

export async function deleteFolderSource(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction([STORE_FOLDERS, STORE_FOLDER_HANDLES], "readwrite");
    tx.objectStore(STORE_FOLDERS).delete(id);
    tx.objectStore(STORE_FOLDER_HANDLES).delete(id);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function loadImportMode(): Promise<ImportMode> {
  if (!isIndexedDbAvailable()) return "copy";
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(STORE_PREFS, "readonly");
    const entry = await txPromise(
      tx.objectStore(STORE_PREFS).get("importMode") as IDBRequest<StoredPref | undefined>,
    );
    return entry?.value === "reference" ? "reference" : "copy";
  } finally {
    db.close();
  }
}

export async function saveImportMode(mode: ImportMode): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLibraryDb();
  try {
    const tx = db.transaction(STORE_PREFS, "readwrite");
    const pref: StoredPref = { key: "importMode", value: mode };
    tx.objectStore(STORE_PREFS).put(pref);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function computeStorageStats(tracks: TrackRecord[]): Promise<StorageStats> {
  let copiedCount = 0;
  let referenceCount = 0;
  let djOneBytes = 0;

  for (const track of tracks) {
    if (track.hasLocalCopy) {
      copiedCount += 1;
      djOneBytes += track.size;
    } else {
      referenceCount += 1;
    }
    if (track.artworkDataUrl) {
      djOneBytes += track.artworkDataUrl.length;
    }
  }

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  let persisted: boolean | null = null;
  let persistSupported = false;

  if (typeof navigator !== "undefined" && navigator.storage) {
    if (typeof navigator.storage.estimate === "function") {
      try {
        const estimate = await navigator.storage.estimate();
        quotaBytes = typeof estimate.quota === "number" ? estimate.quota : null;
        usageBytes = typeof estimate.usage === "number" ? estimate.usage : null;
      } catch {
        // Storage estimate not available in private browsing or restricted contexts.
      }
    }
    if (typeof navigator.storage.persist === "function") {
      persistSupported = true;
    }
    if (typeof navigator.storage.persisted === "function") {
      try {
        persisted = await navigator.storage.persisted();
      } catch {
        persisted = null;
      }
    }
  }

  return {
    trackCount: tracks.length,
    copiedCount,
    referenceCount,
    djOneBytes,
    quotaBytes,
    usageBytes,
    persisted,
    persistSupported,
  };
}

export async function requestBrowserPersistentStorage(): Promise<boolean | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return null;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export function buildLibraryBackupPayload(tracks: TrackRecord[]): LibraryBackupPayload {
  return {
    version: 1,
    app: "DJ ONE",
    exportedAt: new Date().toISOString(),
    note: "Metadata catalog backup for DJ ONE. Re-import audio files or export individual copies from Library.",
    tracks: tracks.map((track) => ({
      fingerprint: track.fingerprint,
      fileName: track.fileName,
      title: track.title,
      artist: track.artist,
      album: track.album,
      genre: track.genre,
      duration: track.duration,
      metadataEdited: track.metadataEdited,
    })),
  };
}
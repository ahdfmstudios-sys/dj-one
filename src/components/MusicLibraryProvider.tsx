import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  buildLibraryBackupPayload,
  clearAllLibraryData,
  computeStorageStats,
  deleteFolderSource,
  deleteStoredTrack,
  getStoredFolderHandle,
  getStoredTrackBlob,
  loadAllFolders,
  loadAllTracks,
  loadImportMode,
  requestBrowserPersistentStorage,
  saveFolderSource,
  saveImportMode,
  saveTrackRecord,
  updateStoredTrack,
} from "@/lib/library/db";
import {
  pickAndScanDirectory,
  scanExistingDirectoryHandle,
  scanWebkitDirectoryFiles,
  type FolderScanResult,
} from "@/lib/library/folder-scanner";
import {
  computeFileFingerprint,
  detectMetadataIssues,
  extractTrackMetadata,
} from "@/lib/library/metadata";
import {
  isAcceptedAudioFile,
  type FolderFileSnapshot,
  type FolderSource,
  type ImportMode,
  type ImportSummary,
  type LibraryBackupPayload,
  type SessionStatus,
  type StorageStats,
  type TrackMetadataPatch,
  type TrackRecord,
} from "@/lib/library/types";

interface MusicLibraryContextValue {
  tracks: TrackRecord[];
  folders: FolderSource[];
  importMode: ImportMode;
  storageStats: StorageStats;
  isLoaded: boolean;
  isBusy: boolean;
  busyLabel: string | null;
  lastSummary: ImportSummary | null;
  statusMessage: string | null;
  sessionStatus: SessionStatus;
  setSessionStatus: (status: SessionStatus) => void;
  importFiles: (files: FileList | File[], modeOverride?: ImportMode) => Promise<ImportSummary>;
  importFolderWithPicker: () => Promise<ImportSummary | null>;
  importFolderFromFiles: (
    files: FileList | File[],
    targetFolderId?: string,
  ) => Promise<ImportSummary>;
  rescanFolder: (folderId: string) => Promise<ImportSummary | "needs-repick">;
  removeFolder: (folderId: string) => Promise<void>;
  editTrackMetadata: (id: string, patch: TrackMetadataPatch) => Promise<void>;
  removeTrack: (id: string) => Promise<void>;
  clearLibrary: () => Promise<void>;
  changeImportMode: (mode: ImportMode) => Promise<void>;
  requestPersistence: () => Promise<boolean | null>;
  exportTrackCopy: (id: string) => Promise<boolean>;
  exportCatalogBackup: () => void;
  restoreCatalogBackup: (file: File) => Promise<number>;
  dismissSummary: () => void;
}

const EMPTY_STATS: StorageStats = {
  trackCount: 0,
  copiedCount: 0,
  referenceCount: 0,
  djOneBytes: 0,
  quotaBytes: null,
  usageBytes: null,
  persisted: null,
  persistSupported: false,
};

const MusicLibraryContext = createContext<MusicLibraryContextValue | null>(null);

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `trk-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function triggerDownload(blob: Blob, filename: string) {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MusicLibraryProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<TrackRecord[]>([]);
  const [folders, setFolders] = useState<FolderSource[]>([]);
  const [importMode, setImportModeState] = useState<ImportMode>("copy");
  const [storageStats, setStorageStats] = useState<StorageStats>(EMPTY_STATS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<ImportSummary | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("idle");

  const tracksRef = useRef<TrackRecord[]>([]);
  tracksRef.current = tracks;
  const foldersRef = useRef<FolderSource[]>([]);
  foldersRef.current = folders;
  const sessionFileMapRef = useRef<Map<string, File>>(new Map());

  const refreshStats = useCallback(async (nextTracks: TrackRecord[]) => {
    const stats = await computeStorageStats(nextTracks);
    setStorageStats(stats);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const [loadedTracks, loadedFolders, loadedMode] = await Promise.all([
          loadAllTracks(),
          loadAllFolders(),
          loadImportMode(),
        ]);
        if (cancelled) return;
        setTracks(loadedTracks);
        setFolders(loadedFolders);
        setImportModeState(loadedMode);
        setSessionStatus((prev) =>
          prev === "idle" || prev === "ready"
            ? loadedTracks.length > 0
              ? "ready"
              : "idle"
            : prev,
        );
        await refreshStats(loadedTracks);
      } finally {
        if (!cancelled) setIsLoaded(true);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [refreshStats]);

  const buildTrackFromFile = useCallback(
    async (
      file: File,
      mode: ImportMode,
      extras?: {
        existingId?: string;
        relativePath?: string;
        folderId?: string;
        fileHandle?: FileSystemFileHandle;
      },
    ): Promise<{ record: TrackRecord; blob?: Blob; fileHandle?: FileSystemFileHandle }> => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const [fingerprint, meta] = await Promise.all([
        computeFileFingerprint(file, bytes),
        extractTrackMetadata(file, bytes),
      ]);
      const now = Date.now();
      const id = extras?.existingId ?? makeId();
      const hasLocalCopy = mode === "copy";
      const hasFileHandle = Boolean(extras?.fileHandle);

      const record: TrackRecord = {
        id,
        fingerprint,
        fileName: file.name,
        ...(extras?.relativePath ? { relativePath: extras.relativePath } : {}),
        ...(extras?.folderId ? { folderId: extras.folderId } : {}),
        size: file.size,
        mimeType: file.type || "audio/mpeg",
        lastModified: file.lastModified,
        storageMode: mode,
        hasLocalCopy,
        hasFileHandle,
        title: meta.title,
        artist: meta.artist,
        album: meta.album,
        genre: meta.genre,
        duration: meta.duration,
        artworkDataUrl: meta.artworkDataUrl,
        metadataIssues: meta.metadataIssues,
        metadataEdited: false,
        addedAt: now,
        updatedAt: now,
      };

      if (hasLocalCopy) {
        const copiedBlob = new Blob([bytes], { type: record.mimeType });
        return { record, blob: copiedBlob };
      }

      sessionFileMapRef.current.set(id, file);
      return extras?.fileHandle ? { record, fileHandle: extras.fileHandle } : { record };
    },
    [],
  );

  const importFiles = useCallback(
    async (fileList: FileList | File[], modeOverride?: ImportMode): Promise<ImportSummary> => {
      const mode = modeOverride ?? importMode;
      const incoming = Array.from(fileList);
      const summary: ImportSummary = {
        sourceLabel: "File import",
        mode,
        added: 0,
        updated: 0,
        skippedDuplicates: 0,
        removed: 0,
        unsupported: 0,
        failed: 0,
      };

      setIsBusy(true);
      setBusyLabel(mode === "copy" ? "Copying tracks into DJ ONE…" : "Indexing tracks…");
      setStatusMessage(null);

      try {
        const existingFingerprints = new Set(tracksRef.current.map((t) => t.fingerprint));
        const addedTracks: TrackRecord[] = [];

        for (const file of incoming) {
          if (!isAcceptedAudioFile(file.name)) {
            summary.unsupported += 1;
            continue;
          }
          try {
            const built = await buildTrackFromFile(file, mode);
            if (existingFingerprints.has(built.record.fingerprint)) {
              summary.skippedDuplicates += 1;
              continue;
            }
            existingFingerprints.add(built.record.fingerprint);
            await saveTrackRecord(built.record, {
              ...(built.blob ? { blob: built.blob } : {}),
              ...(built.fileHandle ? { fileHandle: built.fileHandle } : {}),
            });
            addedTracks.push(built.record);
            summary.added += 1;
          } catch {
            summary.failed += 1;
          }
        }

        const nextTracks = [...addedTracks.reverse(), ...tracksRef.current];
        setTracks(nextTracks);
        setSessionStatus((prev) =>
          prev === "idle" && nextTracks.length > 0 ? "ready" : prev,
        );
        await refreshStats(nextTracks);
        setLastSummary(summary);
        return summary;
      } finally {
        setIsBusy(false);
        setBusyLabel(null);
      }
    },
    [buildTrackFromFile, importMode, refreshStats],
  );

  const applyFolderScan = useCallback(
    async (scan: FolderScanResult, existingFolderId?: string): Promise<ImportSummary> => {
      const mode = importMode;
      const existingFolder =
        (existingFolderId
          ? foldersRef.current.find((f) => f.id === existingFolderId)
          : foldersRef.current.find((f) => f.name === scan.folderName)) ?? null;

      const folderId = existingFolder?.id ?? makeId();
      const prevSnapshots = existingFolder?.fileSnapshots ?? {};
      const nextSnapshots: Record<string, FolderFileSnapshot> = {};

      const summary: ImportSummary = {
        sourceLabel: scan.folderName,
        mode,
        added: 0,
        updated: 0,
        skippedDuplicates: 0,
        removed: 0,
        unsupported: scan.unsupportedCount,
        failed: 0,
      };

      setIsBusy(true);
      setBusyLabel(`Scanning ${scan.folderName}…`);
      setStatusMessage(null);

      try {
        const trackById = new Map(tracksRef.current.map((t) => [t.id, t]));
        const fingerprintToTrackId = new Map(tracksRef.current.map((t) => [t.fingerprint, t.id]));
        const seenPaths = new Set<string>();

        for (const item of scan.files) {
          seenPaths.add(item.relativePath);
          const prevEntry = prevSnapshots[item.relativePath];

          if (
            prevEntry &&
            prevEntry.size === item.file.size &&
            prevEntry.lastModified === item.file.lastModified &&
            trackById.has(prevEntry.trackId)
          ) {
            nextSnapshots[item.relativePath] = prevEntry;
            summary.skippedDuplicates += 1;
            continue;
          }

          try {
            const isChangedExisting = Boolean(prevEntry && trackById.has(prevEntry.trackId));
            const built = await buildTrackFromFile(item.file, mode, {
              ...(isChangedExisting && prevEntry ? { existingId: prevEntry.trackId } : {}),
              relativePath: item.relativePath,
              folderId,
              ...(item.fileHandle ? { fileHandle: item.fileHandle } : {}),
            });

            const existingSameFingerprint = fingerprintToTrackId.get(built.record.fingerprint);
            if (!isChangedExisting && existingSameFingerprint) {
              nextSnapshots[item.relativePath] = {
                size: item.file.size,
                lastModified: item.file.lastModified,
                trackId: existingSameFingerprint,
                fingerprint: built.record.fingerprint,
              };
              summary.skippedDuplicates += 1;
              continue;
            }

            await saveTrackRecord(built.record, {
              ...(built.blob ? { blob: built.blob } : {}),
              ...(built.fileHandle ? { fileHandle: built.fileHandle } : {}),
            });

            trackById.set(built.record.id, built.record);
            fingerprintToTrackId.set(built.record.fingerprint, built.record.id);
            nextSnapshots[item.relativePath] = {
              size: item.file.size,
              lastModified: item.file.lastModified,
              trackId: built.record.id,
              fingerprint: built.record.fingerprint,
            };

            if (isChangedExisting) {
              summary.updated += 1;
            } else {
              summary.added += 1;
            }
          } catch {
            summary.failed += 1;
          }
        }

        // Detect files that disappeared from the folder since last scan.
        for (const [oldPath, oldEntry] of Object.entries(prevSnapshots)) {
          if (!seenPaths.has(oldPath)) {
            summary.removed += 1;
            const stored = trackById.get(oldEntry.trackId);
            // In Access Original Files mode, remove dead references; keep DJ ONE local copies intact.
            if (stored && !stored.hasLocalCopy) {
              await deleteStoredTrack(stored.id);
              trackById.delete(stored.id);
              sessionFileMapRef.current.delete(stored.id);
            }
          }
        }

        const folderRecord: FolderSource = {
          id: folderId,
          name: scan.folderName,
          mode: scan.mode,
          subfoldersIncluded: scan.subfoldersIncluded,
          lastScannedAt: Date.now(),
          trackCount: Object.keys(nextSnapshots).length,
          fileSnapshots: nextSnapshots,
        };
        await saveFolderSource(folderRecord, scan.directoryHandle);

        const nextTracks = Array.from(trackById.values()).sort((a, b) => b.addedAt - a.addedAt);
        const nextFolders = [
          folderRecord,
          ...foldersRef.current.filter((f) => f.id !== folderId),
        ];

        setTracks(nextTracks);
        setFolders(nextFolders);
        setSessionStatus((prev) =>
          prev === "idle" && nextTracks.length > 0 ? "ready" : prev,
        );
        await refreshStats(nextTracks);
        setLastSummary(summary);
        return summary;
      } finally {
        setIsBusy(false);
        setBusyLabel(null);
      }
    },
    [buildTrackFromFile, importMode, refreshStats],
  );

  const importFolderWithPicker = useCallback(async (): Promise<ImportSummary | null> => {
    setStatusMessage(null);
    const scan = await pickAndScanDirectory();
    if (!scan) return null;
    return applyFolderScan(scan);
  }, [applyFolderScan]);

  const importFolderFromFiles = useCallback(
    async (files: FileList | File[], targetFolderId?: string): Promise<ImportSummary> => {
      const scan = scanWebkitDirectoryFiles(files);
      return applyFolderScan(scan, targetFolderId);
    },
    [applyFolderScan],
  );

  const rescanFolder = useCallback(
    async (folderId: string): Promise<ImportSummary | "needs-repick"> => {
      const handle = await getStoredFolderHandle(folderId);
      if (!handle) return "needs-repick";
      const scan = await scanExistingDirectoryHandle(handle);
      return applyFolderScan(scan, folderId);
    },
    [applyFolderScan],
  );

  const removeFolder = useCallback(async (folderId: string) => {
    await deleteFolderSource(folderId);
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
  }, []);

  const editTrackMetadata = useCallback(async (id: string, patch: TrackMetadataPatch) => {
    const existing = tracksRef.current.find((t) => t.id === id);
    if (!existing) return;

    const title = patch.title.trim() || existing.title;
    const artist = patch.artist.trim() || "Unknown Artist";
    const album = patch.album.trim() || "Unknown Album";
    const genre = patch.genre.trim();

    const metadataIssues = detectMetadataIssues({
      title,
      artist,
      album,
      genre,
      duration: existing.duration,
      hadEmbeddedTitle: true,
      hadEmbeddedArtist: artist.toLowerCase() !== "unknown artist",
    });

    const updated: TrackRecord = {
      ...existing,
      title,
      artist,
      album,
      genre,
      metadataIssues,
      metadataEdited: true,
      updatedAt: Date.now(),
    };

    await updateStoredTrack(updated);
    setTracks((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }, []);

  const removeTrack = useCallback(
    async (id: string) => {
      await deleteStoredTrack(id);
      sessionFileMapRef.current.delete(id);
      const nextTracks = tracksRef.current.filter((t) => t.id !== id);
      setTracks(nextTracks);
      if (nextTracks.length === 0) {
        setSessionStatus((prev) => (prev === "ready" ? "idle" : prev));
      }
      await refreshStats(nextTracks);
    },
    [refreshStats],
  );

  const clearLibrary = useCallback(async () => {
    await clearAllLibraryData();
    sessionFileMapRef.current.clear();
    setTracks([]);
    setFolders([]);
    setLastSummary(null);
    setSessionStatus((prev) => (prev === "ready" ? "idle" : prev));
    await refreshStats([]);
  }, [refreshStats]);

  const changeImportMode = useCallback(async (mode: ImportMode) => {
    setImportModeState(mode);
    await saveImportMode(mode);
  }, []);

  const requestPersistence = useCallback(async (): Promise<boolean | null> => {
    const granted = await requestBrowserPersistentStorage();
    await refreshStats(tracksRef.current);
    if (granted === true) {
      setStatusMessage("Persistent browser storage granted for DJ ONE.");
    } else if (granted === false) {
      setStatusMessage(
        "Browser kept best-effort storage. Installing DJ ONE to your home screen often improves persistence.",
      );
    } else {
      setStatusMessage("This browser does not expose a persistent storage request.");
    }
    return granted;
  }, [refreshStats]);

  const exportTrackCopy = useCallback(async (id: string): Promise<boolean> => {
    const stored = await getStoredTrackBlob(id);
    if (!stored) return false;
    triggerDownload(stored.blob, stored.fileName);
    return true;
  }, []);

  const exportCatalogBackup = useCallback(() => {
    const payload = buildLibraryBackupPayload(tracksRef.current);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(blob, `dj-one-library-backup-${dateStamp}.json`);
    setStatusMessage(`Exported catalog backup for ${payload.tracks.length} tracks.`);
  }, []);

  const restoreCatalogBackup = useCallback(async (file: File): Promise<number> => {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<LibraryBackupPayload>;
    if (parsed.app !== "DJ ONE" || !Array.isArray(parsed.tracks)) {
      throw new Error("Not a valid DJ ONE catalog backup file.");
    }

    const byFingerprint = new Map(parsed.tracks.map((item) => [item.fingerprint, item]));
    const byFileName = new Map(parsed.tracks.map((item) => [item.fileName, item]));
    let restoredCount = 0;
    const nextTracks: TrackRecord[] = [];

    for (const track of tracksRef.current) {
      const match = byFingerprint.get(track.fingerprint) ?? byFileName.get(track.fileName);
      if (!match) {
        nextTracks.push(track);
        continue;
      }
      const updated: TrackRecord = {
        ...track,
        title: match.title || track.title,
        artist: match.artist || track.artist,
        album: match.album || track.album,
        genre: match.genre ?? track.genre,
        metadataEdited: true,
        metadataIssues: detectMetadataIssues({
          title: match.title || track.title,
          artist: match.artist || track.artist,
          album: match.album || track.album,
          genre: match.genre ?? track.genre,
          duration: track.duration,
          hadEmbeddedTitle: true,
          hadEmbeddedArtist: (match.artist || track.artist).toLowerCase() !== "unknown artist",
        }),
        updatedAt: Date.now(),
      };
      await updateStoredTrack(updated);
      nextTracks.push(updated);
      restoredCount += 1;
    }

    setTracks(nextTracks);
    setStatusMessage(
      restoredCount > 0
        ? `Restored metadata for ${restoredCount} matching ${restoredCount === 1 ? "track" : "tracks"}.`
        : "No matching tracks in your library matched that backup file.",
    );
    return restoredCount;
  }, []);

  const dismissSummary = useCallback(() => {
    setLastSummary(null);
    setStatusMessage(null);
  }, []);

  return (
    <MusicLibraryContext.Provider
      value={{
        tracks,
        folders,
        importMode,
        storageStats,
        isLoaded,
        isBusy,
        busyLabel,
        lastSummary,
        statusMessage,
        sessionStatus,
        setSessionStatus,
        importFiles,
        importFolderWithPicker,
        importFolderFromFiles,
        rescanFolder,
        removeFolder,
        editTrackMetadata,
        removeTrack,
        clearLibrary,
        changeImportMode,
        requestPersistence,
        exportTrackCopy,
        exportCatalogBackup,
        restoreCatalogBackup,
        dismissSummary,
      }}
    >
      {children}
    </MusicLibraryContext.Provider>
  );
}

export function useMusicLibrary() {
  const value = useContext(MusicLibraryContext);
  if (!value) throw new Error("useMusicLibrary requires MusicLibraryProvider");
  return value;
}
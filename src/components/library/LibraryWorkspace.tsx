import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { FolderOpen, Loader2, Plus, X } from "lucide-react";
import { CollectionsSection } from "@/components/library/CollectionsSection";
import { StorageManagerSection } from "@/components/library/StorageManagerSection";
import {
  TrackListSection,
  type CollectionFilter,
} from "@/components/library/TrackListSection";
import { TrackMetadataModal } from "@/components/library/TrackMetadataModal";
import { useMusicLibrary } from "@/components/MusicLibraryProvider";
import { detectFolderAccessCapabilities } from "@/lib/library/folder-scanner";
import { ACCEPT_AUDIO_ATTRIBUTE, formatBytes, type TrackRecord } from "@/lib/library/types";
import { cn } from "@/lib/utils";

type LibraryView = "tracks" | "collections" | "storage";

export function LibraryWorkspace() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const rescanFolderIdRef = useRef<string | undefined>(undefined);

  const {
    tracks,
    folders,
    importMode,
    storageStats,
    isBusy,
    busyLabel,
    lastSummary,
    statusMessage,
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
  } = useMusicLibrary();

  const [activeView, setActiveView] = useState<LibraryView>("tracks");
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>(null);
  const [editingTrack, setEditingTrack] = useState<TrackRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const capabilities = useMemo(() => detectFolderAccessCapabilities(), []);

  useEffect(() => {
    const folderInput = folderInputRef.current;
    if (!folderInput) return;
    folderInput.setAttribute("webkitdirectory", "");
    folderInput.setAttribute("directory", "");
  }, []);

  async function handleFileSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setActionError(null);
    await importFiles(files);
  }

  async function handleFolderFallbackSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    const targetId = rescanFolderIdRef.current;
    rescanFolderIdRef.current = undefined;
    if (files.length === 0) return;
    setActionError(null);
    await importFolderFromFiles(files, targetId);
  }

  async function handleImportFolderClick() {
    setActionError(null);
    if (capabilities.directoryPickerSupported) {
      try {
        await importFolderWithPicker();
        return;
      } catch (error) {
        if (capabilities.webkitDirectorySupported) {
          folderInputRef.current?.click();
          return;
        }
        setActionError(
          error instanceof Error ? error.message : "Could not open the folder picker.",
        );
        return;
      }
    }

    if (capabilities.webkitDirectorySupported) {
      folderInputRef.current?.click();
      return;
    }

    // Reliable fallback when neither folder API is exposed on the device/browser.
    fileInputRef.current?.click();
  }

  async function handleRescanFolder(folderId: string) {
    setActionError(null);
    try {
      const result = await rescanFolder(folderId);
      if (result === "needs-repick") {
        rescanFolderIdRef.current = folderId;
        folderInputRef.current?.click();
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not rescan folder.");
    }
  }

  async function handleRestoreCatalog(file: File) {
    setActionError(null);
    try {
      await restoreCatalogBackup(file);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not read backup file.");
    }
  }

  return (
    <main className="flex flex-1 flex-col px-6 pt-5 pb-6">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_AUDIO_ATTRIBUTE}
        multiple
        onChange={(e) => void handleFileSelection(e)}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      <input
        ref={folderInputRef}
        type="file"
        multiple
        onChange={(e) => void handleFolderFallbackSelection(e)}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => fileInputRef.current?.click()}
          className="dj-pill-button inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <Plus className="h-4 w-4 shrink-0 text-primary" strokeWidth={2} aria-hidden="true" />
          <span>Import Music</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleImportFolderClick()}
          className="dj-pill-button inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <FolderOpen
            className="h-4 w-4 shrink-0 text-primary"
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <span>Import Folder</span>
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 px-1 text-[11px] text-muted-foreground">
        <span>
          Mode:{" "}
          <strong className="font-medium text-foreground">
            {importMode === "copy" ? "Import & Copy" : "Original Files"}
          </strong>
        </span>
        <span>
          {storageStats.trackCount} {storageStats.trackCount === 1 ? "track" : "tracks"} ·{" "}
          {formatBytes(storageStats.djOneBytes)}
        </span>
      </div>

      {isBusy ? (
        <div
          role="status"
          className="dj-status-pill mt-3 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs text-foreground"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
          <span>{busyLabel ?? "Processing audio files…"}</span>
        </div>
      ) : null}

      {actionError ? (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-2xl border border-destructive/40 bg-destructive/15 px-3.5 py-2.5 text-xs text-foreground">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {lastSummary ? (
        <div className="dj-panel mt-3 flex items-start justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs">
          <div className="min-w-0">
            <p className="font-medium text-foreground">{lastSummary.sourceLabel}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {lastSummary.added} added
              {lastSummary.updated > 0 ? ` · ${lastSummary.updated} updated` : ""}
              {lastSummary.skippedDuplicates > 0
                ? ` · ${lastSummary.skippedDuplicates} duplicates skipped`
                : ""}
              {lastSummary.removed > 0 ? ` · ${lastSummary.removed} removed in folder` : ""}
              {lastSummary.unsupported > 0 ? ` · ${lastSummary.unsupported} unsupported` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissSummary}
            aria-label="Dismiss import summary"
            className="rounded-full p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {statusMessage ? (
        <div className="dj-status-pill mt-3 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs text-foreground">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={dismissSummary}
            aria-label="Dismiss notice"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Library sections"
        className="dj-liquid-capsule mt-4 grid grid-cols-3 rounded-full p-1"
      >
        {(
          [
            { id: "tracks", label: "Tracks" },
            { id: "collections", label: "Collections" },
            { id: "storage", label: "Storage" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeView === tab.id}
            onClick={() => setActiveView(tab.id)}
            className={cn(
              "cursor-pointer rounded-full py-2 text-xs font-medium transition-all",
              activeView === tab.id
                ? "dj-liquid-pill text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeView === "tracks" ? (
        <TrackListSection
          tracks={tracks}
          collectionFilter={collectionFilter}
          onClearCollectionFilter={() => setCollectionFilter(null)}
          onEditTrack={(track) => setEditingTrack(track)}
          onRemoveTrack={(id) => void removeTrack(id)}
          onExportTrack={(id) => void exportTrackCopy(id)}
        />
      ) : null}

      {activeView === "collections" ? (
        <CollectionsSection
          tracks={tracks}
          onSelectCollection={(filter) => {
            setCollectionFilter(filter);
            setActiveView("tracks");
          }}
        />
      ) : null}

      {activeView === "storage" ? (
        <StorageManagerSection
          stats={storageStats}
          importMode={importMode}
          folders={folders}
          capabilities={capabilities}
          isBusy={isBusy}
          onChangeImportMode={(mode) => void changeImportMode(mode)}
          onRequestPersistence={() => void requestPersistence()}
          onRescanFolder={(folderId) => void handleRescanFolder(folderId)}
          onRemoveFolder={(folderId) => void removeFolder(folderId)}
          onExportCatalog={exportCatalogBackup}
          onRestoreCatalog={(file) => void handleRestoreCatalog(file)}
          onClearLibrary={() => void clearLibrary()}
        />
      ) : null}

      <TrackMetadataModal
        track={editingTrack}
        onClose={() => setEditingTrack(null)}
        onSave={editTrackMetadata}
      />
    </main>
  );
}
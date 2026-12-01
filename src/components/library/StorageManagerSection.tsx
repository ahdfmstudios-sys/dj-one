import { useRef, useState, type ChangeEvent } from "react";
import {
  Download,
  FolderSync,
  HardDrive,
  Info,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import type { FolderAccessCapabilities } from "@/lib/library/folder-scanner";
import {
  formatBytes,
  type FolderSource,
  type ImportMode,
  type StorageStats,
} from "@/lib/library/types";
import { cn } from "@/lib/utils";

interface StorageManagerSectionProps {
  stats: StorageStats;
  importMode: ImportMode;
  folders: FolderSource[];
  capabilities: FolderAccessCapabilities;
  isBusy: boolean;
  onChangeImportMode: (mode: ImportMode) => void;
  onRequestPersistence: () => void;
  onRescanFolder: (folderId: string) => void;
  onRemoveFolder: (folderId: string) => void;
  onExportCatalog: () => void;
  onRestoreCatalog: (file: File) => void;
  onClearLibrary: () => void;
}

export function StorageManagerSection({
  stats,
  importMode,
  folders,
  capabilities,
  isBusy,
  onChangeImportMode,
  onRequestPersistence,
  onRescanFolder,
  onRemoveFolder,
  onExportCatalog,
  onRestoreCatalog,
  onClearLibrary,
}: StorageManagerSectionProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const quotaPct =
    stats.quotaBytes && stats.usageBytes !== null && stats.quotaBytes > 0
      ? Math.min(100, Math.max(1, (stats.usageBytes / stats.quotaBytes) * 100))
      : null;

  function handleBackupPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onRestoreCatalog(file);
  }

  return (
    <div className="mt-4 space-y-4">
      <section className="dj-panel rounded-3xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-foreground">
              Local Storage Usage
            </h2>
          </div>
          <span className="rounded-full bg-secondary/80 px-2.5 py-0.5 text-[11px] font-medium text-primary">
            {formatBytes(stats.djOneBytes)}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-background/45 px-2 py-2.5">
            <p className="font-display text-base font-semibold text-foreground">
              {stats.trackCount}
            </p>
            <p className="text-[10.5px] text-muted-foreground">Tracks</p>
          </div>
          <div className="rounded-2xl bg-background/45 px-2 py-2.5">
            <p className="font-display text-base font-semibold text-primary">
              {stats.copiedCount}
            </p>
            <p className="text-[10.5px] text-muted-foreground">Local Copies</p>
          </div>
          <div className="rounded-2xl bg-background/45 px-2 py-2.5">
            <p className="font-display text-base font-semibold text-foreground">
              {stats.referenceCount}
            </p>
            <p className="text-[10.5px] text-muted-foreground">Original Refs</p>
          </div>
        </div>

        {quotaPct !== null && stats.quotaBytes ? (
          <div className="mt-3">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Browser storage used</span>
              <span>
                {formatBytes(stats.usageBytes ?? 0)} / {formatBytes(stats.quotaBytes)}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Persistent Storage:{" "}
              <span className={stats.persisted ? "text-primary" : "text-muted-foreground"}>
                {stats.persisted === true
                  ? "Protected"
                  : stats.persisted === false
                    ? "Best effort"
                    : "Unavailable"}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Ask the browser not to evict DJ ONE&apos;s local copies under storage pressure.
            </p>
          </div>
          {stats.persistSupported && stats.persisted !== true ? (
            <button
              type="button"
              onClick={onRequestPersistence}
              className="dj-pill-button shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-medium text-foreground"
            >
              Request
            </button>
          ) : null}
        </div>
      </section>

      <section className="dj-panel rounded-3xl p-4">
        <h2 className="font-display text-sm font-semibold text-foreground">Import Storage Mode</h2>
        <div className="mt-3 grid grid-cols-1 gap-2">
          <button
            type="button"
            aria-pressed={importMode === "copy"}
            onClick={() => onChangeImportMode("copy")}
            className={cn(
              "cursor-pointer rounded-2xl border p-3 text-left transition-colors",
              importMode === "copy"
                ? "border-primary/60 bg-primary/10"
                : "border-border bg-background/35 hover:border-border/80",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Import &amp; Copy (Default)
              </span>
              {importMode === "copy" ? (
                <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-medium text-primary">
                  Active
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
              Copies audio into DJ ONE&apos;s own local storage. Deleting the original file on your
              phone keeps your DJ ONE copy safe.
            </p>
          </button>

          <button
            type="button"
            aria-pressed={importMode === "reference"}
            onClick={() => onChangeImportMode("reference")}
            className={cn(
              "cursor-pointer rounded-2xl border p-3 text-left transition-colors",
              importMode === "reference"
                ? "border-primary/60 bg-primary/10"
                : "border-border bg-background/35 hover:border-border/80",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Access Original Files (Optional)
              </span>
              {importMode === "reference" ? (
                <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-medium text-primary">
                  Active
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
              Indexes metadata without duplicating audio bytes. Uses less storage, but relies on
              browser file permissions and the original file staying in place.
            </p>
          </button>
        </div>
      </section>

      <section className="dj-panel rounded-3xl p-4">
        <div className="flex items-center gap-2">
          <FolderSync className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-foreground">
            Scanned Music Folders
          </h2>
        </div>

        {folders.length === 0 ? (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            No music folders scanned yet. Tap <strong>Import Folder</strong> above to scan a folder
            such as Internal storage/Music.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border/60">
            {folders.map((folder) => (
              <li key={folder.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{folder.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {folder.trackCount} {folder.trackCount === 1 ? "track" : "tracks"} ·{" "}
                    {folder.subfoldersIncluded ? "Includes subfolders" : "Top folder"} ·{" "}
                    {folder.mode === "directory-handle" ? "Direct handle" : "Folder snapshot"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onRescanFolder(folder.id)}
                    aria-label={`Rescan ${folder.name}`}
                    className="dj-pill-button inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-foreground disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3 text-primary" aria-hidden="true" />
                    Rescan
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFolder(folder.id)}
                    aria-label={`Forget folder ${folder.name}`}
                    className="rounded-lg p-1.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 rounded-2xl border border-border/70 bg-background/45 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
            <Info className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Android Browser &amp; PWA Folder Access
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {capabilities.summary}
          </p>
        </div>
      </section>

      <section className="dj-panel rounded-3xl p-4">
        <h2 className="font-display text-sm font-semibold text-foreground">
          Backup, Export &amp; Reset
        </h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
          Export your metadata catalog anytime, or download individual copied tracks from the Tracks
          tab. Nothing is ever uploaded to a cloud server.
        </p>

        <input
          ref={restoreInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleBackupPick}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={stats.trackCount === 0}
            onClick={onExportCatalog}
            className="dj-pill-button inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-foreground disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Export Catalog
          </button>
          <button
            type="button"
            disabled={stats.trackCount === 0}
            onClick={() => restoreInputRef.current?.click()}
            className="dj-pill-button inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-foreground disabled:opacity-45"
          >
            <Upload className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Restore Metadata
          </button>
        </div>

        <div className="mt-4 border-t border-border/60 pt-3">
          {!confirmClear ? (
            <button
              type="button"
              disabled={stats.trackCount === 0 && folders.length === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/20 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Library
            </button>
          ) : (
            <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3">
              <p className="text-xs font-medium text-foreground">
                Remove all {stats.trackCount} tracks and copied files from DJ ONE?
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Original files on your phone are not affected.
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(false);
                    onClearLibrary();
                  }}
                  className="cursor-pointer rounded-full bg-destructive px-3.5 py-1.5 text-xs font-medium text-destructive-foreground"
                >
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground/85">
          Local copies stay strictly on this device. Uninstalling DJ ONE, clearing browser or app
          data, browser storage eviction, or losing your device can still permanently remove local
          copies.
        </p>
      </section>
    </div>
  );
}
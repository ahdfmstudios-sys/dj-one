export const ACCEPTED_AUDIO_EXTENSIONS = [
  ".mp3",
  ".flac",
  ".wav",
  ".aac",
  ".m4a",
  ".ogg",
] as const;

export const ACCEPT_AUDIO_ATTRIBUTE = ACCEPTED_AUDIO_EXTENSIONS.join(",");

export function isAcceptedAudioFile(name: string): boolean {
  const lower = name.toLowerCase();
  return ACCEPTED_AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export type ImportMode = "copy" | "reference";

export type MetadataIssue =
  | "missing-title"
  | "missing-artist"
  | "missing-album"
  | "missing-genre"
  | "missing-duration"
  | "suspect-metadata";

export type SessionStatus = "idle" | "ready" | "welcome" | "playing" | "up-next" | "fin";

export interface TrackRecord {
  id: string;
  fingerprint: string;
  fileName: string;
  relativePath?: string;
  folderId?: string;
  size: number;
  mimeType: string;
  lastModified: number;
  storageMode: ImportMode;
  hasLocalCopy: boolean;
  hasFileHandle: boolean;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number | null;
  artworkDataUrl: string | null;
  metadataIssues: MetadataIssue[];
  metadataEdited: boolean;
  addedAt: number;
  updatedAt: number;
}

export interface FolderFileSnapshot {
  size: number;
  lastModified: number;
  trackId: string;
  fingerprint: string;
}

export interface FolderSource {
  id: string;
  name: string;
  mode: "directory-handle" | "snapshot";
  subfoldersIncluded: boolean;
  lastScannedAt: number;
  trackCount: number;
  fileSnapshots: Record<string, FolderFileSnapshot>;
}

export interface ImportSummary {
  sourceLabel: string;
  mode: ImportMode;
  added: number;
  updated: number;
  skippedDuplicates: number;
  removed: number;
  unsupported: number;
  failed: number;
}

export interface StorageStats {
  trackCount: number;
  copiedCount: number;
  referenceCount: number;
  djOneBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
  persisted: boolean | null;
  persistSupported: boolean;
}

export interface TrackMetadataPatch {
  title: string;
  artist: string;
  album: string;
  genre: string;
}

export interface LibraryBackupPayload {
  version: 1;
  app: "DJ ONE";
  exportedAt: string;
  note: string;
  tracks: Array<{
    fingerprint: string;
    fileName: string;
    title: string;
    artist: string;
    album: string;
    genre: string;
    duration: number | null;
    metadataEdited: boolean;
  }>;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return "--:--";
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"] as const;
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  const unit = units[index] ?? "GB";
  return `${value >= 100 || index === 0 ? Math.round(value) : value.toFixed(1)} ${unit}`;
}
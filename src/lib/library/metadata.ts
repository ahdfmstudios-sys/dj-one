import type { MetadataIssue, TrackRecord } from "@/lib/library/types";

const PLACEHOLDER_VALUES = new Set([
  "",
  "unknown",
  "unknown artist",
  "unknown album",
  "unknown title",
  "untitled",
  "various",
  "n/a",
  "none",
  "null",
  "audiotrack",
]);

const SUSPECT_TITLE_PATTERN =
  /^(track[\s_-]*\d+|audio[\s_-]*\d+|\d+[\s._-]*|.*\.(mp3|flac|wav|aac|m4a|ogg)|https?:\/\/)/i;

export interface ExtractedMetadata {
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number | null;
  artworkDataUrl: string | null;
  metadataIssues: MetadataIssue[];
}

export function stripAudioExtension(fileName: string): string {
  return fileName.replace(/\.(mp3|flac|wav|aac|m4a|ogg)$/i, "").trim();
}

export function parseFilenameFallback(fileName: string): { title: string; artist: string } {
  const base = stripAudioExtension(fileName).replace(/_/g, " ").trim();
  const cleaned = base.replace(/^\d{1,3}\s*[-._)]\s*/, "").trim();
  const parts = cleaned.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    const maybeArtist = parts[0]?.trim() ?? "";
    const maybeTitle = parts.slice(1).join(" - ").trim();
    if (maybeArtist && maybeTitle) {
      return { artist: maybeArtist, title: maybeTitle };
    }
  }
  return { title: cleaned || base || fileName, artist: "" };
}

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER_VALUES.has(value.trim().toLowerCase());
}

export function detectMetadataIssues(fields: {
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number | null;
  hadEmbeddedTitle?: boolean;
  hadEmbeddedArtist?: boolean;
}): MetadataIssue[] {
  const issues: MetadataIssue[] = [];
  const title = fields.title.trim();
  const artist = fields.artist.trim();
  const album = fields.album.trim();
  const genre = fields.genre.trim();

  if (isPlaceholder(title) || fields.hadEmbeddedTitle === false) {
    issues.push("missing-title");
  }
  if (isPlaceholder(artist) || fields.hadEmbeddedArtist === false) {
    issues.push("missing-artist");
  }
  if (isPlaceholder(album)) {
    issues.push("missing-album");
  }
  if (isPlaceholder(genre)) {
    issues.push("missing-genre");
  }
  if (fields.duration === null || !Number.isFinite(fields.duration) || fields.duration <= 0) {
    issues.push("missing-duration");
  }
  if (
    (title && SUSPECT_TITLE_PATTERN.test(title)) ||
    (artist && /^https?:\/\/|www\./i.test(artist))
  ) {
    issues.push("suspect-metadata");
  }

  return issues;
}

export function describeMetadataIssue(issue: MetadataIssue): string {
  switch (issue) {
    case "missing-title":
      return "Missing title tag";
    case "missing-artist":
      return "Missing artist";
    case "missing-album":
      return "Missing album";
    case "missing-genre":
      return "Missing genre";
    case "missing-duration":
      return "Unknown duration";
    case "suspect-metadata":
      return "Check tag formatting";
  }
}

function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

async function probeAudioDuration(file: File): Promise<number | null> {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (typeof URL.createObjectURL !== "function") return null;

  return new Promise((resolve) => {
    const audio = new Audio();
    const url = URL.createObjectURL(file);
    let settled = false;

    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
      resolve(value);
    };

    const timer = window.setTimeout(() => finish(null), 1500);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null;
      finish(d);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    audio.src = url;
  });
}

export async function computeFileFingerprint(file: File, bytes?: Uint8Array): Promise<string> {
  const buffer = bytes ?? new Uint8Array(await file.arrayBuffer());
  const sliceSize = 64 * 1024;
  let sample: Uint8Array;

  if (buffer.byteLength <= sliceSize * 3) {
    sample = buffer;
  } else {
    const midStart = Math.floor((buffer.byteLength - sliceSize) / 2);
    sample = new Uint8Array(sliceSize * 3);
    sample.set(buffer.subarray(0, sliceSize), 0);
    sample.set(buffer.subarray(midStart, midStart + sliceSize), sliceSize);
    sample.set(buffer.subarray(buffer.byteLength - sliceSize), sliceSize * 2);
  }

  const sizePrefix = new TextEncoder().encode(`${file.size}:`);
  const combined = new Uint8Array(sizePrefix.byteLength + sample.byteLength);
  combined.set(sizePrefix, 0);
  combined.set(sample, sizePrefix.byteLength);

  if (typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const digest = await crypto.subtle.digest("SHA-256", combined);
      return Array.from(new Uint8Array(digest))
        .slice(0, 16)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      // Fallback below when subtle crypto is unavailable in insecure contexts.
    }
  }

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < combined.length; i += 1) {
    const byte = combined[i] ?? 0;
    h1 = Math.imul(h1 ^ byte, 0x01000193);
    h2 = Math.imul(h2 ^ (byte + i), 0x85ebca6b);
  }
  return `${file.size.toString(16)}-${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export async function extractTrackMetadata(
  file: File,
  preloadedBytes?: Uint8Array,
): Promise<ExtractedMetadata> {
  const bytes = preloadedBytes ?? new Uint8Array(await file.arrayBuffer());
  const fallback = parseFilenameFallback(file.name);

  let rawTitle = "";
  let rawArtist = "";
  let rawAlbum = "";
  let rawGenre = "";
  let duration: number | null = null;
  let artworkDataUrl: string | null = null;

  try {
    const { parseBuffer, selectCover } = await import("music-metadata");
    const parsed = await parseBuffer(bytes, {
      ...(file.type ? { mimeType: file.type } : {}),
      size: file.size,
      path: file.name,
    });

    rawTitle = parsed.common.title?.trim() ?? "";
    rawArtist = (parsed.common.artist ?? parsed.common.albumArtist ?? "").trim();
    rawAlbum = parsed.common.album?.trim() ?? "";
    rawGenre = (parsed.common.genres?.[0] ?? "").trim();
    if (typeof parsed.format.duration === "number" && parsed.format.duration > 0) {
      duration = parsed.format.duration;
    }

    const cover = selectCover(parsed.common.picture);
    if (cover && cover.data.byteLength > 0 && cover.data.byteLength <= 1_500_000) {
      const mime = cover.format || "image/jpeg";
      artworkDataUrl = bytesToDataUrl(cover.data, mime);
    }
  } catch {
    // Unrecognized or minimal test audio files safely fall back to filename parsing.
  }

  if (duration === null) {
    duration = await probeAudioDuration(file);
  }

  const hadEmbeddedTitle = rawTitle.length > 0 && !isPlaceholder(rawTitle);
  const hadEmbeddedArtist = rawArtist.length > 0 && !isPlaceholder(rawArtist);

  const title = hadEmbeddedTitle ? rawTitle : fallback.title;
  const artist = hadEmbeddedArtist ? rawArtist : fallback.artist || "Unknown Artist";
  const album = rawAlbum && !isPlaceholder(rawAlbum) ? rawAlbum : "Unknown Album";
  const genre = rawGenre && !isPlaceholder(rawGenre) ? rawGenre : "";

  const metadataIssues = detectMetadataIssues({
    title,
    artist,
    album,
    genre,
    duration,
    hadEmbeddedTitle,
    hadEmbeddedArtist,
  });

  return {
    title,
    artist,
    album,
    genre,
    duration,
    artworkDataUrl,
    metadataIssues,
  };
}

export function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Identifies tracks that share the same normalized title + artist (potential metadata duplicates). */
export function findPotentialDuplicateIds(tracks: TrackRecord[]): Set<string> {
  const groups = new Map<string, string[]>();
  for (const track of tracks) {
    const titleKey = normalizeKey(track.title);
    const artistKey = normalizeKey(track.artist);
    if (!titleKey) continue;
    const key = `${titleKey}::${artistKey === "unknown artist" ? "" : artistKey}`;
    const list = groups.get(key) ?? [];
    list.push(track.id);
    groups.set(key, list);
  }

  const duplicates = new Set<string>();
  for (const ids of groups.values()) {
    if (ids.length > 1) {
      for (const id of ids) duplicates.add(id);
    }
  }
  return duplicates;
}
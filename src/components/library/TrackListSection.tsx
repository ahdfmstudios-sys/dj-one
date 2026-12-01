import { useMemo, useState } from "react";
import { AlertTriangle, Copy, Download, Music, Pencil, Search, Trash2, X } from "lucide-react";
import { findPotentialDuplicateIds } from "@/lib/library/metadata";
import { formatBytes, formatDuration, type TrackRecord } from "@/lib/library/types";
import { cn } from "@/lib/utils";

export type CollectionFilter =
  | { type: "artist"; value: string }
  | { type: "album"; value: string }
  | { type: "genre"; value: string }
  | { type: "issues"; value: string }
  | null;

interface TrackListSectionProps {
  tracks: TrackRecord[];
  collectionFilter: CollectionFilter;
  onClearCollectionFilter: () => void;
  onEditTrack: (track: TrackRecord) => void;
  onRemoveTrack: (id: string) => void;
  onExportTrack: (id: string) => void;
}

type QuickFilter = "all" | "issues" | "duplicates";

export function TrackListSection({
  tracks,
  collectionFilter,
  onClearCollectionFilter,
  onEditTrack,
  onRemoveTrack,
  onExportTrack,
}: TrackListSectionProps) {
  const [query, setQuery] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");

  const duplicateIds = useMemo(() => findPotentialDuplicateIds(tracks), [tracks]);
  const issueCount = useMemo(
    () => tracks.filter((t) => t.metadataIssues.length > 0).length,
    [tracks],
  );

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks.filter((track) => {
      if (collectionFilter) {
        if (collectionFilter.type === "artist" && track.artist !== collectionFilter.value) {
          return false;
        }
        if (collectionFilter.type === "album" && track.album !== collectionFilter.value) {
          return false;
        }
        if (
          collectionFilter.type === "genre" &&
          (track.genre || "Unspecified") !== collectionFilter.value
        ) {
          return false;
        }
        if (collectionFilter.type === "issues" && track.metadataIssues.length === 0) {
          return false;
        }
      }

      if (quickFilter === "issues" && track.metadataIssues.length === 0) return false;
      if (quickFilter === "duplicates" && !duplicateIds.has(track.id)) return false;

      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q) ||
        track.album.toLowerCase().includes(q) ||
        track.genre.toLowerCase().includes(q) ||
        track.fileName.toLowerCase().includes(q)
      );
    });
  }, [collectionFilter, duplicateIds, query, quickFilter, tracks]);

  if (tracks.length === 0) {
    return (
      <div className="dj-panel mt-5 rounded-3xl px-6 py-9 text-center">
        <Music className="mx-auto h-6 w-6 text-primary" strokeWidth={1.6} aria-hidden="true" />
        <h2 className="mt-4 font-display text-[1.05rem] font-semibold tracking-[-0.02em] text-foreground">
          Your library is empty
        </h2>
        <p className="mx-auto mt-2 max-w-[30ch] text-sm leading-relaxed text-muted-foreground">
          Import audio files or a music folder. DJ ONE copies tracks locally so they stay after
          refreshes.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search title, artist, album, genre…"
          aria-label="Search library"
          className="dj-panel w-full rounded-full py-2.5 pr-9 pl-10 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "all", label: `All (${tracks.length})` },
            { id: "issues", label: `Needs fix (${issueCount})` },
            { id: "duplicates", label: `Duplicates (${duplicateIds.size})` },
          ] as const
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setQuickFilter(chip.id)}
            className={cn(
              "cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors",
              quickFilter === chip.id
                ? "dj-liquid-pill text-foreground"
                : "border border-border bg-secondary/40 text-muted-foreground hover:text-foreground",
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {collectionFilter ? (
        <div className="dj-status-pill flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs">
          <span className="truncate text-foreground">
            <span className="capitalize text-muted-foreground">{collectionFilter.type}: </span>
            {collectionFilter.value}
          </span>
          <button
            type="button"
            onClick={onClearCollectionFilter}
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Clear
          </button>
        </div>
      ) : null}

      {filteredTracks.length === 0 ? (
        <div className="dj-panel rounded-3xl px-5 py-7 text-center text-sm text-muted-foreground">
          No tracks match your current filter.
        </div>
      ) : (
        <ul className="dj-panel divide-y divide-border/60 rounded-3xl px-2 py-1">
          {filteredTracks.map((track) => {
            const hasIssues = track.metadataIssues.length > 0;
            const isDuplicate = duplicateIds.has(track.id);
            return (
              <li key={track.id} className="flex items-center gap-3 px-2.5 py-3">
                {track.artworkDataUrl ? (
                  <img
                    src={track.artworkDataUrl}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary/80 text-primary">
                    <Music className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-medium text-foreground">{track.title}</p>
                    {hasIssues ? (
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0 text-warning"
                        aria-label="Metadata needs attention"
                      />
                    ) : null}
                    {isDuplicate ? (
                      <Copy
                        className="h-3.5 w-3.5 shrink-0 text-primary"
                        aria-label="Possible duplicate track"
                      />
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {track.artist} · {track.album}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted-foreground/85">
                    <span>{formatDuration(track.duration)}</span>
                    <span>·</span>
                    <span>{formatBytes(track.size)}</span>
                    {track.genre ? (
                      <>
                        <span>·</span>
                        <span className="truncate">{track.genre}</span>
                      </>
                    ) : null}
                    <span>·</span>
                    <span className={track.hasLocalCopy ? "text-primary" : "text-warning"}>
                      {track.hasLocalCopy ? "Local copy" : "Original ref"}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onEditTrack(track)}
                    aria-label={`Edit ${track.title}`}
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {track.hasLocalCopy ? (
                    <button
                      type="button"
                      onClick={() => onExportTrack(track.id)}
                      aria-label={`Export ${track.title}`}
                      className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onRemoveTrack(track.id)}
                    aria-label={`Remove ${track.title}`}
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
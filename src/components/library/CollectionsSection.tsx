import { useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, Disc3, Mic2, Music, Tag } from "lucide-react";
import type { CollectionFilter } from "@/components/library/TrackListSection";
import type { TrackRecord } from "@/lib/library/types";
import { cn } from "@/lib/utils";

type CollectionTab = "artists" | "albums" | "genres";

interface CollectionsSectionProps {
  tracks: TrackRecord[];
  onSelectCollection: (filter: NonNullable<CollectionFilter>) => void;
}

interface CollectionGroup {
  name: string;
  count: number;
  subtitle: string;
  artwork: string | null;
}

export function CollectionsSection({ tracks, onSelectCollection }: CollectionsSectionProps) {
  const [groupBy, setGroupBy] = useState<CollectionTab>("artists");

  const groups = useMemo(() => {
    const map = new Map<string, { tracks: TrackRecord[]; artwork: string | null }>();
    for (const track of tracks) {
      const key =
        groupBy === "artists"
          ? track.artist
          : groupBy === "albums"
            ? track.album
            : track.genre || "Unspecified";
      const entry = map.get(key) ?? { tracks: [], artwork: null };
      entry.tracks.push(track);
      if (!entry.artwork && track.artworkDataUrl) entry.artwork = track.artworkDataUrl;
      map.set(key, entry);
    }

    const list: CollectionGroup[] = [];
    for (const [name, entry] of map.entries()) {
      const subtitle =
        groupBy === "albums"
          ? (entry.tracks[0]?.artist ?? "Unknown Artist")
          : `${entry.tracks.length} ${entry.tracks.length === 1 ? "track" : "tracks"}`;
      list.push({
        name,
        count: entry.tracks.length,
        subtitle,
        artwork: entry.artwork,
      });
    }
    return list.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [groupBy, tracks]);

  const issueCount = useMemo(
    () => tracks.filter((t) => t.metadataIssues.length > 0).length,
    [tracks],
  );

  if (tracks.length === 0) {
    return (
      <div className="dj-panel mt-5 rounded-3xl px-6 py-9 text-center">
        <Disc3 className="mx-auto h-6 w-6 text-primary" strokeWidth={1.6} aria-hidden="true" />
        <h2 className="mt-4 font-display text-[1.05rem] font-semibold tracking-[-0.02em] text-foreground">
          No collections yet
        </h2>
        <p className="mx-auto mt-2 max-w-[30ch] text-sm leading-relaxed text-muted-foreground">
          Import tracks and DJ ONE will organize them by artists, albums, and genres.
        </p>
      </div>
    );
  }

  const Icon = groupBy === "artists" ? Mic2 : groupBy === "albums" ? Disc3 : Tag;

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: "artists", label: "Artists" },
            { id: "albums", label: "Albums" },
            { id: "genres", label: "Genres" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setGroupBy(tab.id)}
            className={cn(
              "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
              groupBy === tab.id
                ? "dj-liquid-pill text-foreground"
                : "border border-border bg-secondary/40 text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {issueCount > 0 ? (
        <button
          type="button"
          onClick={() => onSelectCollection({ type: "issues", value: "Missing or suspect tags" })}
          className="dj-panel flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:border-warning/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Needs Metadata Review</p>
              <p className="text-xs text-muted-foreground">
                {issueCount} {issueCount === 1 ? "track has" : "tracks have"} missing or suspect
                tags
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </button>
      ) : null}

      <ul className="dj-panel divide-y divide-border/60 rounded-3xl px-2 py-1">
        {groups.map((group) => (
          <li key={group.name}>
            <button
              type="button"
              onClick={() =>
                onSelectCollection({
                  type: groupBy === "artists" ? "artist" : groupBy === "albums" ? "album" : "genre",
                  value: group.name,
                })
              }
              className="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-3 text-left transition-colors hover:bg-secondary/35"
            >
              {group.artwork ? (
                <img
                  src={group.artwork}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/80 text-primary">
                  {groupBy === "genres" ? (
                    <Music className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{group.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {group.subtitle}
                  {groupBy === "albums"
                    ? ` · ${group.count} ${group.count === 1 ? "track" : "tracks"}`
                    : ""}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
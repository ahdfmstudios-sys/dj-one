import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Music, X } from "lucide-react";
import { describeMetadataIssue } from "@/lib/library/metadata";
import type { TrackMetadataPatch, TrackRecord } from "@/lib/library/types";

interface TrackMetadataModalProps {
  track: TrackRecord | null;
  onClose: () => void;
  onSave: (id: string, patch: TrackMetadataPatch) => Promise<void>;
}

export function TrackMetadataModal({ track, onClose, onSave }: TrackMetadataModalProps) {
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [genre, setGenre] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!track) return;
    setTitle(track.title);
    setArtist(track.artist === "Unknown Artist" ? "" : track.artist);
    setAlbum(track.album === "Unknown Album" ? "" : track.album);
    setGenre(track.genre);
  }, [track]);

  if (!track) return null;
  const activeTrack = track;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(activeTrack.id, { title, artist, album, genre });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-track-heading"
      className="fixed inset-0 z-50 flex items-end justify-center bg-background/75 px-4 pt-10 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:items-center"
    >
      <div className="dj-panel w-full max-w-md rounded-3xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {activeTrack.artworkDataUrl ? (
              <img
                src={activeTrack.artworkDataUrl}
                alt=""
                className="h-11 w-11 shrink-0 rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                <Music className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <h2
                id="edit-track-heading"
                className="font-display text-base font-semibold tracking-[-0.02em] text-foreground"
              >
                Edit Track Metadata
              </h2>
              <p className="truncate text-xs text-muted-foreground">{activeTrack.fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close metadata editor"
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {activeTrack.metadataIssues.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1.5 rounded-2xl border border-warning/30 bg-warning/10 p-3">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warning">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Detected:
            </span>
            {activeTrack.metadataIssues.map((issue) => (
              <span
                key={issue}
                className="rounded-full bg-background/50 px-2 py-0.5 text-[11px] text-foreground/85"
              >
                {describeMetadataIssue(issue)}
              </span>
            ))}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <label className="block">
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Title
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Track title"
              className="mt-1 w-full rounded-2xl border border-input bg-background/60 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Artist
            </span>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Artist name"
              className="mt-1 w-full rounded-2xl border border-input bg-background/60 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Album
              </span>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                placeholder="Album name"
                className="mt-1 w-full rounded-2xl border border-input bg-background/60 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Genre
              </span>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="e.g. House, Jazz"
                className="mt-1 w-full rounded-2xl border border-input bg-background/60 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="dj-pill-button dj-pill-button-active rounded-full px-5 py-2 text-xs font-medium text-foreground disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
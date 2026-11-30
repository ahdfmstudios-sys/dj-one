import { useRef, type ChangeEvent } from "react";
import { Music, Plus, X } from "lucide-react";
import { useMusicFiles } from "@/components/MusicFilesProvider";

const ACCEPTED_EXTENSIONS = [".mp3", ".flac", ".wav", ".aac", ".m4a", ".ogg"] as const;
const ACCEPT_ATTRIBUTE = ACCEPTED_EXTENSIONS.join(",");

/**
 * Selection is held in memory only: nothing is uploaded, and nothing is claimed
 * to be saved. Re-opening the app starts from an empty library.
 */
function trackKey(file: File) {
  return `${file.name}:${file.size}`;
}

function isAcceptedFile(name: string) {
  const lower = name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function MusicImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const { files, setFiles } = useMusicFiles();

  function handleSelection(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []).filter((file) =>
      isAcceptedFile(file.name),
    );
    // Allow re-picking the same file later: the browser only fires change on a value change.
    event.target.value = "";

    if (picked.length === 0) return;

    setFiles((prev) => {
      const seen = new Set(prev.map(trackKey));
      const fresh = picked.filter((file) => !seen.has(trackKey(file)));
      return fresh.length > 0 ? [...prev, ...fresh] : prev;
    });
  }

  function removeFile(target: File) {
    setFiles((prev) => prev.filter((file) => trackKey(file) !== trackKey(target)));
  }

  return (
    <div className="flex flex-1 flex-col px-7 pt-8 pb-6">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        multiple
        onChange={handleSelection}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="dj-pill-button inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full px-7 text-[15px] font-medium tracking-[-0.01em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <Plus className="h-4 w-4 text-primary" strokeWidth={2} aria-hidden="true" />
        Import Music
      </button>

      {files.length === 0 ? (
        <div className="dj-panel mt-8 rounded-3xl px-6 py-9 text-center">
          <Music className="mx-auto h-6 w-6 text-primary" strokeWidth={1.6} aria-hidden="true" />
          <h2 className="mt-4 font-display text-[1.05rem] font-semibold tracking-[-0.02em] text-foreground">
            Your library is empty
          </h2>
          <p className="mx-auto mt-2 max-w-[30ch] text-sm leading-relaxed text-muted-foreground">
            Import tracks from this device and they will show up here.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-8 flex items-baseline justify-between gap-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
              {files.length} {files.length === 1 ? "file" : "files"} selected
            </p>
            <button
              type="button"
              onClick={() => setFiles([])}
              className="cursor-pointer text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear all
            </button>
          </div>

          <ul className="dj-panel mt-3 max-h-[42vh] overflow-y-auto rounded-3xl px-2 py-1">
            {files.map((file) => (
              <li
                key={trackKey(file)}
                className="flex items-center gap-3 border-b border-border/60 px-3 py-3 last:border-b-0"
              >
                <Music className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(file)}
                  aria-label={`Remove ${file.name}`}
                  className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          <p className="mt-4 text-center text-[11px] text-muted-foreground/70">
            Files stay on this device and are kept for this session only.
          </p>
        </>
      )}
    </div>
  );
}

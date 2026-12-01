import type { SessionStatus } from "@/lib/library/types";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<SessionStatus, string> = {
  idle: "Idle",
  ready: "Ready",
  welcome: "Welcome",
  playing: "Playing",
  "up-next": "Up next",
  fin: "Fin.",
};

interface SessionStatusPillProps {
  status: SessionStatus;
  detail?: string;
}

export function SessionStatusPill({ status, detail }: SessionStatusPillProps) {
  const isLive = status === "welcome" || status === "playing" || status === "up-next";

  return (
    <div
      role="status"
      aria-live="polite"
      className="dj-status-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium tracking-[0.01em] text-foreground/90"
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 w-2 rounded-full transition-colors",
          isLive ? "bg-primary shadow-[0_0_10px_var(--orb-bright)]" : "bg-muted-foreground/65",
        )}
      />
      <span>{STATUS_LABEL[status]}</span>
      {detail ? <span className="text-muted-foreground">· {detail}</span> : null}
    </div>
  );
}
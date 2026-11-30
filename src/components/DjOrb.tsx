import { useId } from "react";
import { cn } from "@/lib/utils";

interface DjOrbProps {
  active?: boolean;
  className?: string;
}

/**
 * Original luminous circular AI DJ ring symbol rendered purely in SVG + CSS.
 */
export function DjOrb({ active = false, className }: DjOrbProps) {
  const uid = useId().replace(/:/g, "");
  const ringGradId = `dj-ring-${uid}`;
  const shimmerGradId = `dj-shimmer-${uid}`;
  const glowFilterId = `dj-glow-${uid}`;

  return (
    <div
      className={cn(
        "relative flex h-60 w-60 select-none items-center justify-center sm:h-64 sm:w-64",
        className,
      )}
      role="img"
      aria-label={active ? "DJ ONE AI ring listening" : "DJ ONE AI ring"}
    >
      {/* Soft multi-layered ambient green glow */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -inset-12 rounded-full blur-2xl",
          active ? "dj-orb-halo-active" : "dj-orb-halo",
        )}
      />

      {/* Breathing luminous ring */}
      <div
        className={cn(
          "relative h-full w-full",
          active ? "dj-orb-pulse-active" : "dj-orb-pulse",
        )}
      >
        <svg
          viewBox="0 0 260 260"
          fill="none"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={ringGradId} x1="22%" y1="10%" x2="82%" y2="92%">
              <stop offset="0%" stopColor="var(--orb-bright)" />
              <stop offset="48%" stopColor="var(--orb-core)" />
              <stop offset="84%" stopColor="var(--orb-deep)" />
              <stop offset="100%" stopColor="var(--ambient-blue)" />
            </linearGradient>

            <linearGradient id={shimmerGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--orb-bright)" stopOpacity="0.88" />
              <stop offset="35%" stopColor="var(--orb-core)" stopOpacity="0.22" />
              <stop offset="70%" stopColor="var(--ambient-blue)" stopOpacity="0.12" />
              <stop offset="100%" stopColor="var(--orb-bright)" stopOpacity="0" />
            </linearGradient>

            <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle dark obsidian inner disc for optical depth */}
          <circle cx="130" cy="130" r="88" fill="var(--background)" fillOpacity="0.88" />

          {/* Soft diffused outer luminous ring */}
          <circle
            cx="130"
            cy="130"
            r="96"
            stroke={`url(#${ringGradId})`}
            strokeWidth="12"
            strokeOpacity={active ? "0.42" : "0.26"}
            filter={`url(#${glowFilterId})`}
          />

          {/* Primary luminous circular ring */}
          <circle
            cx="130"
            cy="130"
            r="96"
            stroke={`url(#${ringGradId})`}
            strokeWidth="6.5"
            filter={`url(#${glowFilterId})`}
          />

          {/* Fine inner precision ring */}
          <circle
            cx="130"
            cy="130"
            r="84"
            stroke={`url(#${ringGradId})`}
            strokeWidth="1"
            strokeOpacity="0.34"
          />

          {/* Slowly drifting orbital light arc */}
          <g className="dj-orb-drift origin-center" style={{ transformOrigin: "130px 130px" }}>
            <circle
              cx="130"
              cy="130"
              r="107"
              stroke={`url(#${shimmerGradId})`}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="118 560"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
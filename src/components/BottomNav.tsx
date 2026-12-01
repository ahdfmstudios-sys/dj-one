import { useRef, useState, type PointerEvent } from "react";
import { Home, Library, Settings } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export type NavItemId = "home" | "library" | "settings";

const NAV_ITEMS: ReadonlyArray<{
  id: NavItemId;
  label: string;
  Icon: typeof Home;
  to: "/" | "/library" | "/settings";
}> = [
  { id: "home", label: "Home", Icon: Home, to: "/" },
  { id: "library", label: "Library", Icon: Library, to: "/library" },
  { id: "settings", label: "Settings", Icon: Settings, to: "/settings" },
];

interface BottomNavProps {
  activeTab?: NavItemId;
}

export function BottomNav({ activeTab = "home" }: BottomNavProps) {
  const navigate = useNavigate();
  const capsuleRef = useRef<HTMLUListElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab),
  );

  const [isPressed, setIsPressed] = useState(false);
  const [scrubPosition, setScrubPosition] = useState<number | null>(null);
  const [stretch, setStretch] = useState(1);

  const visualPosition = scrubPosition ?? activeIndex;
  const highlightedIndex = Math.round(visualPosition);

  function getPositionFromClientX(clientX: number): number {
    const rect = capsuleRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return activeIndex;
    const slotWidth = rect.width / NAV_ITEMS.length;
    const relative = (clientX - rect.left - slotWidth / 2) / slotWidth;
    return Math.min(NAV_ITEMS.length - 1, Math.max(0, relative));
  }

  function handlePointerDown(event: PointerEvent<HTMLUListElement>) {
    if (event.button !== 0) return;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      moved: false,
    };
    suppressClickRef.current = false;
    setIsPressed(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLUListElement>) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(deltaX) > 8) {
      drag.moved = true;
      suppressClickRef.current = true;
      if (typeof event.currentTarget.setPointerCapture === "function") {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic pointer events in tests may not be capturable.
        }
      }
    }

    if (drag.moved) {
      const nextPos = getPositionFromClientX(event.clientX);
      const velocityStretch = Math.min(1.14, 1.05 + Math.abs(event.movementX) * 0.004);
      setScrubPosition(nextPos);
      setStretch(velocityStretch);
    }
  }

  function finishGesture(event: PointerEvent<HTMLUListElement>, cancelled: boolean) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragStateRef.current = null;

    const wasScrubbing = drag.moved;
    const finalPos = wasScrubbing ? getPositionFromClientX(event.clientX) : activeIndex;

    setIsPressed(false);
    setScrubPosition(null);
    setStretch(1);

    if (wasScrubbing && !cancelled) {
      const target = NAV_ITEMS[Math.round(finalPos)];
      if (target && target.id !== activeTab) {
        void navigate({ to: target.to });
      }
    }
  }

  return (
    <nav
      aria-label="Primary"
      className="sticky bottom-0 z-30 w-full shrink-0 px-5 pt-2 pb-[max(0.85rem,env(safe-area-inset-bottom))]"
    >
      <ul
        ref={capsuleRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishGesture(event, false)}
        onPointerCancel={(event) => finishGesture(event, true)}
        className="dj-liquid-capsule relative mx-auto grid max-w-[332px] grid-cols-3 items-center rounded-full p-1.5 select-none touch-none"
      >
        <li
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc((100%-0.75rem)/3)]"
          style={{
            transform: `translate3d(${visualPosition * 100}%, 0, 0) scaleX(${
              scrubPosition !== null ? stretch : isPressed ? 1.04 : 1
            }) scaleY(${scrubPosition !== null ? 0.96 : isPressed ? 1.04 : 1})`,
            transition:
              scrubPosition !== null
                ? "transform 65ms linear"
                : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <span className="dj-liquid-pill block h-full w-full rounded-full" />
        </li>

        {NAV_ITEMS.map(({ id, label, Icon, to }, index) => {
          const isActive = id === activeTab;
          const isHighlighted = index === highlightedIndex;
          return (
            <li key={id} className="relative z-10 flex justify-center">
              <Link
                to={to}
                draggable={false}
                aria-current={isActive ? "page" : undefined}
                onClick={(event) => {
                  if (suppressClickRef.current) {
                    event.preventDefault();
                    suppressClickRef.current = false;
                  }
                }}
                className={cn(
                  "flex min-h-[50px] w-full flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isHighlighted
                    ? "text-foreground"
                    : "text-muted-foreground/80 hover:text-foreground/85",
                )}
              >
                <Icon
                  className={cn(
                    "h-[19px] w-[19px] transition-transform duration-200",
                    isHighlighted && "scale-105 text-primary",
                  )}
                  strokeWidth={isHighlighted ? 2.1 : 1.65}
                  aria-hidden="true"
                />
                <span className="text-[10.5px] font-medium tracking-[0.01em]">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

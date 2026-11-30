import { Home, Library, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

export type NavItemId = "home" | "library" | "settings";

const NAV_ITEMS: ReadonlyArray<{
  id: NavItemId;
  label: string;
  Icon: typeof Home;
}> = [
  { id: "home", label: "Home", Icon: Home },
  { id: "library", label: "Library", Icon: Library },
  { id: "settings", label: "Settings", Icon: Settings },
];

interface BottomNavProps {
  activeTab?: NavItemId;
}

export function BottomNav({ activeTab = "home" }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary"
      className="dj-nav-bar w-full shrink-0 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <ul className="mx-auto grid max-w-sm grid-cols-3 items-center">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = id === activeTab;
          return (
            <li key={id} className="flex justify-center">
              <button
                type="button"
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-12 min-w-16 flex-col items-center justify-center gap-1 rounded-xl px-3 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground/75 hover:text-muted-foreground",
                )}
              >
                <Icon
                  className={cn("h-5 w-5", isActive && "text-primary")}
                  strokeWidth={isActive ? 2 : 1.65}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-medium tracking-[0.01em]">{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
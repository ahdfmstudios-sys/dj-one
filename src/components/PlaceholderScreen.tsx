import type { LucideIcon } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import type { NavItemId } from "@/components/BottomNav";

interface PlaceholderScreenProps {
  activeTab: NavItemId;
  title: string;
  Icon: LucideIcon;
  heading: string;
  description: string;
}

/**
 * Placeholder body reused by every not-yet-built section of the app.
 */
export function PlaceholderScreen({
  activeTab,
  title,
  Icon,
  heading,
  description,
}: PlaceholderScreenProps) {
  return (
    <AppShell activeTab={activeTab} eyebrow="DJ ONE" title={title}>
      <main className="flex flex-1 flex-col justify-center px-7 py-10">
        <div className="dj-panel rounded-3xl px-6 py-9 text-center">
          <Icon className="mx-auto h-6 w-6 text-primary" strokeWidth={1.6} aria-hidden="true" />
          <h2 className="mt-4 font-display text-[1.05rem] font-semibold tracking-[-0.02em] text-foreground">
            {heading}
          </h2>
          <p className="mx-auto mt-2 max-w-[30ch] text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </main>
    </AppShell>
  );
}

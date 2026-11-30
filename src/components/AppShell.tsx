import type { ReactNode } from "react";
import { BottomNav, type NavItemId } from "@/components/BottomNav";

interface AppShellProps {
  activeTab: NavItemId;
  eyebrow: string;
  title: string;
  children: ReactNode;
}

/**
 * Shared mobile stage: ambient black canvas, brand header, page body, bottom nav.
 */
export function AppShell({ activeTab, eyebrow, title, children }: AppShellProps) {
  return (
    <div className="dj-stage-ambient flex min-h-dvh w-full flex-col overflow-x-hidden">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <header className="px-7 pt-12 sm:pt-14">
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-muted-foreground">
            {eyebrow}
          </p>
          <h1 className="mt-2 font-display text-[2rem] font-semibold leading-[1.12] tracking-[-0.028em] text-foreground">
            {title}
          </h1>
        </header>

        {children}
      </div>

      <BottomNav activeTab={activeTab} />
    </div>
  );
}

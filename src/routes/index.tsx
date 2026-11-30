import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BottomNav } from "@/components/BottomNav";
import { DjOrb } from "@/components/DjOrb";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DJ ONE — Home" },
      { name: "description", content: "Good evening. Start listening with DJ ONE." },
      { property: "og:title", content: "DJ ONE — Home" },
      { property: "og:description", content: "Good evening. Start listening with DJ ONE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [isListening, setIsListening] = useState(false);

  return (
    <div className="dj-stage-ambient flex min-h-dvh w-full flex-col overflow-x-hidden">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <header className="px-7 pt-12 sm:pt-14">
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-muted-foreground">
            DJ ONE
          </p>
          <h1 className="mt-2 font-display text-[2rem] font-semibold leading-[1.12] tracking-[-0.028em] text-foreground">
            Good evening
          </h1>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center px-6 py-8">
          <DjOrb active={isListening} />

          <button
            type="button"
            aria-pressed={isListening}
            onClick={() => setIsListening((prev) => !prev)}
            className={cn(
              "dj-pill-button mt-12 inline-flex min-h-[52px] min-w-[208px] cursor-pointer items-center justify-center rounded-full px-8 text-[15px] font-medium tracking-[-0.01em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              isListening && "dj-pill-button-active",
            )}
          >
            Start Listening
          </button>
        </main>
      </div>

      <BottomNav activeTab="home" />
    </div>
  );
}

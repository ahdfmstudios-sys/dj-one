import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { MusicImport } from "@/components/MusicImport";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "DJ ONE — Library" },
      {
        name: "description",
        content: "Import music files from your device. Nothing is uploaded to a server.",
      },
      { property: "og:title", content: "DJ ONE — Library" },
      {
        property: "og:description",
        content: "Import music files from your device. Nothing is uploaded to a server.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LibraryScreen,
});

function LibraryScreen() {
  return (
    <AppShell activeTab="library" eyebrow="DJ ONE" title="Library">
      <MusicImport />
    </AppShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { LibraryWorkspace } from "@/components/library/LibraryWorkspace";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "DJ ONE — Library" },
      {
        name: "description",
        content:
          "Import, organize, and permanently store your local music library on this device.",
      },
      { property: "og:title", content: "DJ ONE — Library" },
      {
        property: "og:description",
        content:
          "Import, organize, and permanently store your local music library on this device.",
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
      <LibraryWorkspace />
    </AppShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { Library } from "lucide-react";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "DJ ONE — Library" },
      {
        name: "description",
        content: "Your library is empty. Imported tracks and playlists will show up here.",
      },
      { property: "og:title", content: "DJ ONE — Library" },
      {
        property: "og:description",
        content: "Your library is empty. Imported tracks and playlists will show up here.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LibraryScreen,
});

function LibraryScreen() {
  return (
    <PlaceholderScreen
      activeTab="library"
      title="Library"
      Icon={Library}
      heading="Your library is empty"
      description="Imported tracks and playlists will show up here."
    />
  );
}

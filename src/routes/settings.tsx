import { createFileRoute } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "DJ ONE — Settings" },
      {
        name: "description",
        content: "Preferences and account options for DJ ONE will live here.",
      },
      { property: "og:title", content: "DJ ONE — Settings" },
      {
        property: "og:description",
        content: "Preferences and account options for DJ ONE will live here.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsScreen,
});

function SettingsScreen() {
  return (
    <PlaceholderScreen
      activeTab="settings"
      title="Settings"
      Icon={Settings}
      heading="Settings are coming soon"
      description="Preferences and account options will live here."
    />
  );
}

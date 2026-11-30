import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

type AppPath = "/" | "/library" | "/settings";

async function renderApp(initialPath: AppPath) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
    context: { queryClient: new QueryClient() },
  });

  // A fresh router is still "pending"; without this RouterProvider renders an empty shell.
  await router.load();

  return { router, ...render(<RouterProvider router={router} />) };
}

describe("Bottom navigation", () => {
  it("shows the Home screen with Home marked as the current section", async () => {
    await renderApp("/");

    expect(await screen.findByRole("heading", { name: "Good evening" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /home/i })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /library/i })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: /settings/i })).not.toHaveAttribute("aria-current");
  });

  it("shows the Library placeholder with Library marked as the current section", async () => {
    await renderApp("/library");

    expect(await screen.findByRole("heading", { name: "Library" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /library/i })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /home/i })).not.toHaveAttribute("aria-current");
  });

  it("shows the Settings placeholder with Settings marked as the current section", async () => {
    await renderApp("/settings");

    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /settings/i })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /home/i })).not.toHaveAttribute("aria-current");
  });

  it("navigates from Home to Library when the Library tab is clicked", async () => {
    await renderApp("/");

    fireEvent.click(await screen.findByRole("link", { name: /library/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Library" })).toBeInTheDocument(),
    );
  });
});

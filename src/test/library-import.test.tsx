import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

async function renderLibrary() {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/library"] }),
    context: { queryClient: new QueryClient() },
  });

  // A fresh router is still "pending"; without this RouterProvider renders an empty shell.
  await router.load();

  return render(<RouterProvider router={router} />);
}

function audioFile(name: string) {
  return new File(["audio bytes"], name, { type: "audio/mpeg" });
}

function pickFiles(files: File[]) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("no file input rendered");

  fireEvent.change(input, { target: { files } });
}

describe("Library import", () => {
  it("offers a multi-select picker that accepts the six audio extensions", async () => {
    await renderLibrary();

    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    expect(input).not.toBeNull();
    expect(input?.multiple).toBe(true);
    expect(input?.accept.split(",").sort()).toEqual(
      [".aac", ".flac", ".m4a", ".mp3", ".ogg", ".wav"].sort(),
    );
  });

  it("lists picked files and counts them", async () => {
    await renderLibrary();

    pickFiles([audioFile("first-track.mp3"), audioFile("second-track.flac")]);

    expect(screen.getByText("2 files selected")).toBeInTheDocument();
    expect(screen.getByText("first-track.mp3")).toBeInTheDocument();
    expect(screen.getByText("second-track.flac")).toBeInTheDocument();
  });

  it("says file for a single pick", async () => {
    await renderLibrary();

    pickFiles([audioFile("solo.wav")]);

    expect(screen.getByText("1 file selected")).toBeInTheDocument();
  });

  it("ignores files with an unsupported extension", async () => {
    await renderLibrary();

    pickFiles([audioFile("notes.txt"), audioFile("real-song.mp3")]);

    expect(screen.getByText("1 file selected")).toBeInTheDocument();
    expect(screen.queryByText("notes.txt")).not.toBeInTheDocument();
  });

  it("removes one file without touching the others", async () => {
    await renderLibrary();

    pickFiles([audioFile("keep-me.mp3"), audioFile("drop-me.ogg")]);

    fireEvent.click(screen.getByRole("button", { name: "Remove drop-me.ogg" }));

    expect(screen.getByText("1 file selected")).toBeInTheDocument();
    expect(screen.getByText("keep-me.mp3")).toBeInTheDocument();
    expect(screen.queryByText("drop-me.ogg")).not.toBeInTheDocument();
  });

  it("clears the whole selection and returns to the empty state", async () => {
    await renderLibrary();

    pickFiles([audioFile("a.mp3"), audioFile("b.m4a")]);

    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));

    expect(screen.queryByText(/file[s]? selected/)).not.toBeInTheDocument();
    expect(screen.getByText("Your library is empty")).toBeInTheDocument();
  });

  it.each([
    ["Home", "Good evening"],
    ["Settings", "Settings"],
  ])("keeps imported files after navigating through %s", async (destination, heading) => {
    await renderLibrary();
    pickFiles([audioFile("first.mp3"), audioFile("second.flac")]);

    fireEvent.click(screen.getByRole("link", { name: destination }));
    await screen.findByRole("heading", { name: heading });
    fireEvent.click(screen.getByRole("link", { name: "Library" }));
    await screen.findByRole("heading", { name: "Library" });

    expect(screen.getByText("first.mp3")).toBeInTheDocument();
    expect(screen.getByText("second.flac")).toBeInTheDocument();
    expect(screen.getByText("2 files selected")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove second.flac" }));
    expect(screen.getByText("first.mp3")).toBeInTheDocument();
    expect(screen.queryByText("second.flac")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));
    await waitFor(() => expect(screen.queryByText("first.mp3")).not.toBeInTheDocument());
    expect(screen.getByText("Your library is empty")).toBeInTheDocument();
  });
});

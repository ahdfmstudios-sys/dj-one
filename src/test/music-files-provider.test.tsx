import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MusicFilesProvider, useMusicFiles } from "@/components/MusicFilesProvider";

describe("Session music files", () => {
  it("retains the original File objects when a consumer unmounts and remounts", () => {
    const file = new File(["original audio bytes"], "original.mp3", { type: "audio/mpeg" });
    let currentFiles: File[] = [];
    function Consumer() {
      const { files, setFiles } = useMusicFiles();
      currentFiles = files;
      return <button onClick={() => setFiles([file])}>Select</button>;
    }

    const view = render(<MusicFilesProvider><Consumer /></MusicFilesProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    view.rerender(<MusicFilesProvider><div /></MusicFilesProvider>);
    view.rerender(<MusicFilesProvider><Consumer /></MusicFilesProvider>);

    expect(currentFiles).toHaveLength(1);
    expect(currentFiles[0]).toBe(file);
    expect(currentFiles[0]?.size).toBe(20);

    view.unmount();
    render(<MusicFilesProvider><Consumer /></MusicFilesProvider>);
    expect(currentFiles).toEqual([]);
  });
});
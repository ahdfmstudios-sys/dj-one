import { isAcceptedAudioFile } from "@/lib/library/types";

export interface ScannedAudioFile {
  file: File;
  relativePath: string;
  fileHandle?: FileSystemFileHandle;
}

export interface FolderScanResult {
  folderName: string;
  mode: "directory-handle" | "snapshot";
  subfoldersIncluded: boolean;
  files: ScannedAudioFile[];
  unsupportedCount: number;
  directoryHandle?: FileSystemDirectoryHandle;
}

export interface FolderAccessCapabilities {
  directoryPickerSupported: boolean;
  webkitDirectorySupported: boolean;
  summary: string;
}

interface DirectoryPickerWindow {
  showDirectoryPicker?: (options?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>;
}

type DirectoryHandleWithPermissions = FileSystemDirectoryHandle & {
  entries?: () => AsyncIterableIterator<[string, FileSystemHandle]>;
  queryPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
};

export function detectFolderAccessCapabilities(): FolderAccessCapabilities {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      directoryPickerSupported: false,
      webkitDirectorySupported: false,
      summary: "Folder scanning runs locally in your browser.",
    };
  }

  const pickerWindow = window as unknown as DirectoryPickerWindow;
  const directoryPickerSupported = typeof pickerWindow.showDirectoryPicker === "function";
  const input = document.createElement("input");
  const webkitDirectorySupported = "webkitdirectory" in input;

  if (directoryPickerSupported) {
    return {
      directoryPickerSupported: true,
      webkitDirectorySupported,
      summary:
        "Direct folder scanning with subfolders and one-tap rescanning is supported in this browser.",
    };
  }

  if (webkitDirectorySupported) {
    return {
      directoryPickerSupported: false,
      webkitDirectorySupported: true,
      summary:
        "This browser does not allow persistent folder handles (common on Android Chrome & PWAs). You can still import folders with subfolders, and re-select the folder anytime to rescan for added, changed, or removed tracks.",
    };
  }

  return {
    directoryPickerSupported: false,
    webkitDirectorySupported: false,
    summary:
      "This browser restricts folder selection. Use multi-file Import Files to copy tracks directly into DJ ONE.",
  };
}

async function walkDirectory(
  dirHandle: FileSystemDirectoryHandle,
  prefix: string,
  acc: { files: ScannedAudioFile[]; unsupportedCount: number; subfoldersFound: boolean },
): Promise<void> {
  const iterable = dirHandle as DirectoryHandleWithPermissions;
  if (typeof iterable.entries !== "function") return;
  for await (const [entryName, handle] of iterable.entries()) {
    const relativePath = prefix ? `${prefix}/${entryName}` : entryName;
    if (handle.kind === "directory") {
      acc.subfoldersFound = true;
      await walkDirectory(handle as FileSystemDirectoryHandle, relativePath, acc);
    } else if (handle.kind === "file") {
      const fileHandle = handle as FileSystemFileHandle;
      if (!isAcceptedAudioFile(entryName)) {
        acc.unsupportedCount += 1;
        continue;
      }
      const file = await fileHandle.getFile();
      acc.files.push({ file, relativePath, fileHandle });
    }
  }
}

export async function pickAndScanDirectory(): Promise<FolderScanResult | null> {
  const pickerWindow = window as unknown as DirectoryPickerWindow;
  if (typeof pickerWindow.showDirectoryPicker !== "function") {
    throw new Error("Directory picker is not supported in this browser.");
  }

  let dirHandle: FileSystemDirectoryHandle;
  try {
    dirHandle = await pickerWindow.showDirectoryPicker({ mode: "read" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return null;
    }
    throw error;
  }

  return scanExistingDirectoryHandle(dirHandle);
}

export async function scanExistingDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
): Promise<FolderScanResult> {
  const iterable = dirHandle as DirectoryHandleWithPermissions;
  if (typeof iterable.queryPermission === "function") {
    const current = await iterable.queryPermission({ mode: "read" });
    if (current !== "granted" && typeof iterable.requestPermission === "function") {
      const granted = await iterable.requestPermission({ mode: "read" });
      if (granted !== "granted") {
        throw new Error("Folder permission was denied by the browser.");
      }
    }
  }

  const acc = { files: [] as ScannedAudioFile[], unsupportedCount: 0, subfoldersFound: false };
  await walkDirectory(dirHandle, "", acc);

  return {
    folderName: dirHandle.name || "Music Folder",
    mode: "directory-handle",
    subfoldersIncluded: true,
    files: acc.files,
    unsupportedCount: acc.unsupportedCount,
    directoryHandle: dirHandle,
  };
}

export function scanWebkitDirectoryFiles(fileList: FileList | File[]): FolderScanResult {
  const rawFiles = Array.from(fileList);
  const files: ScannedAudioFile[] = [];
  let unsupportedCount = 0;
  let folderName = "Selected Folder";
  let subfoldersIncluded = false;

  for (const file of rawFiles) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? "";
    const segments = rel ? rel.split("/").filter(Boolean) : [];
    if (segments.length >= 2 && segments[0]) {
      folderName = segments[0];
      if (segments.length > 2) subfoldersIncluded = true;
    }
    const relativePath = segments.length >= 2 ? segments.slice(1).join("/") : file.name;

    if (!isAcceptedAudioFile(file.name)) {
      unsupportedCount += 1;
      continue;
    }

    files.push({ file, relativePath });
  }

  return {
    folderName,
    mode: "snapshot",
    subfoldersIncluded,
    files,
    unsupportedCount,
  };
}
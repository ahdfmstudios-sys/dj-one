import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

type MusicFilesState = {
  files: File[];
  setFiles: Dispatch<SetStateAction<File[]>>;
};

const MusicFilesContext = createContext<MusicFilesState | null>(null);

/** Actual File objects live only in this app instance, never in persistent storage. */
export function MusicFilesProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<File[]>([]);

  return (
    <MusicFilesContext.Provider value={{ files, setFiles }}>
      {children}
    </MusicFilesContext.Provider>
  );
}

export function useMusicFiles() {
  const state = useContext(MusicFilesContext);
  if (!state) throw new Error("useMusicFiles requires MusicFilesProvider");
  return state;
}
"use client";
// The "added to bag" panel for the whole site (feature 003, Adel, 20 Dec 2026, option A): "Add to
// bag" opens it with the line just added and the bag as the backend now has it. It is drawn only
// while open.
import { createContext, type ReactNode, useContext, useState } from "react";
import type { BagLine, BagView } from "@/lib/bag/schema";
import { AddedPanel } from "./AddedPanel";

export interface Added {
  line: BagLine;
  bag: BagView;
}

const ShowAdded = createContext<((added: Added) => void) | null>(null);

export function BagProvider({ children }: { children: ReactNode }) {
  const [added, setAdded] = useState<Added | null>(null);
  return (
    <ShowAdded.Provider value={setAdded}>
      {children}
      {added !== null && (
        <AddedPanel
          {...added}
          onClose={() => {
            setAdded(null);
          }}
        />
      )}
    </ShowAdded.Provider>
  );
}

/** Opens the "added to bag" panel. */
export function useShowAdded(): (added: Added) => void {
  const show = useContext(ShowAdded);
  if (show === null) throw new Error("useShowAdded must be inside a BagProvider");
  return show;
}

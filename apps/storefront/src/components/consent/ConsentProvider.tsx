"use client";
// Who may be told what on this site (feature 006, US4): the notice and "Cookie choices" share here
// which services are set up, the choice the page came with, and whether the notice was opened. With
// no account set up there is no notice, no link and nothing to load (FR-020).
import { createContext, type ReactNode, useContext, useMemo, useRef, useState } from "react";
import type { Accounts } from "@/lib/measure/consent";

interface Consent {
  accounts: Accounts;
  /** The choice's cookie as the page was asked for, so the server draws the notice, or doesn't. */
  kept: string;
  /** How often "Cookie choices" was pressed since the notice was last answered; 0 while it wasn't. */
  pressed: number;
  /** "Cookie choices": opens the notice on its switches. */
  open: (button: HTMLElement) => void;
  /** Closes it; the focus goes back to that button, or to the page. */
  close: () => void;
}

const ConsentContext = createContext<Consent | null>(null);

interface Props {
  accounts: Accounts;
  kept: string;
  children: ReactNode;
}

export function ConsentProvider({ accounts, kept, children }: Props) {
  const [pressed, setPressed] = useState(0);
  const opener = useRef<HTMLElement>(null);
  const { google, meta } = accounts;
  const consent = useMemo(
    () => ({
      accounts: { google, meta },
      kept,
      pressed,
      open: (button: HTMLElement) => {
        opener.current = button;
        setPressed((times) => times + 1);
      },
      close: () => {
        setPressed(0);
        const back = opener.current ?? document.getElementById("main");
        opener.current = null;
        // The page stays where it is.
        back?.focus({ preventScroll: true });
      },
    }),
    [google, meta, kept, pressed],
  );
  if (google === "" && meta === "") return children;
  return (
    <ConsentContext.Provider value={consent}>
      {/* Without script nothing is measured, and these would do nothing. */}
      <noscript>
        <style>{".needs-script{display:none}"}</style>
      </noscript>
      {children}
    </ConsentContext.Provider>
  );
}

/** Null when nothing is measured. */
export const useConsent = (): Consent | null => useContext(ConsentContext);

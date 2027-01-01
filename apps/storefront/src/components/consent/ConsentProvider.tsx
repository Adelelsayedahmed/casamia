"use client";
// Who may be told what on this site (feature 006, US4): the notice and "Cookie choices" share here
// whether the notice is open and which services are set up. With no account set up there is no
// notice, no link and nothing to load (FR-020).
import { createContext, type ReactNode, useContext, useMemo, useState } from "react";
import type { Accounts } from "@/lib/measure";

interface Consent {
  accounts: Accounts;
  /** "Cookie choices" was pressed: the notice is open on its switches. */
  choosing: boolean;
  setChoosing: (choosing: boolean) => void;
}

const ConsentContext = createContext<Consent | null>(null);

export function ConsentProvider({
  accounts,
  children,
}: {
  accounts: Accounts;
  children: ReactNode;
}) {
  const [choosing, setChoosing] = useState(false);
  const { google, meta } = accounts;
  const consent = useMemo(
    () =>
      google === "" && meta === "" ? null : { accounts: { google, meta }, choosing, setChoosing },
    [google, meta, choosing],
  );
  return <ConsentContext.Provider value={consent}>{children}</ConsentContext.Provider>;
}

/** Null when nothing is measured. */
export const useConsent = (): Consent | null => useContext(ConsentContext);

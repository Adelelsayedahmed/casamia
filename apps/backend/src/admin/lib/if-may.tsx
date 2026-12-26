// What of Medusa's own pages only some of the team may use (feature 005, FR-015): Sales reads a
// product but changes nothing on it, so Casamia's panels that change it are left out. The backend
// refuses them anyway (src/lib/access.ts); this only decides what is shown.
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { call } from "./request";

/** The names whoever is signed in may do, as the menu is answered; undefined until it is known. */
export function usePermissions(): string[] | undefined {
  // Asked once for all the panels of a page.
  const { data } = useQuery({
    queryKey: ["casamia", "permissions"],
    queryFn: () => call<{ permissions: string[] }>("/rbac/me/permissions"),
  });
  return data?.permissions;
}

/** Shows its children to who may do `what`; nothing until it is known. */
export const IfMay = ({ what, children }: { what: string; children: ReactNode }) =>
  usePermissions()?.includes(what) === true ? children : null;

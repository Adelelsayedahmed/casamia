// The parts of Medusa's own pages that only some of the team may use (feature 005, FR-015): Sales
// reads a product but changes nothing on it, so Casamia's panels that change it are left out. The
// backend refuses them anyway (src/lib/access.ts); this only decides what is shown.
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { call } from "./request";

/** Shows its children to who may do `what`, a name of the menu's answer; nothing until it is known. */
export const IfMay = ({ what, children }: { what: string; children: ReactNode }) => {
  // Asked once for all the panels of a page.
  const { data } = useQuery({
    queryKey: ["casamia", "permissions"],
    queryFn: () => call<{ permissions: string[] }>("/rbac/me/permissions"),
  });
  return data?.permissions.includes(what) === true ? children : null;
};

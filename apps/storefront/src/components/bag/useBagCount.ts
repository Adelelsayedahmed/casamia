// The bag's count for "Bag (n)" (feature 003, FR-005): 0 in the server's page, then the cookie's,
// read again each time the page changes the bag.
import { useSyncExternalStore } from "react";
import { onBagChange, readCount } from "@/lib/bag/count";

export const useBagCount = (): number => useSyncExternalStore(onBagChange, readCount, () => 0);

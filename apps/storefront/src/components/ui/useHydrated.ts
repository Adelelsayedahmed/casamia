// Whether the page has come alive in the browser (false in the server's HTML and while React
// takes it over). Photos not on show wait for this, so the first photo loads alone.
import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/** True once the page runs in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

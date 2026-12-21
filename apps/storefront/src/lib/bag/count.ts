// "Bag (n)" (feature 003, contracts/routes.md "Cookies"): the number of pieces the storefront's
// server writes to `casamia_bag_n` with every answer about the bag. The pages are the same for
// every shopper, so the number is read in the browser: after the page has loaded, again each time
// this page changes the bag (`useBagCount`), and each time the shopper comes back to the page,
// since the bag may have changed in another tab (the cookie is the same for every tab). No React here: the server's routes and pages read
// the cookie names too.

export const BAG_COOKIE = "casamia_bag";
export const COUNT_COOKIE = "casamia_bag_n";

const CHANGED = "casamia:bag";

/** The number in the cookie; 0 without one or with anything but a whole number. */
export function readCount(): number {
  const value = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${COUNT_COOKIE}=`))
    ?.slice(COUNT_COOKIE.length + 1);
  return value !== undefined && /^\d{1,4}$/.test(value) ? Number(value) : 0;
}

/** Tells every "Bag (n)" on the page that the bag has changed (its cookie is already written). */
export function bagChanged(): void {
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * Calls `onChange` each time the page changes the bag, and each time the shopper comes back to the
 * page (its tab shown or its window focused), until the returned function is called.
 */
export function onBagChange(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

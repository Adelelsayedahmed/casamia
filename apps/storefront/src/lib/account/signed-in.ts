// Whether someone is signed in, as the browser can tell (feature 003, contracts/routes.md
// "Cookies"): pages that are the same for everyone, like a product's, read it to show "Save to
// wishlist" as saved. The session itself stays in a cookie scripts cannot read.
export const SIGNED_IN_COOKIE = "casamia_signed_in";

export const signedIn = (): boolean =>
  document.cookie.split("; ").some((part) => part === `${SIGNED_IN_COOKIE}=1`);

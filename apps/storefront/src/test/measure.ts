// What the tests of the measuring share (feature 006): what Google's list holds and what was asked
// of Meta, in plain words.

/** Google's list, each call of `gtag` as a plain list. */
export const saidToGoogle = (): unknown[][] =>
  (window.dataLayer ?? []).map((call) => Array.from(call as ArrayLike<unknown>));
/** Its events alone: their names and what goes with them. */
export const googleEvents = () =>
  saidToGoogle()
    .filter(([what]) => what === "event")
    .map(([, name, more]) => [name, more] as [string, Record<string, unknown>]);
export const googleScript = () =>
  document.head.querySelector<HTMLScriptElement>("script[src*='googletagmanager.com']");

/** Google's script is never fetched in a test: it is on its way until the test says otherwise. */
export function holdGoogleScript() {
  const { settings } = (
    window as unknown as {
      happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } };
    }
  ).happyDOM;
  settings.handleDisabledFileLoadingAsSuccess = true;
}

/** The images asked of Meta, by their addresses; fills as they are asked for. */
export function metaImages() {
  const asked: URL[] = [];
  class Asked {
    set src(address: string) {
      asked.push(new URL(address));
    }
  }
  return { asked, Image: Asked, names: () => asked.map((one) => one.searchParams.get("ev")) };
}

/** Nothing left of a test: Google's list, its script and switch, and every cookie. */
export function forgetMeasuring() {
  delete window.dataLayer;
  googleScript()?.remove();
  for (const [, name] of document.cookie.matchAll(/([^=; ]+)=/g)) {
    document.cookie = `${name as string}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
  window.history.replaceState(null, "", "/");
  document.title = "";
}

// What a visitor allows (feature 006, data-model.md D47, FR-013 to FR-017): measuring by Google
// Analytics, and Meta's adverts, each its own answer. Their choice is a cookie on their own device
// for 6 months; the shop keeps nothing. No cookie, one that can't be read, or one that answered
// another question reads as no choice: nothing is allowed, and the notice asks.

/** True for a yes, false for a no, null for what was not asked. */
export interface Choice {
  measuring: boolean | null;
  adverts: boolean | null;
}

/** The accounts' numbers, settings of the server (FR-020); "" for one that is not used. */
export interface Accounts {
  google: string;
  meta: string;
}

export const CHOICE_COOKIE = "casamia_consent";
/** Raise it when what is asked changes, and everyone is asked again (FR-016). */
const ASKED = 1;
const SIX_MONTHS = 182 * 24 * 60 * 60;

const letter = (answer: boolean | null) => (answer === null ? "-" : answer ? "1" : "0");
const answerOf = (written: string | undefined) => (written === "-" ? null : written === "1");

/**
 * The cookie's value: what was asked, the two answers ("-" for one not asked) and the day, such as
 * "1.1-.2027-01-15".
 */
export const choiceValue = ({ measuring, adverts }: Choice, now: Date): string =>
  `${String(ASKED)}.${letter(measuring)}${letter(adverts)}.${now.toISOString().slice(0, 10)}`;

/** How the cookie is kept, by the browser and by the shop's own answer alike. */
export const choiceOptions = (secure: boolean) => ({
  path: "/",
  sameSite: "lax" as const,
  secure,
  maxAge: SIX_MONTHS,
});

/** The choice a cookie's value holds, or null. */
export function choiceOf(value: string | undefined): Choice | null {
  const [, asked, measuring, adverts] =
    /^(\d+)\.([01-])([01-])\.\d{4}-\d\d-\d\d$/.exec(value ?? "") ?? [];
  if (Number(asked) !== ASKED) return null;
  return { measuring: answerOf(measuring), adverts: answerOf(adverts) };
}

/** Whether there is still something to ask: no choice, or a service that came since. */
export const toAsk = (choice: Choice | null, { google, meta }: Accounts): boolean =>
  choice === null ||
  (google !== "" && choice.measuring === null) ||
  (meta !== "" && choice.adverts === null);

/** The choice made on this page in a browser that keeps no cookies, as the cookie's value. */
let unkept = "";
const listeners = new Set<() => void>();

const cookieNow = () =>
  document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${CHOICE_COOKIE}=`))
    ?.slice(CHOICE_COOKIE.length + 1) ?? "";

/** The cookie's value, or that choice; "" for none. */
export const readChoice = (): string => cookieNow() || unkept;

/** Hears of a choice made here, and of one made in another tab once this one is looked at again. */
export function onChoice(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("focus", listener);
  document.addEventListener("visibilitychange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("focus", listener);
    document.removeEventListener("visibilitychange", listener);
  };
}

function write(value: string): void {
  const { path, sameSite, maxAge } = choiceOptions(false);
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CHOICE_COOKIE}=${value}; Path=${path}; Max-Age=${String(maxAge)}; SameSite=${sameSite}${secure}`;
}

/** The shop's answer to the last choice, while it is on its way. */
let last: { value: string; request: AbortController } | undefined;

/**
 * Keeps the choice. Written here at once, and again by the shop's answer: Safari forgets within a
 * week a cookie that a script wrote. An answer to an earlier choice never wins over a later one.
 */
export function keepChoice(choice: Choice): void {
  const value = choiceValue(choice, new Date());
  write(value);
  unkept = cookieNow() === value ? "" : value;
  last?.request.abort();
  const mine = { value, request: new AbortController() };
  last = mine;
  void fetch("/api/cookie-choice", { method: "POST", signal: mine.request.signal })
    .catch(() => undefined)
    .then(() => {
      const now = last as typeof mine;
      if (now !== mine && cookieNow() === value) write(now.value);
    });
  for (const listener of listeners) listener();
}

// What a visitor allows (feature 006, data-model.md D47, FR-013 to FR-017): measuring by Google
// Analytics, and Meta's adverts, each its own yes. Their choice is a cookie on their own device for
// 6 months; the shop keeps nothing. No cookie, one that can't be read, or one that answered another
// question reads as no choice: nothing is allowed, and the notice asks.
export interface Choice {
  measuring: boolean;
  adverts: boolean;
}

export const CHOICE_COOKIE = "casamia_consent";
/** Raise it when what is asked changes, and everyone is asked again (FR-016). */
const ASKED = 1;
const SIX_MONTHS = 182 * 24 * 60 * 60;

/** The cookie's value: what was asked, the two answers and the day, such as "1.10.2027-01-15". */
export const choiceValue = ({ measuring, adverts }: Choice, now: Date): string =>
  `${String(ASKED)}.${measuring ? "1" : "0"}${adverts ? "1" : "0"}.${now.toISOString().slice(0, 10)}`;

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
    /^(\d+)\.([01])([01])\.\d{4}-\d\d-\d\d$/.exec(value ?? "") ?? [];
  if (Number(asked) !== ASKED) return null;
  return { measuring: measuring === "1", adverts: adverts === "1" };
}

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

export function onChoice(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Keeps the choice. Written here at once, and again by the shop's answer: Safari forgets within a
 * week a cookie that a script wrote.
 */
export function keepChoice(choice: Choice): void {
  const value = choiceValue(choice, new Date());
  const { path, sameSite, maxAge } = choiceOptions(false);
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CHOICE_COOKIE}=${value}; Path=${path}; Max-Age=${String(maxAge)}; SameSite=${sameSite}${secure}`;
  unkept = cookieNow() === value ? "" : value;
  void fetch("/api/cookie-choice", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(choice),
  }).catch(() => undefined);
  for (const listener of listeners) listener();
}

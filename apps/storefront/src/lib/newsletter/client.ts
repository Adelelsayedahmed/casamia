// The newsletter's routes as the footer and the unsubscribe page call them (feature 003,
// contracts/routes.md): "done", or the code of what went wrong ("try_again" when the shop could
// not be reached).
import type { Locale } from "@/i18n/locales";

async function call(path: string, locale: Locale, body: unknown): Promise<string> {
  try {
    const response = await fetch(`${path}?locale=${locale}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return "done";
    const answer = (await response.json()) as { error?: unknown };
    return typeof answer.error === "string" ? answer.error : "try_again";
  } catch {
    return "try_again";
  }
}

/** Signs up from the footer: "done", or "email", "too_many", "try_again". */
export const subscribe = (locale: Locale, email: string): Promise<string> =>
  call("/api/newsletter", locale, { email });

/** Unsubscribes with the link's address and key: "done", or "not_found", "try_again". */
export const unsubscribeWith = (locale: Locale, email: string, key: string): Promise<string> =>
  call("/api/newsletter/unsubscribe", locale, { email, key });

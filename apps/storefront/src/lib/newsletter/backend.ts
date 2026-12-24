// The storefront's server asking the backend about the newsletter (feature 003, contracts/store-api.md
// "Newsletter", FR-038, FR-039): signing up from the footer and unsubscribing from the welcome's link.
import type { Locale } from "@/i18n/locales";
import { codeOf, send, TRY_AGAIN } from "@/lib/bag/backend";

/** Why not: the backend's code, or "try_again" when it could not answer. */
export type Refused = { refused: string; status: number };

function answerOf(reply: Awaited<ReturnType<typeof send>>): "done" | Refused {
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400) return { refused: codeOf(reply), status: reply.status };
  return "done";
}

/**
 * Signs an address up in the page's language: the same answer for a new and a known one. `client`
 * is the shopper's address, for the limit per address.
 */
export async function signUp(
  email: string,
  locale: Locale,
  client: string | null,
): Promise<"done" | Refused> {
  return answerOf(
    await send(
      "/store/newsletter",
      "POST",
      locale,
      { email, locale },
      client === null ? {} : { "x-forwarded-for": client },
    ),
  );
}

/** Takes an address off the list with the key from its welcome's link. */
export async function unsubscribe(
  email: string,
  key: string,
  locale: Locale,
): Promise<"done" | Refused> {
  return answerOf(await send("/store/newsletter/unsubscribe", "POST", locale, { email, key }));
}

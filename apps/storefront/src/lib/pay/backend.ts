// The storefront's server asking the backend about a payment the team asked for (feature 004,
// contracts/store-api.md "Payment requests"): its page, Paymob's page to pay it on, and where it
// stands. The request's id and key are its link.
import type { Locale } from "@/i18n/locales";
import { codeOf, PAYMENT_WAIT_MS, send, TRY_AGAIN } from "@/lib/bag/backend";
import { onlineSchema } from "@/lib/checkout/schema";
import { type PayPage, payPageSchema, type RequestState, requestStateSchema } from "./schema";

const pathOf = (id: string, key: string) =>
  `/store/payment-requests/${encodeURIComponent(id)}/${encodeURIComponent(key)}`;

export type Refused = { refused: string; status: number };

/** The request's page, "not_found" for a wrong link, or null when the shop can't say. */
export async function readPayPage(
  id: string,
  key: string,
  locale: Locale,
): Promise<PayPage | "not_found" | null> {
  const reply = await send(pathOf(id, key), "GET", locale);
  if (reply === null || reply.status >= 500) return null;
  if (reply.status >= 400) return "not_found";
  const page = payPageSchema.safeParse(reply.answer);
  if (!page.success) {
    console.error("The backend's payment request is not as expected:", page.error.issues);
    return null;
  }
  return page.data;
}

/** Paymob's page for the request's amount, or why not ("ended", "online_unavailable", …). */
export async function startPayment(
  id: string,
  key: string,
  locale: Locale,
): Promise<{ paymobUrl: string } | Refused> {
  const path = `${pathOf(id, key)}/pay`;
  const reply = await send(path, "POST", locale, {}, {}, PAYMENT_WAIT_MS);
  if (reply === null || (reply.status >= 500 && codeOf(reply) !== "online_unavailable")) {
    return TRY_AGAIN;
  }
  if (reply.status >= 400) return { refused: codeOf(reply), status: reply.status };
  const online = onlineSchema.safeParse(reply.answer);
  if (!online.success) {
    console.error("The backend's payment page is not as expected:", online.error.issues);
    return TRY_AGAIN;
  }
  return { paymobUrl: online.data.paymobUrl };
}

/** Where the payment stands: only Paymob, asked by the backend, says it was paid. */
export async function readRequestState(
  id: string,
  key: string,
  locale: Locale,
): Promise<{ state: RequestState } | Refused> {
  const reply = await send(`${pathOf(id, key)}/payment`, "GET", locale);
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400) return { refused: codeOf(reply), status: reply.status };
  const state = requestStateSchema.safeParse(reply.answer);
  if (!state.success) {
    console.error("The backend's payment state is not as expected:", state.error.issues);
    return TRY_AGAIN;
  }
  return state.data;
}

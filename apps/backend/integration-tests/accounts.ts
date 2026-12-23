// Signing customers in for the account tests (feature 003 US6, research R10): the link's key read
// from Mailpit, the account made the first time, and the token refreshed to carry it.
import { type HttpClient, type Shop, someAddress } from "./helpers";
import { emailsTo } from "./mailpit";

/** The headers of a customer's /store requests: the key, the token, and the language if asked. */
export const withToken = (shop: Shop, token: string, locale?: string) => ({
  headers: {
    ...(shop.store(locale).headers as Record<string, string>),
    authorization: `Bearer ${token}`,
  },
});

/** The customer a token carries ("" before the account is made). */
export const actorOf = (token: string): string =>
  (
    JSON.parse(Buffer.from(token.split(".")[1] as string, "base64url").toString()) as {
      actor_id: string;
    }
  ).actor_id;

/** The sign-in emails to this address, newest first (order emails may go to it too). */
const linksTo = async (email: string) =>
  (await emailsTo(email)).filter((sent) => /key=[\w-]+/.test(sent.Text));

/** Asks for a sign-in link, from a made-up address of its own, and answers its email's key. */
export async function linkKey(api: HttpClient, shop: Shop, email: string): Promise<string> {
  const before = (await linksTo(email)).length;
  await api.post(
    "/store/sign-in-links",
    { email, locale: "en" },
    {
      headers: {
        ...(shop.store().headers as Record<string, string>),
        "x-forwarded-for": someAddress(),
      },
    },
  );
  const until = Date.now() + 20_000;
  let links = await linksTo(email);
  while (links.length <= before && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    links = await linksTo(email);
  }
  const found = /key=([\w-]+)/.exec(links[0]?.Text ?? "");
  if (found === null) throw new Error(`No sign-in link for ${email}`);
  return found[1] as string;
}

/** A signed-in customer: their token, their id, and their /store request headers. */
export interface SignedIn {
  token: string;
  customerId: string;
  store: (locale?: string) => ReturnType<typeof withToken>;
}

/** Signs the email in with a link, making its account the first time (research R10). */
export async function signInCustomer(
  api: HttpClient,
  shop: Shop,
  email: string,
): Promise<SignedIn> {
  const key = await linkKey(api, shop, email);
  let { token } = (await api.post<{ token: string }>("/auth/customer/email-link", { email, key }))
    .data;
  if (actorOf(token) === "") {
    await api.post("/store/customers", { email }, withToken(shop, token));
    token = (await api.post<{ token: string }>("/auth/token/refresh", {}, withToken(shop, token)))
      .data.token;
  }
  return {
    token,
    customerId: actorOf(token),
    store: (locale) => withToken(shop, token, locale),
  };
}

// Signing customers in for the account tests (feature 003 US6, research R10): the link's key read
// from Mailpit, the account made the first time, and the token refreshed to carry it.
import { type HttpClient, type Shop, someAddress } from "./helpers";
import { emailsTo, freshAddress } from "./mailpit";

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

/** The password every person of the team chooses in these tests. */
export const STAFF_PASSWORD = "Staff-Password-1";

/** Request settings for a person of the team, with their session. */
export const asStaff = (token: string) => ({ headers: { authorization: `Bearer ${token}` } });

/** Signs a person of the team in with their password. */
export const staffSignIn = async (
  api: HttpClient,
  email: string,
  password = STAFF_PASSWORD,
): Promise<string> =>
  (await api.post<{ token: string }>("/auth/user/emailpass", { email, password })).data.token;

/** The newest link of an email to this address, by its page: `/app/invite?token=…`. */
export async function linkToken(
  email: string,
  page: "invite" | "reset-password",
  count = 1,
): Promise<string> {
  const until = Date.now() + 20_000;
  for (;;) {
    const links = (await emailsTo(email)).flatMap(
      ({ Text }) => new RegExp(`/app/${page}\\?token=([^\\s)\\]]+)`).exec(Text)?.[1] ?? [],
    );
    if (links.length >= count) return decodeURIComponent(links[0] as string);
    if (Date.now() > until) throw new Error(`No ${page} link for ${email}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/** What the dashboard's invitation page does: chooses the password, then accepts. */
export async function acceptInvitation(
  api: HttpClient,
  token: string,
  { email, name, password = STAFF_PASSWORD }: { email: string; name: string; password?: string },
) {
  const [first_name, last_name] = name.split(" ");
  const chosen = await api.post<{ token: string }>("/auth/user/emailpass/register", {
    email,
    password,
  });
  return api.post<{ user: { id: string } }>(
    `/admin/invites/accept?token=${encodeURIComponent(token)}`,
    { email, first_name, last_name },
    asStaff(chosen.data.token),
  );
}

/** A person of the team as `GET /admin/team` answers them. */
export interface TeamPerson {
  id: string;
  email: string;
  name: string | null;
  role: "owner" | "sales" | "workshop";
  status: "invited" | "active" | "off";
  invitedUntil: string | null;
}

/** Someone with this role, added on the Team page, who accepted and signed in. */
export async function hire(
  api: HttpClient,
  shop: Shop,
  role: TeamPerson["role"],
  { email = freshAddress(role), name = "Salma Adel" }: { email?: string; name?: string } = {},
) {
  const { data } = await api.post<{ people: TeamPerson[] }>(
    "/admin/team",
    { email, role },
    shop.admin,
  );
  const { user } = (await acceptInvitation(api, await linkToken(email, "invite"), { email, name }))
    .data;
  const { id } = data.people.find((person) => person.email === email) as TeamPerson;
  const token = await staffSignIn(api, email);
  return { id, userId: user.id, email, token, as: asStaff(token) };
}

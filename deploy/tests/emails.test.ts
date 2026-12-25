// T148, feature 003 research R9: the store's emails leave through SMTP from the worker. A sign-up
// in the shop's footer goes from the storefront to the backend's server, whose event the worker
// handles: it sends the welcome through the SMTP settings (stack.env: the stack's Mailpit, in
// place of Resend), in the page's language, with its unsubscribe link on the shop's address.
// Feature 004 (T113): an order paid online on the stack's Paymob stand-in, and its emails.
import { describe, expect, inject, it } from "vitest";
import { composeOk, HTTPS_PORT, httpsGet, httpsPost, type HttpsResponse, OWNER } from "./stack.ts";

const shop = `https://shop.localhost:${String(HTTPS_PORT)}`;
const backend = `https://api.localhost:${String(HTTPS_PORT)}`;
/** The stack's Mailpit (compose.test.yml). */
const mailpit = "http://127.0.0.1:8026/api/v1";

interface Email {
  ID: string;
  Subject: string;
  From: { Address: string; Name: string };
}

/** The emails sent to `to`, waiting up to a minute for the first. */
async function emailsTo(to: string): Promise<Email[]> {
  const until = Date.now() + 60_000;
  for (;;) {
    const answer = await fetch(`${mailpit}/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await answer.json()) as { messages: Email[] };
    if (messages.length > 0 || Date.now() > until) return messages;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
}

describe("the store's emails", () => {
  it("sends the footer's welcome through SMTP, from the worker", async () => {
    const email = `mona+deploy${String(Date.now())}@example.com`;
    const answer = await httpsPost(`${shop}/api/newsletter?locale=ar`, inject("caddyRootCa"), {
      email,
    });
    expect(answer.status).toBe(200);

    const [welcome, ...more] = await emailsTo(email);
    expect(more).toEqual([]);
    expect(welcome).toMatchObject({
      Subject: "أهلًا بك في كازاميا",
      From: { Address: "orders@casamia.test", Name: "Casamia" },
    });
    // The shop's own address (STORE_CORS, https://shop.localhost), not the test's port.
    expect(await wordsOf(welcome as Email)).toContain(
      "https://shop.localhost/ar/newsletter/unsubscribe?",
    );
  });
});

/** A good answer's JSON. */
function json(answer: HttpsResponse): unknown {
  expect(answer.status, answer.body).toBe(200);
  return JSON.parse(answer.body);
}

/** An email's words, without the marks that keep numbers in order in Arabic. */
async function wordsOf({ ID }: Email): Promise<string> {
  const message = await fetch(`${mailpit}/message/${ID}`);
  const { Text } = (await message.json()) as { Text: string };
  return Text.replace(/[\u200e\u200f\u2066-\u2069]/g, "");
}

/** What the stand-in answers to a test route, asked from inside its container. */
async function standIn(path: string, body?: unknown): Promise<unknown> {
  const init = body === undefined ? {} : { method: "POST", body: JSON.stringify(body) };
  const script = `fetch("http://127.0.0.1:8030" + ${JSON.stringify(path)}, ${JSON.stringify(init)}).then((r) => r.text()).then((t) => console.log(t))`;
  return JSON.parse(await composeOk(["exec", "-T", "paymob", "node", "-e", script]));
}

describe("an order paid online", () => {
  it("is placed by Paymob's notice through the web front, and emailed from the worker", async () => {
    const ca = inject("caddyRootCa");
    // The team: a delivery fee for Alexandria, and the Nile sofa's choice of EGP 68,000.
    const signIn = await httpsPost(`${backend}/auth/user/emailpass`, ca, OWNER);
    const { token } = json(signIn) as { token: string };
    const owner = { authorization: `Bearer ${token}` };
    const fees = [{ code: "eg-alx", fee: 1_500 }];
    json(await httpsPost(`${backend}/admin/delivery-fees`, ca, { fees }, owner));
    const { products } = json(
      await httpsGet(
        `${backend}/admin/products?handle=nile-sofa&fields=id,variants.id,variants.options.value`,
        ca,
        owner,
      ),
    ) as {
      products: { variants: { id: string; options: { value: string }[] }[] }[];
    };
    const sofa = products[0]?.variants.find(({ options }) => {
      const values = options.map(({ value }) => value);
      return values.includes("220 cm") && values.includes("Linen");
    });

    // The shopper, in Arabic: the bag, the details, then "Place order and pay".
    let cookie = "";
    const send = async (path: string, data: unknown) => {
      const answer = await httpsPost(`${shop}${path}?locale=ar`, ca, data, { cookie });
      const set = answer.headers["set-cookie"] ?? [];
      if (set.length > 0)
        cookie = [set]
          .flat()
          .map((one) => one.split(";")[0])
          .join("; ");
      return answer;
    };
    const email = `mona+paid${String(Date.now())}@example.com`;
    json(await send("/api/bag/lines", { variantId: sofa?.id, quantity: 1 }));
    json(
      await send("/api/checkout/details", {
        name: "Mona Hassan",
        mobile: "+201012345678",
        email,
        governorate: "eg-alx",
        city: "Smouha",
        street: "Fawzy Moaz Street",
        building: "12",
        floor: "",
        apartment: "",
        landmark: "",
      }),
    );
    const { paymobUrl } = json(
      await send("/api/checkout/place", { expectedTotal: 69_500, payment: "online" }),
    ) as { paymobUrl: string };
    const secret = new URL(paymobUrl).searchParams.get("clientSecret") ?? "";
    const asked = await httpsGet(`${shop}/api/checkout/payment?locale=ar`, ca, { cookie });
    expect(json(asked)).toEqual({ state: "pending" });

    // Paid: Paymob's signed notice comes to the backend's public address.
    const [intention] = (await standIn(`/__test/intentions?client_secret=${secret}`)) as {
      id: string;
      notification_url: string;
    }[];
    expect(intention?.notification_url).toBe("https://api.localhost/hooks/paymob");
    const { notice, hmac } = (await standIn("/__test/notice", {
      intention_id: intention?.id,
      outcome: "paid",
      deliver: false,
    })) as { notice: unknown; hmac: string };
    json(await httpsPost(`${backend}/hooks/paymob?hmac=${hmac}`, ca, notice));

    // The return page finds the order, whose page says it is paid.
    const placed = json(
      await httpsGet(`${shop}/api/checkout/payment?locale=ar`, ca, { cookie }),
    ) as { state: string; address: string };
    expect(placed.state).toBe("placed");
    const page = await httpsGet(`${shop}${placed.address}`, ca);
    expect(page.status).toBe(200);
    expect(page.body).toContain("طلبك مدفوع بالكامل.");

    // One email to the customer and one to the team, both saying it is paid.
    const [mine, ...more] = await emailsTo(email);
    expect(more).toEqual([]);
    expect(mine?.Subject).toMatch(/^تم تسجيل طلبك رقم \d+$/);
    expect(await wordsOf(mine as Email)).toContain("مدفوع أونلاين · 69,500 ج.م");
    const number = /\d+/.exec((mine as Email).Subject)?.[0] as string;
    const teams = (await emailsTo(OWNER.email)).filter(({ Subject }) =>
      Subject.startsWith(`New order ${number}:`),
    );
    expect(teams).toHaveLength(1);
    expect(await wordsOf(teams[0] as Email)).toContain("EGP 69,500, paid online");
    // Still one: Paymob's notice and the return page's question placed the order once.
    expect(await emailsTo(email)).toHaveLength(1);
  });
});

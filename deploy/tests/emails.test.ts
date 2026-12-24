// T148, feature 003 research R9: the store's emails leave through SMTP from the worker. A sign-up
// in the shop's footer goes from the storefront to the backend's server, whose event the worker
// handles: it sends the welcome through the SMTP settings (stack.env: the stack's Mailpit, in
// place of Resend), in the page's language, with its unsubscribe link on the shop's address.
import { describe, expect, inject, it } from "vitest";
import { HTTPS_PORT, httpsPost } from "./stack.ts";

const shop = `https://shop.localhost:${String(HTTPS_PORT)}`;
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
    const message = await fetch(`${mailpit}/message/${(welcome as Email).ID}`);
    const { Text } = (await message.json()) as { Text: string };
    // The shop's own address (STORE_CORS, https://shop.localhost), not the test's port.
    expect(Text).toContain("https://shop.localhost/ar/newsletter/unsubscribe?");
  });
});

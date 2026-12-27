import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { CancelDeclinedEmail } from "../cancel-declined";
import { loadTexts } from "../format";
import { Linked, WhatsAppNumber } from "../linked";
import { OrderCancelledEmail } from "../order-cancelled";
import { OrderDeliveredEmail } from "../order-delivered";
import { delivered, example1 } from "./example-order";

// Feature 005 phase 8: "message us on WhatsApp" in an email opens a chat with the shop's number, as the
// homepage's content has it (contracts/emails.md); without one it is a word like the others.
const LINK = "http://localhost:3000/en/orders/order_1/key";
const CHAT = "https://wa.me/201234567890";
const linksOf = (page: string) =>
  [...page.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map(([, href, words]) => [
    words,
    href,
  ]);
const withNumber = (number: string, email: ReactElement) =>
  render(<WhatsAppNumber value={number}>{email}</WhatsAppNumber>);

describe("the words of an email that open something", () => {
  beforeAll(loadTexts);

  it("open a chat with the shop, in either language, and what else was given", async () => {
    const said = <Linked locale="en" text="Message us on WhatsApp." />;
    const page = await withNumber("201234567890", said);
    expect(linksOf(page)).toEqual([["WhatsApp", CHAT]]);
    expect(page).toContain("Message us on <a");
    const arabic = (
      <Linked
        locale="ar"
        text="احجز مرة أخرى أو راسلنا على واتساب."
        links={{ "احجز مرة أخرى": LINK }}
      />
    );
    expect(linksOf(await withNumber("201234567890", arabic))).toEqual([
      ["احجز مرة أخرى", LINK],
      ["واتساب", CHAT],
    ]);
  });

  it("are plain without a number", async () => {
    const said = <Linked locale="en" text="Message us on WhatsApp." />;
    for (const page of [await withNumber("", said), await render(said)]) {
      expect(linksOf(page)).toEqual([]);
      expect(page).toContain("Message us on WhatsApp.");
    }
  });

  it.each([
    ["an order cancelled", { ...example1, status: "cancelled" as const }, OrderCancelledEmail],
    ["an order delivered", delivered, OrderDeliveredEmail],
  ])("%s: its text and its foot", async (_, order, Email) => {
    const email = <Email locale="en" order={order} link={LINK} asked={false} />;
    const chats = linksOf(await withNumber("201234567890", email)).filter(
      ([, href]) => href === CHAT,
    );
    expect(chats).toEqual([
      ["WhatsApp", CHAT],
      ["WhatsApp", CHAT],
    ]);
    expect(await withNumber("", email)).not.toContain("wa.me");
  });

  it("a request to cancel declined", async () => {
    const page = await withNumber(
      "201234567890",
      <CancelDeclinedEmail locale="en" number={1042} link={LINK} />,
    );
    expect(linksOf(page)).toContainEqual(["WhatsApp", CHAT]);
  });
});

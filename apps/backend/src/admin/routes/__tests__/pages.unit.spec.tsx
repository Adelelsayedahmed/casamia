/**
 * @jest-environment jsdom
 */
import { type Page, pagesParts, type PagesPart, startValues } from "@casamia/site-content";
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SavedPart } from "../../lib/site-content/parts";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import PagesPage, { config } from "../pages/page";

// Feature 006 T008, FR-003 to FR-005, contracts/pages.md "Back office": the nine pages and the
// seller's details, each with who saved it last; a page's title and its parts, added, moved and
// removed; what is missing said beside its field. The window itself is tested with the homepage's
// parts (homepage-content.unit.spec.tsx).
const returns = startValues.page_returns;

function backend(missing?: { path: string; message: string }[]) {
  let saved: SavedPart[] = pagesParts.map((part) => ({
    part,
    value: startValues[part],
    version: part === "page_terms" ? 2 : 0,
    changedBy: part === "page_terms" ? "Mona Samir" : null,
    changedAt: part === "page_terms" ? "2027-01-02T10:00:00.000Z" : null,
  }));
  return fakeBackend(({ method, path, search, body }) => {
    if (method === "GET") {
      // Without `of=pages` the backend answers the homepage's parts.
      const parts = path === "/admin/site-content" && search.includes("of=pages") ? saved : [];
      return { status: 200, body: { site: "https://shop.example", parts } };
    }
    if (missing !== undefined) {
      const [first] = missing;
      return { status: 400, body: { code: "invalid", message: first?.message, missing } };
    }
    const part = path.replace("/admin/site-content/", "") as PagesPart;
    const { value, version } = body as Pick<SavedPart, "value" | "version">;
    const after: SavedPart = {
      ...{ part, value, version: version + 1 },
      ...{ changedBy: "Mona Samir", changedAt: "2027-01-03T10:00:00.000Z" },
    };
    saved = saved.map((one) => (one.part === part ? after : one));
    return { status: 200, body: after };
  });
}

async function open(name?: string, server = backend()) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <>
      <Toaster />
      <PagesPage />
    </>,
  );
  await screen.findByRole("heading", { name: "Pages" });
  const press = (button: string) => user.click(screen.getByRole("button", { name: button }));
  if (name !== undefined) {
    await press(`Edit ${name}`);
    await screen.findByRole("dialog", { name });
  }
  return { user, server, press };
}
const field = (name: string, within_ = screen as Pick<typeof screen, "getByRole">) =>
  within_.getByRole<HTMLTextAreaElement>("textbox", { name });
const part = (number: number) =>
  within(screen.getByRole("group", { name: `Part ${String(number)}` }));
const closed = () =>
  waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
const sent = (server: ReturnType<typeof backend>) => server.changes()[0];

describe("the Pages page", () => {
  beforeAll(() => {
    browserShims({ create: () => "", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is in the menu as Pages, for the Owner", () => {
    expect(config).toMatchObject({ label: "Pages", permissions: ["casamia_content:read"] });
  });

  it("lists the nine pages and the seller's details, with who saved each last", async () => {
    globalThis.fetch = backend().fetch;
    render(<PagesPage />);
    expect(screen.getByText("Loading the pages…")).toBeTruthy();
    await screen.findByRole("heading", { name: "Pages" });
    const listed = (group: string) =>
      within(screen.getByRole("region", { name: group }))
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));
    expect(listed("Help")).toEqual([
      "Edit Delivery",
      "Edit Returns",
      "Edit Warranty",
      "Edit Payment",
      "Edit Cancellation policy",
      "Edit Made-to-measure orders",
      "Edit Care",
    ]);
    expect(listed("Terms and privacy")).toEqual([
      "Edit Terms",
      "Edit Privacy",
      "Edit Seller's details",
    ]);
    expect(screen.getAllByText("As the site started")).toHaveLength(9);
    expect(screen.getByText("Mona Samir saved it on 2 Jan 2027, 12:00")).toBeTruthy();
  });

  it("says so when they can't be loaded", async () => {
    const server = backend();
    server.failing.push("GET /admin/site-content");
    globalThis.fetch = server.fetch;
    render(<PagesPage />);
    expect(
      await screen.findByText("The pages could not be loaded. Reload the page to try again."),
    ).toBeTruthy();
  });

  it("opens a page with its title and every part, in both languages", async () => {
    await open("Returns");
    expect(field("Title, English").value).toBe(returns.title.en);
    expect(field("Title, Arabic").value).toBe(returns.title.ar);
    returns.parts.forEach(({ heading, text }, at) => {
      const shown = part(at + 1);
      expect(field("Heading, English", shown).value).toBe(heading.en);
      expect(field("Heading, Arabic", shown).value).toBe(heading.ar);
      const words = field("Text, English", shown);
      expect([words.tagName, words.value, words.rows]).toEqual(["TEXTAREA", text.en, 8]);
      expect(field("Text, Arabic", shown).value).toBe(text.ar);
    });
  });

  it("saves a part added, moved and removed", async () => {
    const { user, server, press } = await open("Returns");
    const count = returns.parts.length;
    await press("Add a part");
    const added = part(count + 1);
    await user.type(field("Heading, English", added), "Gifts");
    await user.type(field("Heading, Arabic", added), "الهدايا");
    await user.type(field("Text, English", added), "- one{Enter}- two");
    await user.type(field("Text, Arabic", added), "نص");
    await press(`Move part ${String(count + 1)} up`);
    await press("Remove part 1");
    await press("Save");
    await closed();
    const gifts: Page["parts"][number] = {
      heading: { en: "Gifts", ar: "الهدايا" },
      text: { en: "- one\n- two", ar: "نص" },
    };
    expect(sent(server)).toMatchObject({
      path: "/admin/site-content/page_returns",
      body: {
        value: { ...returns, parts: [...returns.parts.slice(1).toSpliced(-1, 0, gifts)] },
        version: 0,
      },
    });
    expect(
      await screen.findByText("Returns is saved. The site shows it within 5 minutes."),
    ).toBeTruthy();
  });

  it("says beside its field which part lacks what", async () => {
    const message = "Part 2: the Arabic text is missing";
    const { user, press } = await open("Returns", backend([{ path: "parts.1.text.ar", message }]));
    const words = () => field("Text, Arabic", part(2));
    await user.clear(words());
    await press("Save");
    expect(await part(2).findByText(message)).toBeTruthy();
    expect(words().getAttribute("aria-invalid")).toBe("true");
  });

  it("takes the seller's details, and leaves out what is emptied", async () => {
    const { user, server, press } = await open("Seller's details");
    await user.type(field("Legal name, English"), "Casamia");
    await user.type(field("Legal name, Arabic"), "كازاميا");
    await user.type(field("Address, English"), "x");
    await user.clear(field("Address, English"));
    await user.type(field("Phone"), "+20 2 1234 5678");
    await user.type(field("Email"), "hello@example.com");
    await user.type(field("Commercial register number"), "12345");
    await user.type(field("Tax card number"), "123-456-789");
    await press("Save");
    await closed();
    expect(sent(server)?.body).toEqual({
      value: {
        name: { en: "Casamia", ar: "كازاميا" },
        address: null,
        phone: "+20 2 1234 5678",
        email: "hello@example.com",
        register: "12345",
        tax: "123-456-789",
      },
      version: 0,
    });
  });
});

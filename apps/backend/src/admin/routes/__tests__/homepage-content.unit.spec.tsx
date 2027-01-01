/**
 * @jest-environment jsdom
 */
import {
  homeParts,
  type Image,
  type Missing,
  type Part,
  photoSizes,
  startValues,
} from "@casamia/site-content";
import { afterEach, beforeAll, describe, expect, it } from "@jest/globals";
import { Toaster } from "@medusajs/ui";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { egyptDay } from "../../../lib/egypt-days";
import type { SavedPart } from "../../lib/site-content/parts";
import { browserShims, dismissMessages, fakeBackend } from "../../widgets/__tests__/jsdom";
import HomepageContentPage, { config } from "../homepage-content/page";

// T087, US5, contracts/admin-api.md "Homepage content", FR-028 to FR-030: the twelve parts, each
// with its form: texts in both languages, links, photos with their point of focus, slides added,
// removed and moved; what is missing named beside its field; and nobody's save undone by another's.
// The backend's routes are played by a stand-in that keeps the parts.
const SITE = "https://shop.example";
const PHOTO = "https://files.example/homepage-hero.jpg";

type Refusal = { status: number; body: Record<string, unknown> };
const missing = (...list: Missing[]): Refusal => ({
  status: 400,
  body: { code: "invalid", message: list[0]?.message, missing: list },
});

function backend(changes: Partial<Record<Part, unknown>> = {}) {
  let saved: SavedPart[] = homeParts.map((part) => ({
    part,
    value: part in changes ? changes[part] : startValues[part],
    version: part in changes ? 3 : 0,
    changedBy: part in changes ? "Mona Samir" : null,
    // 22:30 UTC, the next day in Egypt.
    changedAt: part in changes ? "2026-12-25T22:30:00.000Z" : null,
  }));
  /** What the next save, or the next photo, is refused with. */
  const refusals: Refusal[] = [];
  const server = fakeBackend(({ method, path, search, body }) => {
    if (method === "GET" && path === "/admin/site-content") {
      return { status: 200, body: { site: SITE, parts: saved } };
    }
    const refusal = refusals.shift();
    if (refusal !== undefined) return refusal;
    if (path === "/admin/site-content/photos") {
      return { status: 200, body: { url: PHOTO, width: 2000, height: 1300, search } };
    }
    const part = path.replace("/admin/site-content/", "") as Part;
    const { value, version } = body as Pick<SavedPart, "value" | "version">;
    const after = {
      ...{ part, value, version: version + 1 },
      ...{ changedBy: "Adel Saad", changedAt: "2026-12-26T12:05:00.000Z" },
    };
    saved = saved.map((one) => (one.part === part ? after : one));
    return { status: 200, body: after };
  });
  return { ...server, refusals };
}

/** Holds back the answers to what is sent, until each is let go. */
function heldBack(server: ReturnType<typeof backend>) {
  const waiting: (() => void)[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    if (init?.method === "POST") await new Promise<void>((go) => waiting.push(go));
    return server.fetch(input, init);
  };
  /** Lets the oldest one go, and what follows from it happen. */
  const letGo = () =>
    act(async () => {
      (waiting.shift() as () => void)();
      await new Promise((resolve) => setTimeout(resolve));
    });
  return { ...server, fetch, letGo };
}

async function open(server = backend(), name?: string) {
  globalThis.fetch = server.fetch;
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <>
      <Toaster />
      <HomepageContentPage />
    </>,
  );
  await screen.findByRole("heading", { name: "Homepage content" });
  if (name !== undefined) {
    await user.click(screen.getByRole("button", { name: `Edit ${name}` }));
    await screen.findByRole("dialog", { name });
  }
  return { user, server };
}
const field = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
const entry = (name: string) => within(screen.getByRole("group", { name }));
const entries = () => screen.getAllByRole("group").map((group) => group.getAttribute("aria-label"));
const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getByRole("button", { name }));
const save = (user: ReturnType<typeof userEvent.setup>) => press(user, "Save");
/** What was sent to be saved. */
const sent = (server: ReturnType<typeof backend>) =>
  server.changes().map(({ path, body }) => ({ path, body }));
const closed = () =>
  waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
/** Every text in a value: its words, links, numbers and photos' addresses. */
const texts = (value: unknown, key = ""): string[] =>
  typeof value === "string"
    ? key === "focus"
      ? []
      : [value]
    : typeof value === "object" && value !== null
      ? Object.entries(value).flatMap(([name, held]) => texts(held, name))
      : [];

describe("the Homepage content page", () => {
  beforeAll(() => {
    browserShims({ create: () => "blob:x", revoke: () => undefined });
  });
  afterEach(dismissMessages);

  it("is in the menu as Homepage content, for the Owner", () => {
    expect(config).toMatchObject({
      label: "Homepage content",
      permissions: ["casamia_content:read"],
    });
  });

  it("says it is loading, then lists the twelve parts with who saved each last", async () => {
    const server = backend({ newsletter: { en: "Letters", ar: "رسائل" } });
    globalThis.fetch = server.fetch;
    render(<HomepageContentPage />);
    expect(screen.getByText("Loading the homepage's content…")).toBeTruthy();
    await screen.findByRole("heading", { name: "Homepage content" });
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
    expect(screen.getAllByRole("region").map((group) => group.getAttribute("aria-label"))).toEqual([
      "Top of every page",
      "Homepage",
      "Footer of every page",
    ]);
    expect(screen.getAllByText("As the site started")).toHaveLength(11);
    expect(screen.getByText(/^Mona Samir saved it on 26 Dec 2026, 00:30$/)).toBeTruthy();
    const link = screen.getByRole("link", { name: "Open the site" });
    expect(link.getAttribute("href")).toBe(`${SITE}/en`);
  });

  it("says so when the content can't be loaded, or a part can't be opened", async () => {
    const server = backend();
    server.failing.push("GET /admin/site-content");
    globalThis.fetch = server.fetch;
    const { unmount } = render(<HomepageContentPage />);
    expect(
      await screen.findByText(
        "The homepage's content could not be loaded. Reload the page to try again.",
      ),
    ).toBeTruthy();
    unmount();

    const { user, server: later } = await open();
    later.failing.push("GET /admin/site-content");
    await press(user, "Edit Sale");
    expect(await screen.findByText("Invalid request: refused")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  describe("a part's form", () => {
    it.each([
      ["Top bar", "top_bar"],
      ["Links in the menu", "header_links"],
      ["Opening photos", "hero"],
      ["Sale", "sale"],
      ["Made to measure", "made_to_measure"],
      ["Designer", "designer"],
      ["Showroom", "showroom"],
      ["More links", "more_links"],
      ["Help links", "help_links"],
      ["WhatsApp and Instagram", "contact"],
      ["Newsletter line", "newsletter"],
      ["Payment logos", "payment_badges"],
    ] as const)("holds everything the part has: %s", async (name, part) => {
      await open(backend(), name);
      const dialog = screen.getByRole("dialog");
      const inputs = [...dialog.querySelectorAll<HTMLInputElement>("input, textarea")].map(
        ({ value }) => value,
      );
      const photos = [...dialog.querySelectorAll("img")].map((img) => img.getAttribute("src"));
      const words = part === "payment_badges" ? [] : texts(startValues[part]);
      for (const text of words) {
        expect([...inputs, ...photos]).toContain(text.startsWith("/img/") ? SITE + text : text);
      }
      // Arabic is typed right to left, and nothing is saved before it is changed.
      const arabic = screen.queryAllByRole("textbox", { name: /, Arabic$/ });
      expect(arabic.every((input) => input.dir === "rtl" && input.lang === "ar")).toBe(true);
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
    });

    it("saves its words by the version it was read with, and says so", async () => {
      const { user, server } = await open(
        backend({ newsletter: { en: "Letters", ar: "رسائل" } }),
        "Newsletter line",
      );
      await user.type(field("Line, English"), " by post");
      await save(user);
      await closed();
      expect(sent(server)).toEqual([
        {
          path: "/admin/site-content/newsletter",
          body: { value: { en: "Letters by post", ar: "رسائل" }, version: 3 },
        },
      ]);
      expect(
        await screen.findByText("Newsletter line is saved. The site shows it within 5 minutes."),
      ).toBeTruthy();
      expect(screen.getByText("Adel Saad saved it on 26 Dec 2026, 14:05")).toBeTruthy();
    });

    it("leaves out an optional text emptied in both languages, and only then", async () => {
      const { user, server } = await open(backend(), "Top bar");
      await user.clear(field("Sale line, English"));
      await user.clear(field("Sale line, Arabic"));
      await save(user);
      await closed();
      expect(sent(server)[0]?.body).toEqual({
        value: { ...startValues.top_bar, saleLine: null },
        version: 0,
      });

      await press(user, "Edit Top bar");
      await user.type(await screen.findByRole("textbox", { name: "Sale line, Arabic" }), "خصم");
      await save(user);
      await closed();
      expect(sent(server)[1]?.body).toEqual({
        value: { ...startValues.top_bar, saleLine: { en: "", ar: "خصم" } },
        version: 1,
      });
    });

    it("switches a payment's logo on and off, always in the same order", async () => {
      const { user, server } = await open(backend(), "Payment logos");
      await user.click(screen.getByRole("switch", { name: "Visa" }));
      await user.click(screen.getByRole("switch", { name: "meeza" }));
      await save(user);
      await closed();
      expect(sent(server)[0]?.body).toEqual({
        value: ["mastercard", "meeza", "applepay", "valu", "souhoola", "seven"],
        version: 0,
      });
    });

    it("takes the sale off and puts it back as it was, with its last day", async () => {
      const { user, server } = await open(backend(), "Sale");
      const show = () => screen.getByRole("switch", { name: "Show a sale on the homepage" });
      await user.clear(field("Label, English"));
      await user.type(field("Label, English"), "Winter");
      await user.click(show());
      expect(screen.queryByRole("textbox")).toBeNull();
      await user.click(show());
      expect(field("Label, English").value).toBe("Winter");
      const day = () => screen.getByLabelText("Last day (optional)");
      fireEvent.change(day(), { target: { value: "2027-01-31" } });
      await save(user);
      await closed();
      const sale = startValues.sale as NonNullable<typeof startValues.sale>;
      const value = {
        ...sale,
        label: { ...sale.label, en: "Winter" },
        endDate: "2027-01-31",
      };
      expect(sent(server)[0]?.body).toEqual({ value, version: 0 });

      await press(user, "Edit Sale");
      fireEvent.change(await screen.findByLabelText("Last day (optional)"), {
        target: { value: "" },
      });
      await user.click(show());
      await save(user);
      await closed();
      expect(sent(server)[1]?.body).toEqual({ value: null, version: 1 });
    });

    it("takes nothing more, and stays open, while it is being saved", async () => {
      const server = heldBack(backend());
      const { user } = await open(server, "Newsletter line");
      await user.type(field("Line, English"), "!");
      await save(user);
      await user.type(field("Line, English"), " lost");
      expect(field("Line, English").value).toBe(`${startValues.newsletter.en}!`);
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(true);
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(screen.getByRole("dialog", { name: "Newsletter line" })).toBeTruthy();
      await server.letGo();
      await closed();
      expect(await screen.findByText(/^Newsletter line is saved/)).toBeTruthy();
    });

    it("says when the sale's last day has passed in Egypt", async () => {
      await open(backend(), "Sale");
      const day = screen.getByLabelText("Last day (optional)");
      const over =
        "That day has passed: the site shows neither the sale nor the sale line above the menu.";
      expect(screen.queryByText(over)).toBeNull();
      fireEvent.change(day, { target: { value: "2026-01-31" } });
      expect(day.getAttribute("aria-describedby")).toBe(screen.getByText(over).id);
      fireEvent.change(day, { target: { value: egyptDay(new Date()) } });
      expect(screen.queryByText(over)).toBeNull();
    });

    it("starts a new sale from an empty form that leads to the sale's page", async () => {
      const { user } = await open(backend({ sale: null }), "Sale");
      await user.click(screen.getByRole("switch", { name: "Show a sale on the homepage" }));
      expect(field("Title, English").value).toBe("");
      expect(field("Link").value).toBe("/sale");
      expect(entries()).toEqual(["Photo 1"]);
      expect(entry("Photo 1").getByText("No photo")).toBeTruthy();
    });
  });

  describe("a list", () => {
    it("gets another entry, ready to type in, and loses one", async () => {
      const { user, server } = await open(
        backend({ more_links: [{ label: { en: "Sale", ar: "التخفيضات" }, href: "/sale" }] }),
        "More links",
      );
      await press(user, "Add a link");
      expect(entries()).toEqual(["Link 1", "Link 2"]);
      await waitFor(() => {
        expect(document.activeElement).toBe(
          entry("Link 2").getByRole("textbox", { name: "Name, English" }),
        );
      });
      await user.keyboard("Looks");
      await user.type(entry("Link 2").getByRole("textbox", { name: "Name, Arabic" }), "أفكار");
      await user.type(entry("Link 2").getByRole("textbox", { name: "Link" }), "/looks");
      await press(user, "Remove link 1");
      expect(document.activeElement?.textContent).toBe("Add a link");
      await save(user);
      await closed();
      expect(sent(server)[0]?.body).toEqual({
        value: [{ label: { en: "Looks", ar: "أفكار" }, href: "/looks" }],
        version: 3,
      });
    });

    it("moves an entry with the keyboard, which stays on it", async () => {
      const links = startValues.help_links.slice(0, 5);
      const { user, server } = await open(backend({ help_links: links }), "Help links");
      const names = () =>
        screen
          .getAllByRole<HTMLInputElement>("textbox", { name: "Name, English" })
          .map(({ value }) => value);
      const before = names();
      expect(before).toHaveLength(5);
      const on = () => document.activeElement?.getAttribute("aria-label");
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name: "Move link 1 up" }).disabled,
      ).toBe(true);
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name: "Move link 5 down" }).disabled,
      ).toBe(true);

      await press(user, "Move link 3 up");
      expect(on()).toBe("Move link 2 up");
      await user.keyboard("{Enter}");
      // First now: its "up" is off, so the keyboard is on "down".
      expect(on()).toBe("Move link 1 down");
      await user.keyboard("{Enter}");
      expect(on()).toBe("Move link 2 down");
      await press(user, "Move link 4 down");
      expect(on()).toBe("Move link 5 up");
      const [a, b, c, d, e] = before;
      expect(names()).toEqual([a, c, b, e, d]);
      await save(user);
      await closed();
      expect((sent(server)[0]?.body as SavedPart).value).toEqual(
        [0, 2, 1, 4, 3].map((i) => links[i]),
      );
    });

    it("always leaves one slide", async () => {
      const { user } = await open(backend(), "Opening photos");
      expect(entries()).toHaveLength(startValues.hero.slides.length);
      while (entries().length > 1) await press(user, "Remove slide 1");
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name: "Remove slide 1" }).disabled,
      ).toBe(true);
      expect(
        entry("Slide 1").getByRole<HTMLInputElement>("textbox", { name: "Line, English" }).value,
      ).toBe(startValues.hero.slides.at(-1)?.caption.en);
    });
  });

  describe("a photo", () => {
    const image = (): HTMLImageElement =>
      document.querySelector("[data-testid='content-image-frame'] img") as HTMLImageElement;
    const file = new File(["photo"], "room.jpg", { type: "image/jpeg" });
    const choose = (user: ReturnType<typeof userEvent.setup>) =>
      user.upload(screen.getByLabelText("Replace the photo"), file);
    const point = () => screen.getByRole("button", { name: /^Point of focus/ });

    it("is sent as it is chosen, and saved with its part", async () => {
      const { user, server } = await open(backend(), "Made to measure");
      expect(image().getAttribute("src")).toBe(SITE + startValues.made_to_measure.image.src);
      const { width, height } = photoSizes.made_to_measure;
      expect(
        screen.getByText(
          `At least ${String(width)} × ${String(height)}, 10 MB at most: JPEG, PNG or WebP.`,
        ),
      ).toBeTruthy();
      await choose(user);
      await waitFor(() => {
        expect(image().getAttribute("src")).toBe(PHOTO);
      });
      const [upload] = server.changes();
      expect(upload).toMatchObject({
        method: "POST",
        path: "/admin/site-content/photos",
        search: "?part=made_to_measure",
      });
      expect(upload?.body).toBe(file);
      await save(user);
      await closed();
      const { alt } = startValues.made_to_measure.image;
      // Another photo starts from its middle.
      expect(sent(server)[1]?.body).toEqual({
        value: { ...startValues.made_to_measure, image: { src: PHOTO, alt } },
        version: 0,
      });
    });

    it("keeps its place while it is on its way: the sale can't be switched off meanwhile", async () => {
      const server = heldBack(backend());
      const { user } = await open(server, "Sale");
      const [first] = screen.getAllByLabelText("Replace the photo") as [HTMLElement];
      await user.upload(first, file);
      const show = () =>
        screen.getByRole<HTMLButtonElement>("switch", { name: "Show a sale on the homepage" });
      expect(show().disabled).toBe(true);
      await user.click(show());
      await server.letGo();
      expect(entry("Photo 1").getAllByText("Replace the photo")).toHaveLength(1);
      expect(
        document.querySelector("[data-testid='content-photos-0-frame'] img")?.getAttribute("src"),
      ).toBe(PHOTO);
      expect(show().disabled).toBe(false);
    });

    it("says at once why it can't be used, and keeps the one before", async () => {
      const { user, server } = await open(backend(), "Made to measure");
      const small = "This photo is 800 × 600. This place needs at least 1600 × 1000";
      server.refusals.push({ status: 400, body: { code: "too_small", message: small } });
      await choose(user);
      expect(await screen.findByText(small)).toBeTruthy();
      const input = screen.getByLabelText<HTMLInputElement>("Replace the photo");
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(input.getAttribute("aria-describedby")?.split(" ")).toContain(
        screen.getByText(small).id,
      );
      expect(image().getAttribute("src")).toBe(SITE + startValues.made_to_measure.image.src);
      await choose(user);
      await waitFor(() => {
        expect(screen.queryByText(small)).toBeNull();
      });
      // The window closed without choosing a file: nothing is sent.
      fireEvent.change(input, { target: { files: null } });
      expect(server.changes()).toHaveLength(2);
    });

    it("keeps in view what its point of focus is on: dragged, clicked, or by the arrow keys", async () => {
      const { user, server } = await open(
        backend({
          made_to_measure: {
            ...startValues.made_to_measure,
            image: { src: "/img/a.jpg", alt: { en: "A", ar: "أ" } } satisfies Image,
          },
        }),
        "Made to measure",
      );
      expect(point().getAttribute("aria-label")).toBe("Point of focus: 50% across, 50% down");
      const frame = screen.getByTestId("content-image-frame");
      frame.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect;
      const pointer = (type: string, target: Element | Window, x: number, y: number) => {
        act(() => {
          target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
        });
      };
      // A finger that scrolls past the photo moves nothing: only a click, or the dot itself.
      pointer("pointerdown", frame, 100, 20);
      pointer("pointermove", window, 100, 120);
      pointer("pointercancel", window, 100, 120);
      expect(point().getAttribute("aria-label")).toBe("Point of focus: 50% across, 50% down");
      expect(frame.className).not.toContain("touch-none");
      pointer("click", frame, 100, 20);
      expect(point().getAttribute("aria-label")).toBe("Point of focus: 25% across, 10% down");
      pointer("pointerdown", point(), 100, 20);
      pointer("click", point(), 0, 0); // pressed with the keyboard: it stays
      expect(point().getAttribute("aria-label")).toBe("Point of focus: 25% across, 10% down");
      pointer("pointermove", window, 300, 900);
      expect(point().getAttribute("aria-label")).toBe("Point of focus: 75% across, 100% down");
      pointer("pointerup", window, 300, 900);
      pointer("pointermove", window, 0, 0);
      expect(point().getAttribute("aria-label")).toBe("Point of focus: 75% across, 100% down");

      point().focus();
      await user.keyboard(
        "{ArrowUp}{ArrowLeft}{Shift>}{ArrowRight}{/Shift}{ArrowDown}{ArrowDown}x",
      );
      expect(point().getAttribute("aria-label")).toBe("Point of focus: 71% across, 100% down");
      // How it is cut, on a computer and on a phone.
      const cuts = screen.getAllByRole("figure").map((cut) => {
        const { objectPosition } = (cut.querySelector("img") as HTMLImageElement).style;
        return [cut.textContent, objectPosition];
      });
      expect(cuts).toEqual([
        ["On a computer", "71% 100%"],
        ["On a phone", "71% 100%"],
      ]);
      await save(user);
      await closed();
      expect((sent(server)[0]?.body as { value: { image: Image } }).value.image.focus).toBe(
        "71% 100%",
      );
    });
  });

  describe("a save that is refused", () => {
    it("names each thing beside its field, and puts the keyboard on the first", async () => {
      const { user, server } = await open(backend(), "Help links");
      const wrong = [
        { path: "1.label.ar", message: "Link 2: the Arabic name is missing" },
        { path: "2.href", message: "Link 3: “/hlep” doesn't open on the site" },
      ];
      server.refusals.push(missing(...wrong));
      const arabic = () => entry("Link 2").getByRole("textbox", { name: "Name, Arabic" });
      await user.clear(arabic());
      await save(user);
      expect(await screen.findByText("2 things to fix, marked below.")).toBeTruthy();
      expect(document.activeElement).toBe(arabic());
      const said = entry("Link 2").getByText("Link 2: the Arabic name is missing");
      expect(arabic().getAttribute("aria-describedby")).toBe(said.id);
      const link = entry("Link 3").getByRole("textbox", { name: "Link" });
      expect(link.getAttribute("aria-invalid")).toBe("true");
      expect(entry("Link 3").getByText(/doesn't open on the site/)).toBeTruthy();

      // Typing in a field takes its message away, and only its own.
      await user.type(arabic(), "طرق الدفع");
      expect(screen.queryByText("Link 2: the Arabic name is missing")).toBeNull();
      expect(screen.getByText("One thing to fix, marked below.")).toBeTruthy();
      await save(user);
      await closed();
      expect(server.changes()).toHaveLength(2);
    });

    it("says anything else in the backend's words, and keeps the form", async () => {
      const { user, server } = await open(backend(), "Newsletter line");
      server.refusals.push({ status: 500, body: { message: "Something went wrong" } });
      await user.type(field("Line, English"), "!");
      await save(user);
      expect(await screen.findByText("Something went wrong")).toBeTruthy();
      expect(field("Line, English").value).toBe(`${startValues.newsletter.en}!`);
      globalThis.fetch = () => Promise.reject(new TypeError("Failed to fetch"));
      await save(user);
      expect(await screen.findByText("Failed to fetch")).toBeTruthy();
    });
  });

  describe("a part someone else saved meanwhile", () => {
    const theirs: SavedPart = {
      part: "newsletter",
      value: { en: "Theirs", ar: "لهم" },
      version: 4,
      changedBy: "Mona Samir",
      changedAt: "2026-12-26T12:05:00.000Z",
    };
    const meanwhile = async () => {
      const opened = await open(backend(), "Newsletter line");
      opened.server.refusals.push({
        status: 409,
        body: { code: "changed_meanwhile", message: "Someone else saved this", present: theirs },
      });
      await opened.user.clear(field("Line, English"));
      await opened.user.type(field("Line, English"), "Mine");
      await save(opened.user);
      expect((await screen.findByRole("alert")).textContent).toContain(
        "Mona Samir saved it on 26 Dec 2026, 14:05, while you had it open. Yours isn't saved yet.",
      );
      // In view, however far down the form was.
      expect(document.activeElement).toBe(screen.getByRole("alert"));
      // Nothing typed is lost, and nothing is saved before one is picked.
      expect(field("Line, English").value).toBe("Mine");
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
      return opened;
    };

    it("shows the new version, to change from there", async () => {
      const { user, server } = await meanwhile();
      await press(user, "Open the new version");
      expect(screen.queryByRole("alert")).toBeNull();
      expect(field("Line, English").value).toBe("Theirs");
      await user.type(field("Line, English"), "!");
      await save(user);
      await closed();
      expect(sent(server)[1]?.body).toEqual({
        value: { en: "Theirs!", ar: "لهم" },
        version: 4,
      });
    });

    it("waits for a photo on its way before one of the two is picked", async () => {
      const server = heldBack(backend());
      const { user } = await open(server, "Opening photos");
      server.refusals.push({
        status: 409,
        body: {
          code: "changed_meanwhile",
          message: "Someone else saved this",
          present: {
            ...{ ...theirs, part: "hero" },
            value: { ...startValues.hero, slides: startValues.hero.slides.slice(0, 1) },
          },
        },
      });
      await user.type(field("Headline, English"), "!");
      await save(user);
      await server.letGo();
      const pick = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
      expect(pick("Open the new version").disabled).toBe(false);
      const last = screen.getAllByLabelText("Replace the photo").at(-1) as HTMLElement;
      await user.upload(last, new File(["photo"], "room.jpg", { type: "image/jpeg" }));
      expect(pick("Open the new version").disabled).toBe(true);
      expect(pick("Save mine over it").disabled).toBe(true);
      await server.letGo();
      await press(user, "Open the new version");
      expect(entries()).toEqual(["Slide 1"]);
    });

    it("or takes mine over it, also after something in it was missing", async () => {
      const { user, server } = await meanwhile();
      server.refusals.push(missing({ path: "ar", message: "The Arabic line is missing" }));
      await press(user, "Save mine over it");
      expect(await screen.findByText("The Arabic line is missing")).toBeTruthy();
      await user.type(field("Line, Arabic"), "!");
      await save(user);
      await closed();
      expect(sent(server).slice(1)).toMatchObject([
        { body: { value: { en: "Mine" }, version: 4 } },
        { body: { value: { en: "Mine", ar: `${startValues.newsletter.ar}!` }, version: 4 } },
      ]);
    });
  });

  it("opens the last of two parts that were pressed quickly", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Edit Newsletter line" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Opening photos" }));
    expect((await screen.findByRole("dialog", { name: "Opening photos" })).textContent).toContain(
      "Headline, English",
    );
    expect(field("Headline, English").value).toBe(startValues.hero.line.en);
  });

  it("has the browser ask before the page goes with something typed, and not otherwise", async () => {
    const leaving = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const { user } = await open(backend(), "Newsletter line");
    expect(leaving()).toBe(false);
    await user.type(field("Line, English"), "!");
    expect(leaving()).toBe(true);
    await user.type(field("Line, English"), "{Backspace}");
    expect(leaving()).toBe(false);
    await user.type(field("Line, English"), "!");
    await save(user);
    await closed();
    expect(leaving()).toBe(false);
  });

  it("asks before it closes over something typed, and not otherwise", async () => {
    const { user, server } = await open(backend(), "Newsletter line");
    await press(user, "Cancel");
    await closed();

    await press(user, "Edit Newsletter line");
    await user.type(await screen.findByRole("textbox", { name: "Line, English" }), "!");
    await user.keyboard("{Escape}");
    const question = await screen.findByRole("alertdialog");
    expect(question.textContent).toContain("The changes to “Newsletter line” will be lost.");
    await user.click(within(question).getByRole("button", { name: "Keep editing" }));
    expect(field("Line, English").value).toBe(`${startValues.newsletter.en}!`);
    await press(user, "Cancel");
    await user.click(await screen.findByRole("button", { name: "Leave" }));
    await closed();
    expect(server.changes()).toEqual([]);
  });
});

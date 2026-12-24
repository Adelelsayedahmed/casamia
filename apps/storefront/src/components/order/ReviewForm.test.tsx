import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { messages, renderIn, testRouter } from "@/test/intl";
import { ReviewForm } from "./ReviewForm";

// T139, T142, FR-041; docs/homepage-design.md "Newsletter and reviews", question 5 A (Adel,
// 24 Dec 2026): "Write a review" opens a window like "Ask to cancel", the name filled in as the
// first name and the last name's initial. Sent, the window closes and the piece thanks; later
// visits say "Reviewed". Escape and where focus goes on closing are the browser's own <dialog>;
// e2e/order-reviews.spec.ts checks them in a real one.
const PATH = "/api/orders/order_01/Zm9v_YmFy/reviews";
const fetchMock = vi.fn<typeof fetch>();
const refresh = vi.fn();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  refresh.mockReset();
});

const show = (
  locale: Locale = "en",
  props: Partial<{ written: boolean; open: boolean; name: string }> = {},
) =>
  renderIn(
    locale,
    <ul>
      <li>
        <ReviewForm
          path={PATH}
          productId="prod_sofa"
          piece={locale === "ar" ? "كنبة النيل" : "Nile sofa"}
          name={locale === "ar" ? "منى ح." : "Mona H."}
          written={false}
          open={false}
          {...props}
        />
      </li>
    </ul>,
    `/${locale}`,
    { ...testRouter(), refresh },
  );
const m = (locale: Locale = "en") => messages[locale].order.review;
const window = (locale: Locale = "en") =>
  screen.queryByRole("dialog", {
    name: m(locale).title.replace("{piece}", locale === "ar" ? "كنبة النيل" : "Nile sofa"),
  });
const open = async (locale: Locale = "en") => {
  await userEvent.click(screen.getByRole("button", { name: m(locale).write }));
};
const fill = async (body: string, name?: string, locale: Locale = "en") => {
  if (body !== "")
    await userEvent.type(screen.getByRole("textbox", { name: m(locale).body }), body);
  if (name !== undefined) {
    const field = screen.getByRole("textbox", { name: m(locale).name });
    await userEvent.clear(field);
    if (name !== "") await userEvent.type(field, name);
  }
};
const send = async (locale: Locale = "en") => {
  await userEvent.click(screen.getByRole("button", { name: m(locale).send }));
};

describe("ReviewForm", () => {
  it.each(["en", "ar"] as const)(
    "a link opens the window: the review, the name filled in, the note and the buttons (%s)",
    async (locale) => {
      show(locale);
      expect(window(locale)).toBeNull();
      await open(locale);
      const dialog = window(locale) as HTMLElement;
      expect(dialog).toBeTruthy();
      const body = within(dialog).getByRole("textbox", { name: m(locale).body });
      expect(body.getAttribute("maxlength")).toBe("2000");
      expect(within(dialog).getByText(m(locale).bodyHint)).toBeTruthy();
      const name = within(dialog).getByRole<HTMLInputElement>("textbox", { name: m(locale).name });
      expect(name.value).toBe(locale === "ar" ? "منى ح." : "Mona H.");
      expect(name.getAttribute("maxlength")).toBe("60");
      expect(within(dialog).getByText(m(locale).nameHint)).toBeTruthy();
      expect(within(dialog).getByText(m(locale).note)).toBeTruthy();
      expect(within(dialog).getByRole("button", { name: m(locale).send })).toBeTruthy();
      expect(within(dialog).getByRole("button", { name: m(locale).cancel })).toBeTruthy();
    },
  );

  it("sends the trimmed review and name, closes, thanks with focus, and reads the page again", async () => {
    fetchMock.mockImplementation(() => reply(201, {}));
    show();
    await open();
    await fill("  Beautifully made, soft linen.  ", "  Mona H.  ");
    await send();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${PATH}?locale=en`);
    expect(JSON.parse(init.body as string)).toEqual({
      productId: "prod_sofa",
      displayName: "Mona H.",
      body: "Beautifully made, soft linen.",
    });
    expect(window()).toBeNull();
    const thanks = await screen.findByRole("status");
    expect(thanks.textContent).toBe(`✓ ${m().thanks}`);
    expect(document.activeElement).toBe(thanks);
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: m().write })).toBeNull();
  });

  it("asks for 10 characters, sending nothing", async () => {
    show();
    await open();
    await fill("  Too short ");
    await send();
    const body = screen.getByRole("textbox", { name: m().body });
    expect(body.getAttribute("aria-invalid")).toBe("true");
    const problem = screen.getByText(m().short);
    expect(body.getAttribute("aria-describedby")?.split(" ")).toContain(problem.id);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for the name to show, sending nothing", async () => {
    show("ar");
    await open("ar");
    await fill("صنعة جميلة وقماش ناعم.", "   ", "ar");
    await send("ar");
    const name = screen.getByRole("textbox", { name: m("ar").name });
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(name.getAttribute("aria-describedby")?.split(" ")).toContain(
      screen.getByText(m("ar").noName).id,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["body", "short"],
    ["display_name", "noName"],
  ] as const)("shows the shop's %s refusal on its field", async (error, message) => {
    fetchMock.mockImplementation(() => reply(400, { error }));
    show();
    await open();
    await fill("Beautifully made, soft linen.");
    await send();
    expect(await screen.findByText(m()[message])).toBeTruthy();
    expect(window()).toBeTruthy();
  });

  it.each([["try_again"], ["not_delivered"], ["not_found"]])(
    "a %s answer keeps the window open with a message",
    async (error) => {
      fetchMock.mockImplementation(() => reply(error === "try_again" ? 503 : 409, { error }));
      show();
      await open();
      await fill("Beautifully made, soft linen.");
      await send();
      expect((await screen.findByRole("alert")).textContent).toBe(m().failed);
      expect(window()).toBeTruthy();
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it("says the piece was already reviewed, and reads the page again once the window closes", async () => {
    fetchMock.mockImplementation(() => reply(409, { error: "already_reviewed" }));
    show();
    await open();
    await fill("Beautifully made, soft linen.");
    await send();
    expect((await screen.findByRole("alert")).textContent).toBe(m().already);
    expect(refresh).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: m().cancel }));

    expect(window()).toBeNull();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("closes with Cancel, sending nothing", async () => {
    show();
    await open();
    await userEvent.click(screen.getByRole("button", { name: m().cancel }));
    expect(window()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("opens again without the last message", async () => {
    show();
    await open();
    await send();
    expect(screen.getByText(m().short)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: m().cancel }));
    await open();
    expect(screen.queryByText(m().short)).toBeNull();
  });

  it.each(["en", "ar"] as const)("says Reviewed for a piece already reviewed (%s)", (locale) => {
    show(locale, { written: true });
    expect(screen.getByText(m(locale).done)).toBeTruthy();
    expect(screen.queryByRole("button", { name: m(locale).write })).toBeNull();
  });

  it("is open as the page opens when the email's link asks for it", async () => {
    show("en", { open: true });
    await act(() => Promise.resolve());
    expect(window()).toBeTruthy();
  });
});

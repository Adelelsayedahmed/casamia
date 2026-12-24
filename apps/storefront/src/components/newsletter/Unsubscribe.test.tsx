import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { messages, renderIn } from "@/test/intl";
import { Unsubscribe } from "./Unsubscribe";

// T136, FR-039, contracts/routes.md (Adel's pick A, 24 Dec 2026): the page unsubscribes from the
// browser as it opens, once, then confirms; a wrong or cut link says so; a shop that could not
// answer offers to try again.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const open = (locale: Locale = "en", props: { email?: string; linkKey?: string } = {}) =>
  renderIn(
    locale,
    <StrictMode>
      <Unsubscribe email="mona@example.com" linkKey="k3y" {...props} />
    </StrictMode>,
  );

describe("Unsubscribe", () => {
  it.each(["en", "ar"] as const)(
    "says it is unsubscribing, sends once even drawn twice, then confirms (%s)",
    async (locale) => {
      const m = messages[locale].newsletter.unsubscribe;
      fetchMock.mockImplementation(() => reply(200, {}));
      open(locale);
      expect(screen.getByRole("heading", { name: m.title })).toBeTruthy();
      expect(screen.getByRole("status").textContent).toBe(m.working);
      await act(() => Promise.resolve());

      expect(fetchMock).toHaveBeenCalledOnce();
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(`/api/newsletter/unsubscribe?locale=${locale}`);
      expect(JSON.parse(init.body as string)).toEqual({ email: "mona@example.com", key: "k3y" });
      expect(await screen.findByRole("heading", { name: m.doneTitle })).toBeTruthy();
      // The address reads left to right inside an Arabic line too.
      expect(screen.getByRole("status").textContent).toBe(
        m.done.replace("{email}", "\u2066mona@example.com\u2069"),
      );
      expect(screen.getByRole("link", { name: m.back }).getAttribute("href")).toBe(`/${locale}`);
    },
  );

  it.each([["not_found"], ["invalid"]])("a %s answer says the link doesn't work", async (error) => {
    fetchMock.mockImplementation(() => reply(error === "invalid" ? 400 : 404, { error }));
    open("ar");
    const m = messages.ar.newsletter.unsubscribe;
    expect(await screen.findByRole("heading", { name: m.badTitle })).toBeTruthy();
    expect(screen.getByText(m.bad)).toBeTruthy();
    expect(screen.getByRole("link", { name: m.back }).getAttribute("href")).toBe("/ar");
  });

  it.each([
    ["no address", { email: "" }],
    ["no key", { linkKey: "" }],
  ])("a link with %s says it doesn't work, sending nothing", (_, props) => {
    open("en", props);
    expect(screen.getByRole("heading", { name: "This link doesn't work" })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("offers to try again when the shop could not answer, and sends again when pressed", async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
    fetchMock.mockImplementationOnce(() => reply(200, {}));
    open();
    const m = messages.en.newsletter.unsubscribe;
    expect((await screen.findByRole("alert")).textContent).toBe(m.failed);

    await userEvent.click(screen.getByRole("button", { name: m.tryAgain }));

    expect(await screen.findByRole("heading", { name: m.doneTitle })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

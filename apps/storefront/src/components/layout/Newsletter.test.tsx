import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { messages, renderIn } from "@/test/intl";
import { Newsletter } from "./Newsletter";

// T062, T131, FR-024, FR-038 (Adel's pick A, 24 Dec 2026): the address is checked, then saved by
// the shop; a new or a known address gets the same thank-you; while it is sent the button reads
// "Subscribing…"; the shop out of reach, too many sign-ups or an address the shop refuses each say
// so, and the address stays to try again.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

async function subscribe(locale: Locale, email: string) {
  renderIn(locale, <Newsletter line="New pieces and fabrics, once a month." />);
  const m = messages[locale].newsletter;
  const input = screen.getByLabelText(m.email);
  if (email !== "") await userEvent.type(input, email);
  await userEvent.click(screen.getByRole("button", { name: m.subscribe }));
  return { m, input };
}

describe("Newsletter", () => {
  it("shows its line and heading", () => {
    renderIn("en", <Newsletter line="New pieces and fabrics, once a month." />);
    expect(screen.getByRole("heading", { name: "Newsletter" })).toBeTruthy();
    expect(screen.getByText("New pieces and fabrics, once a month.")).toBeTruthy();
  });

  it.each(["en", "ar"] as const)(
    "asks for an address when empty, sending nothing (%s)",
    async (locale) => {
      const { m, input } = await subscribe(locale, "   ");
      expect(screen.getByRole("alert").textContent).toBe(m.empty);
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each(["en", "ar"] as const)(
    "explains an invalid address, sending nothing (%s)",
    async (locale) => {
      const { m } = await subscribe(locale, "name@example");
      expect(screen.getByRole("alert").textContent).toBe(m.invalid);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each(["en", "ar"] as const)(
    "sends the trimmed address in the page's language and thanks (%s)",
    async (locale) => {
      fetchMock.mockImplementation(() => reply(200, {}));
      const { m } = await subscribe(locale, " name@example.com ");
      expect(fetchMock).toHaveBeenCalledOnce();
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(`/api/newsletter?locale=${locale}`);
      expect(JSON.parse(init.body as string)).toEqual({ email: "name@example.com" });
      expect((await screen.findByRole("status")).textContent).toBe(m.thanks);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("textbox")).toBeNull();
    },
  );

  it.each(["en", "ar"] as const)(
    "reads Subscribing… while it is sent, and sends once however often pressed (%s)",
    async (locale) => {
      let answer: (value: Response) => void = () => undefined;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            answer = resolve;
          }),
      );
      const { m } = await subscribe(locale, "name@example.com");
      const button = screen.getByRole("button", { name: m.busy });
      expect(button.getAttribute("aria-disabled")).toBe("true");
      await userEvent.click(button);
      expect(fetchMock).toHaveBeenCalledOnce();
      await act(async () => {
        answer(Response.json({}));
        await Promise.resolve();
      });
      expect((await screen.findByRole("status")).textContent).toBe(m.thanks);
    },
  );

  it.each([
    ["en", 503, "try_again", "failed"],
    ["ar", 503, "try_again", "failed"],
    ["en", 429, "too_many", "tooMany"],
    ["ar", 429, "too_many", "tooMany"],
    ["en", 400, "email", "invalid"],
  ] as const)(
    "(%s) a %s %s answer says so, and keeps the address to try again",
    async (locale, status, error, message) => {
      fetchMock.mockImplementation(() => reply(status, { error }));
      const { m, input } = await subscribe(locale, "name@example.com");
      expect((await screen.findByRole("alert")).textContent).toBe(m[message]);
      expect((input as HTMLInputElement).value).toBe("name@example.com");
      expect(input.getAttribute("aria-invalid")).toBe(message === "invalid" ? "true" : "false");
      expect(screen.getByRole("button", { name: m.subscribe })).toBeTruthy();
    },
  );

  it("says it couldn't sign up when the shop is out of reach", async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("offline")));
    const { m } = await subscribe("en", "name@example.com");
    expect((await screen.findByRole("alert")).textContent).toBe(m.failed);
  });

  it("says it couldn't sign up when the answer has no reason", async () => {
    fetchMock.mockImplementation(() => reply(502, {}));
    const { m } = await subscribe("en", "name@example.com");
    expect((await screen.findByRole("alert")).textContent).toBe(m.failed);
  });
});

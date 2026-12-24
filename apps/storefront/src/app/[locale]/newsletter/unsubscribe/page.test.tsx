import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIn } from "@/test/intl";
import UnsubscribePage, { generateMetadata } from "./page";

// T136, FR-039, contracts/routes.md /newsletter/unsubscribe?e=…&k=…: private, and the page sends
// the link's address and key from the browser.
const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});
const props = (locale: string, search: Record<string, string | string[]> = {}) => ({
  params: Promise.resolve({ locale }),
  searchParams: Promise.resolve(search),
});

describe("the unsubscribe page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("ar"))).toMatchObject({
      title: "النشرة البريدية",
      robots: { index: false },
    });
  });

  it("sends the link's address and key", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json({})));
    renderIn("en", await UnsubscribePage(props("en", { e: "mona@example.com", k: "k3y" })));
    await act(() => Promise.resolve());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/newsletter/unsubscribe?locale=en");
    expect(JSON.parse(init.body as string)).toEqual({ email: "mona@example.com", key: "k3y" });
    expect(await screen.findByRole("heading", { name: "You're unsubscribed" })).toBeTruthy();
  });

  it.each([
    ["without its key", { e: "mona@example.com" }],
    ["without its address", { k: "k3y" }],
  ])("says a link cut %s doesn't work, sending nothing", async (_, search) => {
    renderIn("en", await UnsubscribePage(props("en", search)));
    expect(screen.getByRole("heading", { name: "This link doesn't work" })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { drawPage, pageProps, useTestShop } from "@/test/shop-page";
import BagPage, { generateMetadata } from "./page";

// T017, contracts/routes.md /bag: drawn from the bag cookie with the bag check's prices; the empty
// bag without one; the shop out of reach; a change of quantity and the last piece removed.
const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === "casamia_bag" && cookie.value !== undefined ? { value: cookie.value } : undefined,
    }),
}));

const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
useTestShop();
beforeEach(() => {
  cookie.value = "cart_01";
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

const called = () =>
  fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? "GET"} ${url as string}`);
/** Presses a button and lets the bag's route answer. */
const press = async (name: string, within_: HTMLElement = document.body) => {
  await act(async () => {
    fireEvent.click(within(within_).getByRole("button", { name }));
    await Promise.resolve();
  });
};
const rows = () =>
  [...document.querySelectorAll("dl > div")].map((row) =>
    [...row.children].map((cell) => cell.textContent),
  );
const chair = testLine({
  id: "cali_2",
  title: "Atlas chair",
  handle: "atlas-chair",
  quantity: 2,
  unitPrice: 950,
  lineTotal: 1_900,
});
const twoLines = testBag({ lines: [testLine(), chair] });

describe("the bag page", () => {
  it.each([
    ["en", "Your bag", "3 pieces", ["Pieces (3)", "EGP 69,900"], ["Total", "EGP 69,900"]],
    ["ar", "حقيبتك", "3 قطع", ["القطع (3)", "69,900 ج.م"], ["الإجمالي", "69,900 ج.م"]],
  ] as const)(
    "shows the pieces and the totals of the bag check (%s)",
    async (locale, title, count, pieces, total) => {
      fetchMock.mockImplementation(() => reply(200, twoLines));
      await drawPage(locale, BagPage(pageProps(locale)));
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
      expect(screen.getByText(count)).toBeTruthy();
      expect(screen.getAllByRole("listitem")).toHaveLength(2);
      expect(rows()).toContainEqual(pieces);
      expect(rows()).toContainEqual(total);
      expect(called()).toEqual(["POST http://localhost:9000/store/carts/cart_01/check"]);
      expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("x-medusa-locale")).toBe(
        locale === "ar" ? "ar-EG" : "en-US",
      );
    },
  );

  it("shows the empty bag without asking the shop when there is no bag", async () => {
    cookie.value = undefined;
    await drawPage("en", BagPage(pageProps("en")));
    expect(screen.getByRole("heading", { level: 1, name: "Your bag" })).toBeTruthy();
    expect(screen.getByText("Your bag is empty.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Explore the shop" }).getAttribute("href")).toBe(
      "/en/shop",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the empty bag when the bag is gone", async () => {
    fetchMock.mockImplementation(() => reply(404, { code: "no_bag", message: "gone" }));
    await drawPage("ar", BagPage(pageProps("ar")));
    expect(screen.getByText("حقيبتك فارغة.")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it.each([
    ["is down", () => Promise.reject(new TypeError("fetch failed"))],
    ["fails", () => reply(500, { message: "boom" })],
  ])("says the bag can't be shown and offers to try again when the shop %s", async (_, answer) => {
    fetchMock.mockImplementation(answer);
    await drawPage("en", BagPage(pageProps("en")));
    expect(screen.getByText("The bag can't be shown right now.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Try again" }).getAttribute("href")).toBe("/en/bag");
    expect(screen.queryByText("Your bag is empty.")).toBeNull();
  });

  it("changes a quantity and shows the bag the shop answers", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    const after = testBag({ lines: [testLine({ quantity: 2, lineTotal: 136_000 }), chair] });
    fetchMock.mockImplementationOnce(() => reply(200, after));
    await press("One more Nile sofa");
    await waitFor(() => {
      expect(rows()).toContainEqual(["Pieces (4)", "EGP 137,900"]);
    });
    expect(screen.getByText("4 pieces")).toBeTruthy();
    expect(called()[1]).toBe("PATCH /api/bag/lines/cali_sofa?locale=en");
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string)).toEqual({ quantity: 2 });
  });

  it("says what went wrong under the title and keeps the bag", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    fetchMock.mockImplementationOnce(() => reply(409, { error: "quantity" }));
    await press("One more Atlas chair");
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Choose a quantity from 1 to 99.");
    });
    expect(rows()).toContainEqual(["Pieces (3)", "EGP 69,900"]);
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await press("One less Atlas chair");
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("");
    });
  });

  it("shows the empty bag once the last piece is removed", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, testBag()));
    await drawPage("en", BagPage(pageProps("en")));
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    await press("Remove Nile sofa", screen.getByRole("listitem"));
    await waitFor(() => {
      expect(screen.getByText("Your bag is empty.")).toBeTruthy();
    });
    expect(called()[1]).toBe("DELETE /api/bag/lines/cali_sofa?locale=en");
  });

  it.each([
    ["en", "Your bag"],
    ["ar", "حقيبتك"],
  ] as const)("is titled and kept out of search engines (%s)", async (locale, title) => {
    expect(await generateMetadata(pageProps(locale))).toEqual({
      title,
      robots: { index: false },
    });
  });
});

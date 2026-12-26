import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAUSE_MS } from "@/components/bag/useQuantity";
import { besideContent } from "@/test/categories";
import { openBag, testBag, testLine } from "@/test/bag";
import { renderIn, testRouter } from "@/test/intl";
import { drawPage, pageProps, useTestShop } from "@/test/shop-page";
import BagPage, { generateMetadata } from "./page";

// T017, contracts/routes.md /bag: drawn from the bag cookie with the bag check's prices; the empty
// bag without one; the shop out of reach; a change of quantity and the last piece removed.
// T024 (feature 004; docs/homepage-design.md "Paying online", question 2 A): while a payment is open,
// the note, and the bag locked until it is let go of.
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
  vi.stubGlobal("fetch", besideContent(fetchMock));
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
/** Waits out the pause after the presses, after which their change goes to the shop. */
const pause = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, PAUSE_MS + 50);
      }),
  );
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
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

  it("signed in, reads the bag again when Bag (n) counts otherwise: it changed on another device", async () => {
    document.cookie = "casamia_signed_in=1";
    document.cookie = "casamia_bag_n=1";
    fetchMock.mockImplementation(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    await act(() => Promise.resolve());
    expect(called()).toEqual([
      "POST http://localhost:9000/store/carts/cart_01/check",
      "GET /api/bag?locale=en",
    ]);
    fetchMock.mockClear();
    document.cookie = "casamia_bag_n=3";
    await drawPage("en", BagPage(pageProps("en")));
    await act(() => Promise.resolve());
    expect(called()).toEqual(["POST http://localhost:9000/store/carts/cart_01/check"]);
    document.cookie = "casamia_signed_in=; max-age=0";
    document.cookie = "casamia_bag_n=; max-age=0";
  });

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

  it("applies a code in the summary and shows its discount, then takes it off (US5)", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    const withCode = testBag({
      lines: [testLine(), chair],
      code: "SHOWROOM10",
      coupon: { code: "SHOWROOM10", discount: 6_990 },
      total: 62_910,
    });
    fetchMock.mockImplementationOnce(() => reply(200, withCode));
    fireEvent.change(screen.getByRole("textbox", { name: "Code" }), {
      target: { value: "showroom10" },
    });
    await press("Apply");
    await waitFor(() => {
      expect(rows()).toContainEqual(["Code SHOWROOM10", "− EGP 6,990"]);
    });
    expect(rows()).toContainEqual(["Total", "EGP 62,910"]);
    expect(called()[1]).toBe("POST /api/bag/coupon?locale=en");
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string)).toEqual({
      code: "showroom10",
    });
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await press("Remove the code SHOWROOM10");
    await waitFor(() => {
      expect(rows()).toContainEqual(["Total", "EGP 69,900"]);
    });
    expect(called()[2]).toBe("DELETE /api/bag/coupon?locale=en");
  });

  it("leaves the bag as it was when a code is refused, and says why under the field", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    fetchMock.mockImplementationOnce(() => reply(400, { error: "ended" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Code" }), { target: { value: "OLD" } });
    await press("Apply");
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("This code has ended.");
    });
    expect(rows()).toContainEqual(["Total", "EGP 69,900"]);
    expect(called()).toHaveLength(2);
  });

  it("says what went wrong under the title and shows the bag as the shop has it", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    // Another tab took the chair to 3: the refusal reads the bag again and shows the shop's 3.
    const elsewhere = testBag({
      lines: [testLine(), { ...chair, quantity: 3, lineTotal: 2_850 }],
    });
    fetchMock
      .mockImplementationOnce(() => reply(409, { error: "quantity" }))
      .mockImplementationOnce(() => reply(200, elsewhere));
    await press("One more Atlas chair");
    await pause();
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Choose a quantity from 1 to 99.");
      expect(rows()).toContainEqual(["Pieces (4)", "EGP 70,850"]);
    });
    expect(box("Quantity of Atlas chair").value).toBe("3");
    expect(called().slice(1)).toEqual([
      "PATCH /api/bag/lines/cali_2?locale=en",
      "GET /api/bag?locale=en",
    ]);
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await press("One less Atlas chair");
    await pause();
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("");
    });
  });

  it("keeps the numbers it last had when the shop cannot be reached", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("fetch failed")));
    await press("One more Atlas chair");
    await pause();
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(
        "We couldn't reach the shop. Please try again.",
      );
      expect(box("Quantity of Atlas chair").value).toBe("2");
    });
    expect(called().slice(1)).toEqual(["PATCH /api/bag/lines/cali_2?locale=en"]);
  });

  it("sends changes one after another, so the last answer shown is the shop's latest (review finding 5)", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    const first = Promise.withResolvers<Response>();
    const sofaTwo = testBag({ lines: [testLine({ quantity: 2, lineTotal: 136_000 }), chair] });
    const both = testBag({
      lines: [
        testLine({ quantity: 2, lineTotal: 136_000 }),
        { ...chair, quantity: 3, lineTotal: 2_850 },
      ],
    });
    fetchMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => reply(200, both));
    await press("One more Nile sofa");
    await press("One more Atlas chair");
    await pause();
    // The chair's change waits for the sofa's answer.
    expect(called().slice(1)).toEqual(["PATCH /api/bag/lines/cali_sofa?locale=en"]);
    await act(async () => {
      first.resolve(Response.json(sofaTwo));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(rows()).toContainEqual(["Pieces (5)", "EGP 138,850"]);
    });
    expect(called().slice(1)).toEqual([
      "PATCH /api/bag/lines/cali_sofa?locale=en",
      "PATCH /api/bag/lines/cali_2?locale=en",
    ]);
  });

  it("reads the bag again each time its tab is shown (review finding 5)", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, twoLines));
    await drawPage("en", BagPage(pageProps("en")));
    const seen = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(called()).toHaveLength(1);
    // Shown while the shop is out of reach: the bag stays as it was.
    seen.mockReturnValue("visible");
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("fetch failed")));
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(called()).toHaveLength(2);
    });
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    // Meanwhile another tab emptied the bag.
    fetchMock.mockImplementationOnce(() => reply(200, testBag({ lines: [] })));
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(screen.getByText("Your bag is empty.")).toBeTruthy();
    });
    expect(called().slice(1)).toEqual(["GET /api/bag?locale=en", "GET /api/bag?locale=en"]);
  });

  describe("while a payment is open (feature 004)", () => {
    const locked = (field: HTMLElement) => field.closest("fieldset:disabled") !== null;

    it("says until when the bag is kept, and locks its pieces and code", async () => {
      fetchMock.mockImplementation(() => reply(200, openBag()));
      await drawPage("ar", BagPage(pageProps("ar")));
      expect(
        screen.getByText("دفعتك مفتوحة على صفحة Paymob. حقيبتك محفوظة كما هي حتى 14:32."),
      ).toBeTruthy();
      expect(screen.getByText("لا يمكن تغيير الحقيبة ما دامت دفعتك مفتوحة.")).toBeTruthy();
      for (const button of screen.getAllByRole("button")) {
        const name = button.textContent;
        if (name === "الدفع عند الاستلام بدلًا من ذلك") expect(locked(button)).toBe(false);
        else expect(locked(button)).toBe(true);
      }
    });

    it("lets go of the payment: the bag back, free to change", async () => {
      fetchMock.mockImplementationOnce(() => reply(200, openBag()));
      await drawPage("en", BagPage(pageProps("en")));
      fetchMock.mockImplementationOnce(() => reply(200, testBag()));
      await press("Pay on delivery instead");
      await waitFor(() => {
        expect(screen.queryByText(/Your payment is open/)).toBeNull();
      });
      expect(
        screen.queryByText("While your payment is open, the bag can't be changed."),
      ).toBeNull();
      expect(locked(screen.getByRole("button", { name: "One more Nile sofa" }))).toBe(false);
      expect(called()[1]).toBe("POST /api/checkout/payment/release?locale=en");
    });

    it("goes to the order when the payment went through after all, and says when it couldn't", async () => {
      fetchMock.mockImplementationOnce(() => reply(200, openBag()));
      const push = vi.fn();
      renderIn("en", await BagPage(pageProps("en")), "/en/bag", testRouter(push));
      fetchMock.mockImplementationOnce(() =>
        reply(200, { state: "placed", address: "/en/orders/o_1/k_1?placed=1" }),
      );
      await press("Pay on delivery instead");
      await waitFor(() => {
        expect(push).toHaveBeenCalledWith("/en/orders/o_1/k_1?placed=1");
      });
      fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
      await press("Pay on delivery instead");
      expect(await screen.findByText("We couldn't reach the shop. Please try again.")).toBeTruthy();
      expect(screen.getByText(/Your payment is open/)).toBeTruthy();
      // The bag gone meanwhile: read again, it shows the empty bag.
      fetchMock
        .mockImplementationOnce(() => reply(404, { error: "no_bag" }))
        .mockImplementationOnce(() => reply(200, testBag({ lines: [], count: 0 })));
      await press("Pay on delivery instead");
      await waitFor(() => {
        expect(screen.queryByText(/Your payment is open/)).toBeNull();
      });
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

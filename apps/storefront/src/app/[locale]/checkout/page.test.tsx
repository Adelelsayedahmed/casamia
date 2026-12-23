import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { messages, renderIn, testRouter } from "@/test/intl";
import { testFees } from "@/test/order";
import { pageProps, useTestShop } from "@/test/shop-page";
import type { BagView } from "@/lib/bag/schema";
import type { Details } from "@/lib/checkout/details";
import type { Locale } from "@/i18n/locales";
import CheckoutPage, { generateMetadata } from "./page";

// T048, contracts/routes.md /checkout: the bag with the governorates' fees; an empty bag goes to
// /bag; the fee from the governorate picked; the fields checked before placing; one order placed
// with the total shown, then its page; a changed total or a refusal said.
const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === "casamia_bag" && cookie.value !== undefined ? { value: cookie.value } : undefined,
    }),
}));

type Answer = { status: number; body: unknown };
const routes = new Map<string, Answer | (() => Promise<Answer>)>();
const fetchMock = vi.fn<typeof fetch>((input) => {
  const url = input as string;
  const route = [...routes.keys()].find((start) => url.includes(start));
  const found = route === undefined ? { status: 500, body: {} } : routes.get(route);
  const answer = typeof found === "function" ? found() : Promise.resolve(found as Answer);
  return answer.then(({ status, body }) => Response.json(body, { status }));
});
const sentTo = (route: string) =>
  fetchMock.mock.calls
    .filter(([url]) => (url as string).includes(route))
    .map(([, init]) => JSON.parse((init?.body as string | undefined) ?? "null") as unknown);

useTestShop();
beforeEach(() => {
  cookie.value = "cart_01";
  routes.clear();
  routes.set("/store/delivery-fees", { status: 200, body: { fees: testFees() } });
  routes.set("/store/carts/cart_01/check", { status: 200, body: testBag() });
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  fetchMock.mockClear();
});

const alexandria = testBag({
  delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: null },
  total: 69_500,
  vat: 8_535,
});
const rows = () =>
  [...document.querySelectorAll("dl > div")].map((row) =>
    [...row.children].map((cell) => cell.textContent),
  );
const redirectOf = (error: unknown) =>
  error instanceof Error && "digest" in error ? String(error.digest).split(";")[2] : null;

async function open(locale: Locale = "en") {
  const push = vi.fn();
  renderIn(locale, await CheckoutPage(pageProps(locale)), `/${locale}/checkout`, testRouter(push));
  return { push, user: userEvent.setup() };
}

/** Types Mona's details; the governorate picked saves them and sets its fee. */
async function fill(user: ReturnType<typeof userEvent.setup>, bag: BagView = alexandria) {
  routes.set("/api/checkout/details", { status: 200, body: bag });
  const m = messages.en.checkout;
  await user.type(screen.getByLabelText(m.name), "Mona Hassan");
  await user.type(screen.getByLabelText(m.mobile), "010 1234 5678");
  await user.clear(screen.getByLabelText(m.email));
  await user.type(screen.getByLabelText(m.email), "mona@example.com");
  await user.type(screen.getByLabelText(m.city), "Smouha");
  await user.type(screen.getByLabelText(m.street), "Fawzy Moaz Street");
  await user.type(screen.getByLabelText(m.building), "12");
  await user.selectOptions(screen.getByLabelText(m.governorate), "eg-alx");
  await waitFor(() => {
    expect(rows().at(-1)).toEqual(["Total", `EGP ${bag.total.toLocaleString("en")}`]);
  });
}

const press = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Place order" }));

describe("the checkout page", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(pageProps("ar"))).toMatchObject({
      title: "إتمام الطلب",
      robots: { index: false },
    });
  });

  it.each([
    ["without a bag", () => (cookie.value = undefined)],
    [
      "with an empty bag",
      () => routes.set("/store/carts/cart_01/check", { status: 200, body: testBag({ lines: [] }) }),
    ],
    [
      "with a piece that can no longer be ordered",
      () =>
        routes.set("/store/carts/cart_01/check", {
          status: 200,
          body: testBag({ lines: [testLine({ unavailable: "sold_out" })] }),
        }),
    ],
    [
      "when the bag is gone",
      () => routes.set("/store/carts/cart_01/check", { status: 404, body: { code: "no_bag" } }),
    ],
    [
      "when the fees can't be read",
      () => routes.set("/store/delivery-fees", { status: 500, body: {} }),
    ],
  ])("goes to the bag %s", async (_, arrange) => {
    arrange();
    const error = await CheckoutPage(pageProps("ar")).catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/ar/bag");
  });

  it("sends the sofa to Alexandria: the fee once, 69,500 with its VAT, then its order page", async () => {
    const { push, user } = await open();
    expect(screen.getByRole("link", { name: "Back to bag" }).getAttribute("href")).toBe("/en/bag");
    expect(rows()[1]).toEqual(["Delivery", "—"]);
    await fill(user);
    expect(
      screen.getByText("Delivery to Alexandria: EGP 1,500, once for the whole order."),
    ).toBeTruthy();
    expect(rows()).toEqual([
      ["Pieces (1)", "EGP 68,000"],
      ["Delivery", "EGP 1,500"],
      ["Total", "EGP 69,500"],
    ]);
    expect(screen.getByText("Includes EGP 8,535 VAT (14%)")).toBeTruthy();

    routes.set("/api/checkout/place", {
      status: 200,
      body: { address: "/en/orders/o_1/k_1?placed=1" },
    });
    await press(user);
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/en/orders/o_1/k_1?placed=1");
    });
    expect(sentTo("/api/checkout/details").at(-1)).toEqual({
      name: "Mona Hassan",
      mobile: "+201012345678",
      email: "mona@example.com",
      governorate: "eg-alx",
      city: "Smouha",
      street: "Fawzy Moaz Street",
      building: "12",
      floor: "",
      apartment: "",
      landmark: "",
    });
    expect(sentTo("/api/checkout/place")).toEqual([{ expectedTotal: 69_500 }]);
  });

  it("explains every field to fix under it, puts focus on the first, and sends nothing", async () => {
    const { user } = await open();
    const m = messages.en.checkout;
    await user.type(screen.getByLabelText(m.mobile), "013 1234");
    await press(user);
    for (const message of Object.values(m.errors).filter((text) => text !== m.errors.long)) {
      expect(screen.getByText(message)).toBeTruthy();
    }
    expect(document.activeElement).toBe(screen.getByLabelText(m.name));
    expect(sentTo("/api/checkout")).toEqual([]);
  });

  it("takes a mobile from the UAE", async () => {
    const { user } = await open();
    await user.selectOptions(
      screen.getByRole("combobox", { name: messages.en.booking.country }),
      "AE",
    );
    await fill(user);
    await user.clear(screen.getByLabelText("Mobile"));
    await user.type(screen.getByLabelText("Mobile"), "50 123 4567");
    routes.set("/api/checkout/place", {
      status: 200,
      body: { address: "/en/orders/o/k?placed=1" },
    });
    await press(user);
    await waitFor(() => {
      expect(sentTo("/api/checkout/place")).toHaveLength(1);
    });
    expect((sentTo("/api/checkout/details").at(-1) as { mobile: string }).mobile).toBe(
      "+971501234567",
    );
  });

  it("refuses a Saudi number of a length Saudi Arabia doesn't use, and places nothing on Enter", async () => {
    const { user } = await open();
    await user.selectOptions(
      screen.getByRole("combobox", { name: messages.en.booking.country }),
      "SA",
    );
    await fill(user);
    await user.clear(screen.getByLabelText("Mobile"));
    await user.type(screen.getByLabelText("Mobile"), "512345{Enter}");
    expect(sentTo("/api/checkout/place")).toEqual([]);
    await press(user);
    expect(await screen.findByText("Please enter a valid mobile number.")).toBeTruthy();
    expect(sentTo("/api/checkout/place")).toEqual([]);
  });

  it("sends the governorates one after another, and shows the latest one's fee", async () => {
    const { user } = await open();
    let slow: (answer: Answer) => void = () => undefined;
    routes.set("/api/checkout/details", () => new Promise<Answer>((resolve) => (slow = resolve)));
    await user.selectOptions(screen.getByLabelText("Governorate"), "eg-alx");
    const giza = testBag({ delivery: { governorate: "eg-gz", fee: 0, waivedBy: null } });
    routes.set("/api/checkout/details", { status: 200, body: giza });
    await user.selectOptions(screen.getByLabelText("Governorate"), "eg-gz");
    // Giza waits for Alexandria's answer: sent at once, Alexandria could reach the bag last.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(sentTo("/api/checkout/details").map((sent) => (sent as Details).governorate)).toEqual([
      "eg-alx",
    ]);
    await act(async () => {
      slow({ status: 200, body: alexandria });
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(rows()[1]).toEqual(["Delivery", "Free"]);
    });
    expect(sentTo("/api/checkout/details").map((sent) => (sent as Details).governorate)).toEqual([
      "eg-alx",
      "eg-gz",
    ]);
    // An answer that is not a bag leaves the bag as it was.
    routes.set("/api/checkout/details", { status: 503, body: { error: "try_again" } });
    await user.selectOptions(screen.getByLabelText("Governorate"), "eg-alx");
    expect(rows()[1]).toEqual(["Delivery", "Free"]);
  });

  it("applies a code after the details saved before it, with the fee an offer waived (US5)", async () => {
    const { user } = await open();
    let slow: (answer: Answer) => void = () => undefined;
    routes.set("/api/checkout/details", () => new Promise<Answer>((resolve) => (slow = resolve)));
    await user.selectOptions(screen.getByLabelText("Governorate"), "eg-alx");
    const both = testBag({
      code: "SHOWROOM10",
      coupon: { code: "SHOWROOM10", discount: 6_800 },
      delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: "OFFER-1" },
      total: 61_200,
      vat: 7_516,
    });
    routes.set("/api/bag/coupon", { status: 200, body: both });
    await user.type(screen.getByRole("textbox", { name: "Code" }), "SHOWROOM10");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    // The code waits for the governorate's answer.
    expect(sentTo("/api/bag/coupon")).toEqual([]);
    await act(async () => {
      slow({ status: 200, body: alexandria });
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(rows()).toEqual([
        ["Pieces (1)", "EGP 68,000"],
        ["Code SHOWROOM10", "− EGP 6,800"],
        ["Delivery", "EGP 1,500 Free"],
        ["Total", "EGP 61,200"],
      ]);
    });
    expect(sentTo("/api/bag/coupon")).toEqual([{ code: "SHOWROOM10" }]);
    expect(screen.getByText("SHOWROOM10", { selector: "bdi" })).toBeTruthy();
    // Taken off: the bag the shop answers.
    routes.set("/api/bag/coupon", { status: 200, body: alexandria });
    await user.click(screen.getByRole("button", { name: "Remove the code SHOWROOM10" }));
    await waitFor(() => {
      expect(rows()[1]).toEqual(["Delivery", "EGP 1,500"]);
    });
    // A refusal leaves the bag as it was.
    routes.set("/api/bag/coupon", { status: 400, body: { error: "unknown" } });
    await user.type(screen.getByRole("textbox", { name: "Code" }), "NOPE");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "This code isn't valid. Please check it and try again.",
      );
    });
    expect(rows()[2]).toEqual(["Total", "EGP 69,500"]);
  });

  it("holds Place order for a governorate without a fee", async () => {
    const { user } = await open();
    routes.set("/api/checkout/details", { status: 200, body: testBag() });
    await user.selectOptions(screen.getByLabelText("Governorate"), "eg-lx");
    expect(screen.queryByRole("button", { name: "Place order" })).toBeNull();
    expect(screen.getByRole("link", { name: "Order on WhatsApp" })).toBeTruthy();
  });

  it("names the piece whose price changed before placing, and shows the new total", async () => {
    const { user } = await open();
    await fill(user);
    const now = testBag({
      lines: [testLine({ unitPrice: 69_000, lineTotal: 69_000 })],
      delivery: alexandria.delivery,
      total: 70_500,
      vat: 8_658,
    });
    routes.set("/api/checkout/place", { status: 409, body: { error: "changed", bag: now } });
    await press(user);
    expect(
      await screen.findByText(
        "The total has changed since you opened checkout: the Nile sofa is now EGP 69,000. Please check the order and place it again.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("The price has changed. It was EGP 68,000.")).toBeTruthy();
    expect(rows()[2]).toEqual(["Total", "EGP 70,500"]);
  });

  // Review of PR #34, finding 6: the check that saved the details took the code off and said why;
  // placing then finds the total changed, and both are said.
  it("keeps saying why a code was taken off when placing finds the total changed", async () => {
    const withCode = testBag({
      code: "ONCE",
      coupon: { code: "ONCE", discount: 500 },
      delivery: alexandria.delivery,
      total: 69_000,
      vat: 8_474,
    });
    routes.set("/store/carts/cart_01/check", { status: 200, body: withCode });
    const { user } = await open();
    await fill(user, withCode);
    const lost = testBag({ delivery: alexandria.delivery, total: 69_500, vat: 8_535 });
    routes.set("/api/checkout/details", {
      status: 200,
      body: { ...lost, codeRemoved: { code: "ONCE", reason: "used_up", minOrder: null } },
    });
    routes.set("/api/checkout/place", { status: 409, body: { error: "changed", bag: lost } });
    await press(user);
    expect(
      await screen.findByText(
        "The total has changed since you opened checkout. Please check the order and place it again.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText("Code ONCE was removed: it has reached its limit of uses."),
    ).toBeTruthy();
    expect(rows().at(-1)).toEqual(["Total", "EGP 69,500"]);
  });

  it("says the total changed without naming a piece when none or several changed", async () => {
    const { user } = await open();
    await fill(user);
    routes.set("/api/checkout/place", { status: 409, body: { error: "changed" } });
    await press(user);
    expect(
      await screen.findByText(
        "The total has changed since you opened checkout. Please check the order and place it again.",
      ),
    ).toBeTruthy();
  });

  it("shows the fields the shop asks to fix", async () => {
    const { user } = await open();
    await fill(user);
    routes.set("/api/checkout/place", {
      status: 400,
      body: { error: "details", fields: ["building", "email"] },
    });
    await press(user);
    expect(await screen.findByText("Please enter the building.")).toBeTruthy();
    expect(
      screen.getByText("Please enter a valid email address, like name@example.com."),
    ).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Email"));
  });

  it.each([
    [
      "no_delivery",
      "Delivery to this governorate can't be booked online now. Please choose another or message us on WhatsApp.",
    ],
    [
      "too_many",
      "Too many orders were placed from your connection just now. Please try again later or message us on WhatsApp.",
    ],
    ["try_again", "We couldn't place your order. Your details are still here; please try again."],
  ])("says why it was not placed: %s", async (code, text) => {
    const { user } = await open();
    await fill(user);
    routes.set("/api/checkout/place", { status: 409, body: { error: code } });
    await press(user);
    expect((await screen.findByRole("alert")).textContent).toBe(text);
    expect(screen.getByLabelText<HTMLInputElement>("Street").value).toBe("Fawzy Moaz Street");
  });

  it.each(["unavailable", "no_bag"])("goes back to the bag when placing says %s", async (code) => {
    const { push, user } = await open();
    await fill(user);
    routes.set("/api/checkout/place", { status: 409, body: { error: code } });
    await press(user);
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/en/bag");
    });
  });

  it("goes back to the bag when it is gone, and says so when the details can't be saved", async () => {
    const { push, user } = await open();
    await fill(user);
    routes.set("/api/checkout/details", { status: 503, body: { error: "try_again" } });
    await press(user);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "We couldn't place your order. Your details are still here; please try again.",
    );
    routes.set("/api/checkout/details", { status: 404, body: { error: "no_bag" } });
    await press(user);
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/en/bag");
    });
    expect(sentTo("/api/checkout/place")).toEqual([]);
  });

  it("fills in what the bag saved, in Arabic on an Arabic page", async () => {
    routes.set("/store/carts/cart_01/check", {
      status: 200,
      body: {
        ...alexandria,
        email: "mona@example.com",
        address: {
          governorate: "eg-alx",
          city: "سموحة",
          street: "شارع فوزي معاذ",
          building: "12",
          floor: null,
          apartment: null,
          landmark: null,
        },
      },
    });
    await open("ar");
    const m = messages.ar.checkout;
    expect(screen.getByRole("heading", { level: 1, name: m.title })).toBeTruthy();
    expect(screen.getByLabelText<HTMLSelectElement>(m.governorate).value).toBe("eg-alx");
    expect(screen.getByLabelText<HTMLInputElement>(m.city).value).toBe("سموحة");
    expect(screen.getByLabelText<HTMLInputElement>(m.email).value).toBe("mona@example.com");
    expect(
      screen.getByText("التوصيل إلى الإسكندرية: 1,500 ج.م، مرة واحدة للطلب كله."),
    ).toBeTruthy();
    expect(rows()[2]).toEqual(["الإجمالي", "69,500 ج.م"]);
  });
});

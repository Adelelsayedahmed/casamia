import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { besideContent } from "@/test/categories";
import { medusaAddress, testAddress } from "@/test/account";
import { onlineBag, openBag, testBag, testLine } from "@/test/bag";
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
// T023, T024 (feature 004; docs/homepage-design.md "Paying online", questions 1, 2 and 4 A): "Pay
// online" first and picked, placing goes to Paymob's page; paying online off or a payment that
// didn't go through is said at the top, cash on delivery picked; a payment open locks the bag until
// it is let go of.
const cookie = vi.hoisted(() => ({
  value: undefined as string | undefined,
  session: undefined as string | undefined,
}));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => {
        const value = { casamia_bag: cookie.value, casamia_session: cookie.session }[name];
        return value === undefined ? undefined : { value };
      },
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
  cookie.session = undefined;
  routes.clear();
  routes.set("/store/delivery-fees", { status: 200, body: { fees: testFees() } });
  routes.set("/store/carts/cart_01/check", { status: 200, body: testBag() });
  vi.stubGlobal("fetch", besideContent(fetchMock));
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

async function open(locale: Locale = "en", search: Record<string, string> = {}) {
  const push = vi.fn();
  renderIn(
    locale,
    await CheckoutPage(pageProps(locale, "", search)),
    `/${locale}/checkout`,
    testRouter(push),
  );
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

  // Feature 006 T076: the shop placed it, but its answer never came back.
  it.each([
    ["the answer to placing is lost", "/api/checkout/place", 503, "try_again"],
    [
      "it is pressed again, and the bag takes no more details",
      "/api/checkout/details",
      409,
      "ordered",
    ],
    ["it is pressed again, and the bag is no longer one", "/api/checkout/details", 404, "no_bag"],
  ])("opens the order's page when %s", async (_, route, status, error) => {
    const { push, user } = await open();
    await fill(user);
    routes.set(route, { status, body: { error } });
    routes.set("/api/checkout/payment?", {
      status: 200,
      body: { state: "placed", address: "/en/orders/o_1/k_1?placed=1" },
    });
    await press(user);
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/en/orders/o_1/k_1?placed=1");
    });
    expect(push).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe("");
  });

  describe("paying online (feature 004)", () => {
    const paymobUrl = "https://accept.paymob.com/unifiedcheckout/?publicKey=pk&clientSecret=cs";
    const onlineAlexandria = onlineBag({
      delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: null },
      total: 69_500,
      vat: 8_535,
    });
    const locked = (field: HTMLElement) => field.closest("fieldset:disabled") !== null;
    const cashRadio = () =>
      screen.getByRole<HTMLInputElement>("radio", { name: /Cash on delivery/ });
    beforeEach(() => {
      routes.set("/store/carts/cart_01/check", { status: 200, body: onlineBag() });
    });

    it("offers paying online first, and places to pay on Paymob's page", async () => {
      const { push, user } = await open();
      expect(screen.getByRole<HTMLInputElement>("radio", { name: /Pay online/ }).checked).toBe(
        true,
      );
      await fill(user, onlineAlexandria);
      routes.set("/api/checkout/place", { status: 200, body: { paymobUrl } });
      await user.click(screen.getByRole("button", { name: "Place order and pay" }));
      await waitFor(() => {
        expect(push).toHaveBeenCalledWith(paymobUrl);
      });
      expect(sentTo("/api/checkout/place")).toEqual([{ expectedTotal: 69_500, payment: "online" }]);
    });

    it("places to pay on delivery once cash is picked", async () => {
      const { push, user } = await open();
      await fill(user, onlineAlexandria);
      await user.click(cashRadio());
      routes.set("/api/checkout/place", {
        status: 200,
        body: { address: "/en/orders/o_1/k_1?placed=1" },
      });
      await press(user);
      await waitFor(() => {
        expect(push).toHaveBeenCalledWith("/en/orders/o_1/k_1?placed=1");
      });
      expect(sentTo("/api/checkout/place")).toEqual([{ expectedTotal: 69_500 }]);
    });

    it("says paying online is off, and picks cash on delivery", async () => {
      const { user } = await open();
      await fill(user, onlineAlexandria);
      routes.set("/api/checkout/place", { status: 503, body: { error: "online_unavailable" } });
      await user.click(screen.getByRole("button", { name: "Place order and pay" }));
      expect(
        await screen.findByText(
          "Paying online is not available right now. You can place your order with cash on delivery, or try again later.",
        ),
      ).toBeTruthy();
      expect(cashRadio().checked).toBe(true);
      expect(screen.getByRole("button", { name: "Place order" })).toBeTruthy();
    });

    it("says the payment didn't go through when Paymob sends the shopper back", async () => {
      await open("ar", { payment: "failed" });
      expect(
        screen.getByText(
          "لم يكتمل الدفع، فلم يُسجَّل أي طلب. حاول مرة أخرى أو اختر الدفع عند الاستلام.",
        ),
      ).toBeTruthy();
      expect(screen.getByRole("button", { name: "تأكيد الطلب والدفع" })).toBeTruthy();
    });

    it("gives a guest back the name and mobile the bag saved, its country too (FR-005)", async () => {
      routes.set("/store/carts/cart_01/check", {
        status: 200,
        body: { ...alexandria, name: "Mona Hassan", mobile: "+971501234567" },
      });
      await open("en", { payment: "failed" });
      const m = messages.en.checkout;
      expect(screen.getByLabelText<HTMLInputElement>(m.name).value).toBe("Mona Hassan");
      expect(
        screen.getByRole<HTMLSelectElement>("combobox", { name: messages.en.booking.country })
          .value,
      ).toBe("AE");
      expect(screen.getByLabelText<HTMLInputElement>(m.mobile).value).toBe("501234567");
    });

    it("locks the bag while a payment is open, until it is let go of", async () => {
      routes.set("/store/carts/cart_01/check", { status: 200, body: openBag() });
      const { user } = await open();
      expect(
        screen.getByText(
          "Your payment is open on Paymob's page. Your bag is kept as it is until 14:32.",
        ),
      ).toBeTruthy();
      expect(screen.getByRole("link", { name: "Return to payment" }).getAttribute("href")).toBe(
        paymobUrl,
      );
      // Inside a disabled fieldset, which browsers disable with all it holds (jsdom doesn't pass it
      // down; e2e/pay-online.spec.ts checks it in a browser).
      expect(locked(screen.getByLabelText("Street"))).toBe(true);
      expect(locked(screen.getByRole("textbox", { name: /code/i }))).toBe(true);
      expect(locked(cashRadio())).toBe(true);
      expect(screen.queryByRole("button", { name: /Place order/ })).toBeNull();
      routes.set("/api/checkout/payment/release", { status: 200, body: onlineBag() });
      await user.click(screen.getByRole("button", { name: "Pay on delivery instead" }));
      await waitFor(() => {
        expect(screen.queryByText(/Your payment is open/)).toBeNull();
      });
      expect(locked(screen.getByLabelText("Street"))).toBe(false);
      expect(cashRadio().checked).toBe(true);
      expect(screen.getByRole("button", { name: "Place order" })).toBeTruthy();
      expect(sentTo("/api/checkout/payment/release")).toHaveLength(1);
    });

    it("goes to the order when the payment went through after all, or to the bag when it is gone", async () => {
      routes.set("/store/carts/cart_01/check", { status: 200, body: openBag() });
      const { push, user } = await open();
      const instead = screen.getByRole("button", { name: "Pay on delivery instead" });
      routes.set("/api/checkout/payment/release", {
        status: 200,
        body: { state: "placed", address: "/en/orders/o_1/k_1?placed=1" },
      });
      await user.click(instead);
      await waitFor(() => {
        expect(push).toHaveBeenCalledWith("/en/orders/o_1/k_1?placed=1");
      });
      routes.set("/api/checkout/payment/release", { status: 404, body: { error: "no_bag" } });
      await user.click(instead);
      await waitFor(() => {
        expect(push).toHaveBeenCalledWith("/en/bag");
      });
      routes.set("/api/checkout/payment/release", { status: 503, body: { error: "try_again" } });
      await user.click(instead);
      expect(await screen.findByText("We couldn't reach the shop. Please try again.")).toBeTruthy();
    });

    it("shows the payment open when placing finds one", async () => {
      const { user } = await open();
      await fill(user, onlineAlexandria);
      routes.set("/api/checkout/place", {
        status: 409,
        body: { error: "payment_open", bag: openBag() },
      });
      await user.click(screen.getByRole("button", { name: "Place order and pay" }));
      expect(await screen.findByText(/Your payment is open on Paymob's page/)).toBeTruthy();
      expect(screen.queryByRole("button", { name: /Place order/ })).toBeNull();
    });

    /** The bag as it was when its payment was opened: another street, in Alexandria. */
    const heldBag = openBag({
      email: "mona@example.com",
      name: "Mona Hassan",
      mobile: "+201012345678",
      address: {
        governorate: "eg-alx",
        city: "Smouha",
        street: "The first street",
        building: "12",
        floor: null,
        apartment: null,
        landmark: null,
      },
      delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: null },
      total: 69_500,
      vat: 8_535,
    });
    const openDetails =
      "The details below are the ones you went to pay with. To change them, choose “Pay on delivery instead” first.";
    /** Checkout shows the open payment with the address it is for, and nothing can be placed. */
    async function expectHeld() {
      const note = await screen.findByText(openDetails);
      expect(document.activeElement).toBe(note.parentElement);
      const m = messages.en.checkout;
      const street = screen.getByLabelText<HTMLInputElement>(m.street);
      expect(street.value).toBe("The first street");
      expect(locked(street)).toBe(true);
      expect(screen.getByLabelText<HTMLSelectElement>(m.governorate).value).toBe("eg-alx");
      expect(rows().at(-1)).toEqual(["Total", "EGP 69,500"]);
      expect(screen.getByRole("link", { name: "Return to payment" }).getAttribute("href")).toBe(
        paymobUrl,
      );
      expect(screen.queryByRole("button", { name: /Place order/ })).toBeNull();
    }

    it.each([
      // Its answer was lost the first time, or another tab went to pay.
      ["on pressing", () => screen.getByRole("button", { name: "Place order and pay" })],
      ["on picking a governorate", null],
    ])(
      "shows the address being paid for, not the one typed since, when a payment is found open %s",
      async (_, button) => {
        const { push, user } = await open("en", { payment: "failed" });
        await fill(user, onlineAlexandria);
        routes.set("/api/checkout/details", { status: 409, body: { error: "payment_open" } });
        routes.set("/api/checkout/payment?", { status: 200, body: { state: "pending" } });
        routes.set("/api/bag?", { status: 200, body: heldBag });
        if (button === null) {
          await user.selectOptions(
            screen.getByLabelText(messages.en.checkout.governorate),
            "eg-gz",
          );
        } else await user.click(button());
        await expectHeld();
        expect(screen.queryByText(/didn't go through/)).toBeNull();
        expect(sentTo("/api/checkout/place")).toEqual([]);
        expect(push).not.toHaveBeenCalled();
      },
    );

    it("lets go of a payment found open, and shows the next one found with its own address", async () => {
      const { user } = await open();
      await fill(user, onlineAlexandria);
      routes.set("/api/checkout/place", { status: 503, body: { error: "try_again" } });
      routes.set("/api/checkout/payment?", { status: 200, body: { state: "pending" } });
      routes.set("/api/bag?", { status: 200, body: heldBag });
      await user.click(screen.getByRole("button", { name: "Place order and pay" }));
      await expectHeld();
      routes.set("/api/checkout/payment/release", {
        status: 200,
        body: { ...heldBag, payment: onlineAlexandria.payment },
      });
      await user.click(screen.getByRole("button", { name: "Pay on delivery instead" }));
      await waitFor(() => {
        expect(screen.queryByText(openDetails)).toBeNull();
      });
      const street = screen.getByLabelText<HTMLInputElement>("Street");
      expect(locked(street)).toBe(false);
      await user.clear(street);
      await user.type(street, "A second street");
      routes.set("/api/checkout/details", { status: 409, body: { error: "payment_open" } });
      await press(user);
      await expectHeld();
    });

    it("says it couldn't place the order when the bag being paid can't be read", async () => {
      const { user } = await open();
      await fill(user, onlineAlexandria);
      routes.set("/api/checkout/details", { status: 409, body: { error: "payment_open" } });
      routes.set("/api/checkout/payment?", { status: 200, body: { state: "pending" } });
      routes.set("/api/bag?", { status: 503, body: { error: "try_again" } });
      await user.click(screen.getByRole("button", { name: "Place order and pay" }));
      expect(
        await screen.findByText(
          "We couldn't place your order. Your details are still here; please try again.",
        ),
      ).toBeTruthy();
    });

    it("says it couldn't place the order when an open payment comes without its bag", async () => {
      const { user } = await open();
      await fill(user, onlineAlexandria);
      routes.set("/api/checkout/place", { status: 409, body: { error: "payment_open" } });
      await user.click(screen.getByRole("button", { name: "Place order and pay" }));
      expect(
        await screen.findByText(
          "We couldn't place your order. Your details are still here; please try again.",
        ),
      ).toBeTruthy();
    });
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

  // T104 (feature 005, FR-035).
  it("says of each piece whether it can be returned, before it is ordered", async () => {
    const lines = [
      testLine({ id: "cali_cushion", title: "Siwa cushion" }),
      testLine({ title: "Nile sofa", leadTimeWeeks: 6 }),
    ];
    routes.set("/store/carts/cart_01/check", {
      status: 200,
      body: testBag({ lines, together: { weeks: 6 } }),
    });
    await open();
    expect(screen.getByText(/arrive together in about 6 weeks/)).toBeTruthy();
    const [cushion, sofa] = screen.getAllByRole("listitem").map((line) => line.textContent);
    expect(cushion).toContain("Return within 14 days, unused");
    expect(sofa).toContain("Made for you: returned only if something is wrong with it");
  });

  it("says the pieces arrive together without a number of weeks when none is known", async () => {
    routes.set("/store/carts/cart_01/check", {
      status: 200,
      body: testBag({ together: { weeks: null } }),
    });
    await open();
    expect(
      screen.getByText("Your pieces arrive together, once the last one is made."),
    ).toBeTruthy();
  });

  it("offers a guest to sign in and come back", async () => {
    await open();
    const link = screen.getByRole("link", { name: "Sign in to use your saved details." });
    expect(link.getAttribute("href")).toBe("/en/account/sign-in?next=%2Fen%2Fcheckout");
    expect(link.parentElement?.textContent).toBe(
      "Have an account? Sign in to use your saved details.",
    );
    expect(screen.queryByLabelText("Save this address for next time")).toBeNull();
  });
});

describe("checkout, signed in (FR-035)", () => {
  const giza = testAddress({
    id: "cuaddr_gz",
    name: "Omar Said",
    mobile: "+971501234567",
    governorate: "eg-gz",
    city: "Mohandessin",
    street: "Shehab Street",
    building: "22",
    floor: "",
    apartment: "",
    isDefault: false,
  });
  const signedIn = (addresses = [testAddress(), giza]) => {
    cookie.session = "t0ken";
    routes.set("/store/customers/me/addresses", {
      status: 200,
      body: { addresses: addresses.map((one) => medusaAddress(one)) },
    });
    routes.set("/store/customers/me", {
      status: 200,
      body: { customer: { email: "mona@example.com" } },
    });
    routes.set("/api/checkout/details", { status: 200, body: alexandria });
  };
  const m = messages.en.checkout;
  const value = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;

  it("fills every field from the default address, sets its fee, and offers the others", async () => {
    signedIn();
    await open();
    expect(value(m.name)).toBe("Mona Hassan");
    expect(value(m.mobile)).toBe("01012345678");
    expect(value(m.email)).toBe("mona@example.com");
    expect(value(m.governorate)).toBe("eg-alx");
    expect(value(m.city)).toBe("Smouha");
    expect(value(m.floor)).toBe("4");
    expect(
      [...screen.getByLabelText<HTMLSelectElement>(m.saved).options].map((o) => o.textContent),
    ).toEqual([
      "Fawzy Moaz Street 12, Smouha, Alexandria (default)",
      "Shehab Street 22, Mohandessin, Giza",
      "A new address",
    ]);
    expect(screen.queryByText("Have an account?", { exact: false })).toBeNull();
    await waitFor(() => {
      expect(sentTo("/api/checkout/details")).toHaveLength(1);
    });
    expect(sentTo("/api/checkout/details")[0]).toMatchObject({
      name: "Mona Hassan",
      mobile: "+201012345678",
      governorate: "eg-alx",
    });
    expect(screen.queryByLabelText(m.keep)).toBeNull();
  });

  it("fills in another saved address, its mobile's country too, and saves it for its fee", async () => {
    signedIn();
    const { user } = await open();
    await user.selectOptions(screen.getByLabelText(m.saved), "cuaddr_gz");
    expect(value(m.name)).toBe("Omar Said");
    expect(value(m.mobile)).toBe("501234567");
    expect(value(m.city)).toBe("Mohandessin");
    expect(value(m.floor)).toBe("");
    await waitFor(() => {
      expect(sentTo("/api/checkout/details").at(-1)).toMatchObject({
        governorate: "eg-gz",
        mobile: "+971501234567",
      });
    });
  });

  it("empties the address for a new one, and keeps it for next time once placed", async () => {
    signedIn();
    const { user, push } = await open();
    await user.selectOptions(screen.getByLabelText(m.saved), "new");
    expect(value(m.city)).toBe("");
    expect(value(m.name)).toBe("Mona Hassan");
    expect(screen.getByLabelText<HTMLInputElement>(m.keep).checked).toBe(true);
    await user.type(screen.getByLabelText(m.city), "Sidi Gaber");
    await user.type(screen.getByLabelText(m.street), "Port Said Street");
    await user.type(screen.getByLabelText(m.building), "5");
    routes.set("/api/checkout/place", {
      status: 200,
      body: { address: "/en/orders/o/k?placed=1" },
    });
    await press(user);
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/en/orders/o/k?placed=1");
    });
    expect(sentTo("/api/checkout/place")).toEqual([
      {
        expectedTotal: 69_500,
        saveAddress: {
          name: "Mona Hassan",
          mobile: "+201012345678",
          governorate: "eg-alx",
          city: "Sidi Gaber",
          street: "Port Said Street",
          building: "5",
          floor: "",
          apartment: "",
          landmark: "",
          isDefault: false,
        },
      },
    ]);
  });

  it("keeps nothing when the box is cleared", async () => {
    signedIn([]);
    const { user } = await open();
    expect(screen.queryByLabelText(m.saved)).toBeNull();
    expect(value(m.email)).toBe("mona@example.com");
    await fill(user);
    await user.click(screen.getByLabelText(m.keep));
    routes.set("/api/checkout/place", {
      status: 200,
      body: { address: "/en/orders/o/k?placed=1" },
    });
    await press(user);
    await waitFor(() => {
      expect(sentTo("/api/checkout/place")).toEqual([{ expectedTotal: 69_500 }]);
    });
  });

  it("keeps the first address a new account saves as its default", async () => {
    signedIn([]);
    const { user } = await open();
    await fill(user);
    routes.set("/api/checkout/place", {
      status: 200,
      body: { address: "/en/orders/o/k?placed=1" },
    });
    await press(user);
    await waitFor(() => {
      expect(sentTo("/api/checkout/place")).toHaveLength(1);
    });
    expect(sentTo("/api/checkout/place")[0]).toMatchObject({ saveAddress: { isDefault: true } });
  });

  it("starts from the bag's own address: the saved one it is, or a new one", async () => {
    signedIn();
    const bagAddress = {
      governorate: "eg-gz",
      city: "Mohandessin",
      street: "Shehab Street",
      building: "22",
      floor: null,
      apartment: null,
      landmark: null,
    };
    routes.set("/store/carts/cart_01/check", {
      status: 200,
      body: { ...alexandria, address: bagAddress },
    });
    const { unmount } = renderIn("en", await CheckoutPage(pageProps("en")), "/en/checkout");
    expect(screen.getByLabelText<HTMLSelectElement>(m.saved).value).toBe("cuaddr_gz");
    expect(value(m.name)).toBe("Omar Said");
    await act(() => Promise.resolve());
    expect(sentTo("/api/checkout/details")).toEqual([]);
    unmount();
    routes.set("/store/carts/cart_01/check", {
      status: 200,
      body: { ...alexandria, address: { ...bagAddress, building: "9" } },
    });
    renderIn("en", await CheckoutPage(pageProps("en")), "/en/checkout");
    expect(screen.getByLabelText<HTMLSelectElement>(m.saved).value).toBe("new");
    expect(value(m.building)).toBe("9");
    expect(value(m.name)).toBe("Mona Hassan");
  });

  it("names the saved addresses in Arabic, a governorate it doesn't know by its code", async () => {
    signedIn([
      testAddress(),
      testAddress({ id: "cuaddr_x", governorate: "eg-xx", isDefault: false }),
    ]);
    await open("ar");
    expect(
      [...screen.getByLabelText<HTMLSelectElement>(messages.ar.checkout.saved).options].map(
        (o) => o.textContent,
      ),
    ).toEqual([
      "Fawzy Moaz Street 12، Smouha، الإسكندرية (الافتراضي)",
      "Fawzy Moaz Street 12، Smouha، eg-xx",
      "عنوان جديد",
    ]);
  });

  it("checks out as a guest when the account can't be read", async () => {
    signedIn();
    routes.set("/store/customers/me", { status: 401, body: {} });
    await open();
    expect(screen.getByRole("link", { name: "Sign in to use your saved details." })).toBeTruthy();
    expect(value(m.name)).toBe("");
  });
});

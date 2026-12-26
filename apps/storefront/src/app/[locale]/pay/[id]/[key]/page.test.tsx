import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contentSource } from "@/content/source";
import type { Locale } from "@/i18n/locales";
import type { PayPage as Page } from "@/lib/pay/schema";
import { besideContent } from "@/test/categories";
import { renderIn, testRouter } from "@/test/intl";
import { testPayPage } from "@/test/order";
import { isNotFound, useTestShop } from "@/test/shop-page";
import PayPage, { generateMetadata } from "./page";

// T071 (feature 004, US2; Adel's pick 4 A, 25 Dec 2026; contracts/money.md example 2): the page of a
// payment the team asked for, in each state and both languages, and "Pay" going to Paymob's page.
const answers = {
  page: { status: 200, body: testPayPage() as unknown },
  pay: { status: 200, body: {} as unknown },
};
const fetchMock = vi.fn<typeof fetch>((input) => {
  const { status, body } = (input as string).startsWith("/api/pay") ? answers.pay : answers.page;
  return Promise.resolve(Response.json(body, { status }));
});
useTestShop();
beforeEach(() => {
  answers.page = { status: 200, body: testPayPage() };
  vi.stubGlobal("fetch", besideContent(fetchMock));
});
afterEach(() => {
  vi.restoreAllMocks();
  fetchMock.mockClear();
});

const props = (locale: Locale, search: Record<string, string> = {}) => ({
  params: Promise.resolve({ locale, id: "preq_1", key: "k_1" }),
  searchParams: Promise.resolve(search),
});
const draw = async (
  locale: Locale,
  changes: Partial<Page> = {},
  search: Record<string, string> = {},
  router = testRouter(),
) => {
  answers.page.body = testPayPage(changes);
  renderIn(locale, await PayPage(props(locale, search)), `/${locale}`, router);
};
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const words = () => document.body.textContent;
const hrefOf = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

describe("the page of a payment the team asked for", () => {
  it("is private: never indexed", async () => {
    expect(await generateMetadata(props("ar"))).toMatchObject({
      title: "دفعتك",
      robots: { index: false },
    });
  });

  it.each([
    [
      "en",
      "Payment for order 1045",
      [
        "Karim, please pay this amount so we can start your order.",
        "EGP 25,547",
        "On Paymob's secure page.",
        "The rest, EGP 59,611, you pay on delivery.",
        "This link works until 1 January 2027.",
        "A question, or prefer to pay at the showroom? Message us on WhatsApp",
      ],
      "Pay EGP 25,547",
      ["Card", "Mobile wallet"],
      "View your order",
    ],
    [
      "ar",
      "دفعة للطلب 1045",
      [
        "Karim، برجاء دفع هذا المبلغ حتى نبدأ تنفيذ طلبك.",
        "25,547 ج.م",
        "على صفحة Paymob الآمنة.",
        "الباقي، 59,611 ج.م، تدفعه عند الاستلام.",
        "هذا الرابط صالح حتى 1 يناير 2027.",
        "لديك سؤال، أو تفضل الدفع في المعرض؟ راسلنا على واتساب",
      ],
      "ادفع 25,547 ج.م",
      ["بطاقة", "محفظة موبايل"],
      "عرض طلبك",
    ],
  ] as const)(
    "says who pays, how much, how and until when (%s)",
    async (locale, heading, lines, pay, ways, view) => {
      await draw(locale);
      expect(title()).toBe(heading);
      for (const line of lines) expect(words()).toContain(line);
      expect(screen.getByRole("button", { name: pay })).toBeTruthy();
      expect(
        within(screen.getByRole("list"))
          .getAllByRole("listitem")
          .map((item) => item.textContent),
      ).toEqual(ways);
      expect(hrefOf(view)).toBe(`/${locale}/orders/order_1045/k_1045`);
      expect(screen.getByRole("alert").textContent).toBe("");
    },
  );

  it("opens WhatsApp with the order's number written", async () => {
    await draw("en");
    const { whatsapp } = (await contentSource.getSiteContent()).contact;
    expect(hrefOf("Message us on WhatsApp")).toBe(
      `https://wa.me/${whatsapp}?text=${encodeURIComponent("Hello, I'm writing about the payment for order 1045.")}`,
    );
  });

  it("without a WhatsApp number, keeps the words without a link", async () => {
    const content = await contentSource.getSiteContent();
    vi.spyOn(contentSource, "getSiteContent").mockResolvedValue({
      ...content,
      contact: { ...content.contact, whatsapp: "" },
    });
    await draw("en");
    expect(words()).toContain("Message us on WhatsApp");
    expect(screen.queryByRole("link", { name: "Message us on WhatsApp" })).toBeNull();
  });

  it("asked for the whole order: nothing is left for delivery", async () => {
    await draw("en", { rest: 0 });
    expect(words()).toContain("Nothing is left to pay on delivery.");
    expect(words()).not.toContain("The rest");
  });

  it("paying online off: says so instead of a button that can't work", async () => {
    await draw("ar", { ways: [] });
    expect(words()).toContain("الدفع أونلاين غير متاح الآن. برجاء المحاولة لاحقًا");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["en", "paid", "Thank you, Karim", "EGP 25,547 is paid. We've emailed you the details."],
    ["ar", "paid", "شكرًا، Karim", "تم دفع 25,547 ج.م. أرسلنا لك التفاصيل بالبريد الإلكتروني."],
    ["en", "ended", "This link has ended", "To get a new one, message us on WhatsApp."],
    ["ar", "ended", "انتهت صلاحية هذا الرابط", "للحصول على رابط جديد، راسلنا على واتساب."],
    [
      "en",
      "replaced",
      "This link was replaced",
      "We sent you a newer one. Please use the latest link.",
    ],
    ["ar", "replaced", "تم استبدال هذا الرابط", "أرسلنا لك رابطًا أحدث. برجاء استخدام آخر رابط."],
  ] as const)("(%s) %s: “%s”", async (locale, status, heading, text) => {
    await draw(locale, { status });
    expect(title()).toBe(heading);
    expect(words()).toContain(text);
    expect(screen.queryByRole("button")).toBeNull();
    expect(hrefOf(locale === "en" ? "View your order" : "عرض طلبك")).toContain("/orders/");
  });

  it("shows the not-found page for a wrong link", async () => {
    answers.page = { status: 404, body: { code: "not_found", message: "m" } };
    expect(isNotFound(await PayPage(props("en")).catch((e: unknown) => e))).toBe(true);
  });

  it("says when the shop can't answer", async () => {
    answers.page = { status: 503, body: {} };
    renderIn("en", await PayPage(props("en")));
    expect(words()).toContain(
      "This payment can't be shown right now. Please try again in a moment.",
    );
  });

  describe("Pay", () => {
    const press = (name = "Pay EGP 25,547") =>
      userEvent.click(screen.getByRole("button", { name }));

    it("goes to Paymob's page, asking once however often it is pressed", async () => {
      const paymobUrl = "https://accept.paymob.com/unifiedcheckout/?clientSecret=cs";
      answers.pay = { status: 200, body: { paymobUrl } };
      const push = vi.fn();
      await draw("ar", {}, {}, testRouter(push));
      await press("ادفع 25,547 ج.م");
      await press("ادفع 25,547 ج.م");
      expect(push.mock.calls).toEqual([[paymobUrl]]);
      const asked = fetchMock.mock.calls.filter(([url]) => (url as string).startsWith("/api/"));
      expect(asked).toEqual([["/api/pay/preq_1/k_1?locale=ar", { method: "POST" }]]);
      expect(screen.getByRole("button").getAttribute("aria-busy")).toBe("true");
    });

    it("says the last payment didn't go through, until it is tried again", async () => {
      answers.pay = { status: 200, body: { paymobUrl: "https://accept.paymob.com/x" } };
      await draw("en", {}, { payment: "failed" }, testRouter(vi.fn()));
      expect(screen.getByRole("alert").textContent).toBe(
        "Your payment didn't go through. You can try again.",
      );
      await press();
      expect(screen.getByRole("alert").textContent).toBe("");
    });

    it.each(["ended", "not_found"])("%s meanwhile: draws the page again", async (error) => {
      answers.pay = { status: 409, body: { error } };
      const refresh = vi.fn();
      await draw("en", {}, {}, { ...testRouter(), refresh });
      await press();
      expect(refresh).toHaveBeenCalledOnce();
      expect(screen.getByRole("alert").textContent).toBe("");
    });

    it.each([
      [
        "online_unavailable",
        "Paying online is not available right now. Please try again later, or message us on WhatsApp.",
      ],
      ["try_again", "We couldn't open the payment page. Please try again in a moment."],
      ["too_many", "We couldn't open the payment page. Please try again in a moment."],
    ])("%s: says so, and can be pressed again", async (error, text) => {
      answers.pay = { status: 503, body: { error } };
      await draw("en");
      await press();
      expect(screen.getByRole("alert").textContent).toBe(text);
      expect(screen.getByRole("button").getAttribute("aria-busy")).toBe("false");
    });

    it("the shop out of reach: says to try again", async () => {
      await draw("en");
      fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
      await press();
      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.getByRole("alert").textContent).toBe(
        "We couldn't open the payment page. Please try again in a moment.",
      );
    });
  });
});

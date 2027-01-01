import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetMeasuring,
  googleEvents,
  holdGoogleScript,
  metaImages,
  saidToGoogle,
} from "@/test/measure";
import { startMeasuring, tell } from ".";
import { keepChoice } from "./consent";

// Feature 006 T030, FR-015 to FR-019: everything that is told goes through here, to whom the visitor
// allowed and of public pages only.
const both = { google: "G-TEST12345", meta: "1234567890" };
const sofa = { id: "nile-sofa", name: "Nile sofa", price: 68_000, quantity: 1 };
const SITE = window.location.origin;
const choose = (measuring: boolean, adverts: boolean) => {
  keepChoice({ measuring, adverts });
};
/** Who was told what, in order: Google's events and Meta's. */
const told = () => [googleEvents().map(([name]) => name), images.names()];
/** The addresses of the pages told to Google, and where each was come from. */
const addresses = () =>
  saidToGoogle().flatMap(([what, said]) => {
    const { page_location: at, page_referrer: from } = said as Record<string, string>;
    return what === "set" ? [[at, from]] : [];
  });
const goTo = (path: string) => {
  window.history.pushState(null, "", path);
  document.title ||= "A page";
  return tell({ kind: "page" });
};
/** What was told by the time nothing is on its way. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

let images: ReturnType<typeof metaImages>;
beforeEach(() => {
  holdGoogleScript();
  images = metaImages();
  vi.stubGlobal("Image", images.Image);
  vi.stubGlobal("requestIdleCallback", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({}))),
  );
});
afterEach(() => {
  choose(false, false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  forgetMeasuring();
});

describe("without a yes", () => {
  it("nobody is told anything, before the answer and after a no", async () => {
    startMeasuring(both);
    await goTo("/en/shop");
    await tell({ kind: "bag", piece: sofa });
    choose(false, false);
    await goTo("/en/sale");
    expect(told()).toEqual([[], []]);
    expect(document.cookie).toMatch(/^casamia_consent=1\.00\.[\d-]+$/);
  });

  it("nobody is told anything of a page that was never told", async () => {
    startMeasuring(both);
    choose(true, true);
    await tell({ kind: "newsletter" });
    expect(told()).toEqual([[], []]);
  });
});

describe("with a yes", () => {
  it("only the service allowed is told, from then on, with the page that is open", async () => {
    startMeasuring(both);
    await goTo("/en/products/nile-sofa");
    await tell({ kind: "piece", piece: sofa });
    await tell({ kind: "bag", piece: sofa });
    choose(true, false);
    await settled();
    // What the page is, not what was done on it before the yes.
    expect(told()).toEqual([["page_view", "view_item"], []]);
    await tell({ kind: "bag", piece: sofa });
    expect(told()).toEqual([["page_view", "view_item", "add_to_cart"], []]);
    // The other yes later: Google is not told the page again.
    choose(true, true);
    await settled();
    expect(told()).toEqual([
      ["page_view", "view_item", "add_to_cart"],
      ["PageView", "ViewContent"],
    ]);
  });

  it("given later, tells the last search of the page, not those before it", async () => {
    startMeasuring(both);
    await goTo("/en/search");
    await tell({ kind: "search", words: "linen" });
    await tell({ kind: "search", words: "velvet" });
    choose(false, true);
    await settled();
    expect(images.asked.map((one) => one.searchParams.get("cd[search_string]"))).toEqual([
      null,
      "velvet",
    ]);
  });

  it("the choice of an earlier visit holds from the first page", async () => {
    document.cookie = "casamia_consent=1.01.2027-01-15; Path=/";
    startMeasuring(both);
    await goTo("/en");
    expect(told()).toEqual([[], ["PageView"]]);
  });

  it("a service without an account is never told", async () => {
    startMeasuring({ google: "", meta: "1234567890" });
    choose(true, true);
    await goTo("/en");
    expect(told()).toEqual([[], ["PageView"]]);
    expect(window.dataLayer).toBeUndefined();
  });

  it("taken back, here or in another tab, it is silent at once", async () => {
    for (const no of [
      () => {
        choose(false, false);
      },
      // Another tab writes the cookie, and nothing tells this one.
      () => {
        document.cookie = "casamia_consent=1.00.2027-01-15; Path=/";
      },
    ]) {
      startMeasuring(both);
      choose(true, true);
      await goTo("/en");
      const before = told();
      no();
      await tell({ kind: "newsletter" });
      await goTo("/en/shop");
      expect(told()).toEqual(before);
      expect(document.cookie).not.toMatch(/_fbp/);
    }
  });
});

describe("what brought the visitor", () => {
  it("is told with the page of a yes given later in the visit, once", async () => {
    vi.spyOn(document, "referrer", "get").mockReturnValue("https://l.instagram.com/?u=x");
    startMeasuring(both);
    await goTo("/en/sale?utm_source=ig&fbclid=ab_1&q=x");
    await goTo("/en/shop");
    choose(true, true);
    await settled();
    await tell({ kind: "newsletter" });
    await goTo("/en/looks");
    const landed = `${SITE}/en/shop?utm_source=ig&fbclid=ab_1`;
    expect(addresses()).toEqual([
      [landed, "https://l.instagram.com/"],
      [landed, "https://l.instagram.com/"],
      [`${SITE}/en/looks`, `${SITE}/en/shop`],
    ]);
    expect(document.cookie).toMatch(/_fbc=fb\.1\.\d+\.ab_1/);
  });

  it("is the page's own campaign when it has one", async () => {
    startMeasuring(both);
    await goTo("/en/sale?utm_source=ig");
    await goTo("/en/shop?utm_source=mail");
    choose(true, false);
    await settled();
    expect(addresses()).toEqual([[`${SITE}/en/shop?utm_source=mail`, ""]]);
  });
});

describe("a page that is not a public one", () => {
  it("is never told, nor what happens on it, and the next page doesn't name it", async () => {
    vi.spyOn(document, "referrer", "get").mockReturnValue(
      "https://www.google.com/search?q=casamia",
    );
    startMeasuring(both);
    choose(true, true);
    await goTo("/en/sale?utm_source=ig&q=x");
    for (const path of [
      "/en/orders/order_1/S3CRET",
      "/en/%6Frders/order_1/S3CRET",
      "/fr/orders/S3CRET",
    ]) {
      await goTo(path);
      await tell({ kind: "newsletter" });
    }
    await goTo("/en/shop");
    await goTo("/en/looks");
    expect(told()).toEqual([
      ["page_view", "page_view", "page_view"],
      ["PageView", "PageView", "PageView"],
    ]);
    expect(addresses()).toEqual([
      [`${SITE}/en/sale?utm_source=ig`, "https://www.google.com/"],
      [`${SITE}/en/shop`, ""],
      [`${SITE}/en/looks`, `${SITE}/en/shop`],
    ]);
    expect(JSON.stringify([saidToGoogle(), images.asked])).not.toContain("S3CRET");
  });

  it("switches Google off, whatever its script does by itself", async () => {
    const off = () => (window as unknown as Record<string, boolean>)["ga-disable-G-TEST12345"];
    startMeasuring(both);
    choose(true, false);
    await goTo("/en/shop");
    expect(off()).toBe(false);
    window.history.pushState(null, "", "/en/orders/order_1/S3CRET");
    expect(off()).toBe(true);
    window.history.pushState(null, "", "/en/shop");
    document.cookie = "casamia_consent=1.00.2027-01-15; Path=/";
    expect(off()).toBe(true);
  });

  it("is not told of when the visit began there, and a later yes says nothing of it", async () => {
    vi.spyOn(document, "referrer", "get").mockReturnValue("https://mail.example/inbox");
    startMeasuring(both);
    await goTo("/en/orders/order_1/S3CRET?utm_source=mail");
    await goTo("/en/shop");
    choose(true, false);
    await settled();
    expect(addresses()).toEqual([[`${SITE}/en/shop`, ""]]);
  });
});

describe("the page back from Paymob", () => {
  it("doesn't say the customer came from there, which would credit Paymob with the sale", async () => {
    vi.spyOn(document, "referrer", "get").mockReturnValue("https://accept.paymob.com/x?y=1");
    document.cookie = "casamia_consent=1.01.2027-01-15; Path=/";
    startMeasuring(both);
    await goTo("/en/checkout/paying");
    expect(images.asked[0]?.searchParams.get("rl")).toBe("");
  });
});

describe("a page's title", () => {
  it("is waited for, a second at most, as Next writes it a moment after the page", async () => {
    vi.useFakeTimers();
    document.cookie = "casamia_consent=1.01.2027-01-15; Path=/";
    startMeasuring(both);
    window.history.pushState(null, "", "/en/looks");
    void tell({ kind: "page" });
    await vi.advanceTimersByTimeAsync(200);
    expect(images.asked).toEqual([]);
    document.title = "Shop the look";
    await vi.advanceTimersByTimeAsync(50);
    expect(images.names()).toEqual(["PageView"]);
    document.title = "";
    window.history.pushState(null, "", "/en/sale");
    void tell({ kind: "page" });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(images.names()).toEqual(["PageView", "PageView"]);
  });
});

describe("an order", () => {
  const order = { kind: "order" as const, number: "1042", pieces: [sofa], total: 69_500 };

  it("settles once each service has it", async () => {
    startMeasuring(both);
    choose(false, true);
    await goTo("/en/checkout");
    await tell(order);
    expect(images.names()).toEqual(["PageView", "Purchase"]);
    expect(images.asked[1]?.searchParams.get("eid")).toBe("1042");
  });

  it("is never held back by a fault in the measuring", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    startMeasuring(both);
    choose(false, true);
    await goTo("/en/checkout");
    vi.stubGlobal("Image", undefined);
    await expect(tell(order)).resolves.toBeUndefined();
    choose(false, false);
    choose(false, true);
    await settled();
    expect(logged).toHaveBeenCalledTimes(2);
  });
});

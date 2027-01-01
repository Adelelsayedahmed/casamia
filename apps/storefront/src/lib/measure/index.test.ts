import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetMeasuring,
  googleEvents,
  holdGoogleScript,
  metaImages,
  saidToGoogle,
} from "@/test/measure";
import { choose, startMeasuring, tell } from ".";

// Feature 006 T030, FR-015 to FR-019: everything that is told goes through here, to whom the visitor
// allowed and from public pages only.
const both = { google: "G-TEST12345", meta: "1234567890" };
const sofa = { id: "nile-sofa", name: "Nile sofa", price: 68_000, quantity: 1 };
const SITE = window.location.origin;
/** Who was told what, in order: Google's events and Meta's. */
const told = () => [googleEvents().map(([name]) => name), images.names()];
const goTo = (path: string) => {
  window.history.pushState(null, "", path);
  return tell({ kind: "page" });
};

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
  choose({ measuring: false, adverts: false });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  forgetMeasuring();
});

describe("without a yes", () => {
  it("nobody is told anything, before the answer and after a no", async () => {
    startMeasuring(both);
    await goTo("/en/shop");
    await tell({ kind: "bag", piece: sofa });
    choose({ measuring: false, adverts: false });
    await goTo("/en/sale");
    expect(told()).toEqual([[], []]);
    expect(document.cookie).toMatch(/^casamia_consent=1\.00\.[\d-]+$/);
  });

  it("nobody is told anything of a page that was never told", async () => {
    startMeasuring(both);
    choose({ measuring: true, adverts: true });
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
    choose({ measuring: true, adverts: false });
    // What the page is, not what was done on it before the yes.
    expect(told()).toEqual([["page_view", "view_item"], []]);
    await tell({ kind: "bag", piece: sofa });
    expect(told()).toEqual([["page_view", "view_item", "add_to_cart"], []]);
    // The other yes later: Google is not told the page again.
    choose({ measuring: true, adverts: true });
    expect(told()).toEqual([
      ["page_view", "view_item", "add_to_cart"],
      ["PageView", "ViewContent"],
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
    choose({ measuring: true, adverts: true });
    await goTo("/en");
    expect(told()).toEqual([[], ["PageView"]]);
    expect(window.dataLayer).toBeUndefined();
  });

  it("taken back, it is silent at once", async () => {
    startMeasuring(both);
    choose({ measuring: true, adverts: true });
    await goTo("/en");
    choose({ measuring: false, adverts: false });
    await goTo("/en/shop");
    expect(told()).toEqual([["page_view"], ["PageView"]]);
    expect(document.cookie).not.toMatch(/_fbp/);
  });
});

describe("a page for one customer", () => {
  it("is never told, nor what happens on it, and the next page doesn't name it", async () => {
    vi.spyOn(document, "referrer", "get").mockReturnValue(
      "https://www.google.com/search?q=casamia",
    );
    startMeasuring(both);
    choose({ measuring: true, adverts: true });
    await goTo("/en/sale?utm_source=ig&q=x");
    await goTo("/en/orders/order_1/S3CRET");
    await tell({ kind: "newsletter" });
    await goTo("/en/shop");
    await goTo("/en/looks");
    expect(told()).toEqual([
      ["page_view", "page_view", "page_view"],
      ["PageView", "PageView", "PageView"],
    ]);
    const addresses = saidToGoogle()
      .filter(([what]) => what === "set")
      .map(([, said]) => said);
    expect(addresses).toEqual([
      { page_location: `${SITE}/en/sale?utm_source=ig`, page_referrer: "https://www.google.com/" },
      { page_location: `${SITE}/en/shop`, page_referrer: "" },
      { page_location: `${SITE}/en/looks`, page_referrer: `${SITE}/en/shop` },
    ]);
    expect(JSON.stringify([saidToGoogle(), images.asked])).not.toContain("S3CRET");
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

describe("an order", () => {
  it("settles once each service has it", async () => {
    startMeasuring(both);
    choose({ measuring: false, adverts: true });
    await goTo("/en/checkout");
    await tell({ kind: "order", number: "1042", pieces: [sofa], total: 69_500 });
    expect(images.names()).toEqual(["PageView", "Purchase"]);
    expect(images.asked[1]?.searchParams.get("eid")).toBe("1042");
  });
});

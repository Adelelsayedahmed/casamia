import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetMeasuring,
  googleEvents,
  googleScript,
  holdGoogleScript,
  saidToGoogle,
} from "@/test/measure";
import type { Happening, Service } from "./events";
import { google, ORDER_WAIT_MS } from "./google";

// Feature 006 T030, FR-015 to FR-019, contracts/measuring.md: Google Analytics, in the words its own
// script takes. That script itself was tried by hand with these calls (T038).
const ID = "G-TEST12345";
const OFF = `ga-disable-${ID}`;
const where = { address: "https://casamia.example/en/shop", from: "" };
const sofa = { id: "nile-sofa", name: "Nile sofa", price: 68_000, quantity: 1 };
const glasses = { id: "rosetta-glasses", name: "Rosetta glasses", price: 1_200, quantity: 2 };
const item = { item_id: "nile-sofa", item_name: "Nile sofa", price: 68_000, quantity: 1 };
const items = [
  item,
  { item_id: "rosetta-glasses", item_name: "Rosetta glasses", price: 1_200, quantity: 2 },
];
const off = () => (window as unknown as Record<string, boolean>)[OFF];

let service: Service;
beforeEach(() => {
  holdGoogleScript();
  vi.useFakeTimers();
  service = google(ID);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  forgetMeasuring();
});

describe("Google's script", () => {
  it("is not there before a yes, and its cookies of another time go", () => {
    document.cookie = "_ga=GA1.1.1.2; Path=/";
    document.cookie = "_ga_TEST12345=GS2.1; Path=/";
    document.cookie = "_gcl_au=1; Path=/";
    document.cookie = "casamia_count=2; Path=/";
    service.off();
    expect(document.cookie).toBe("casamia_count=2");
    expect([window.dataLayer, googleScript()]).toEqual([undefined, null]);
  });

  it("is added after a yes, once, when the page is at rest", () => {
    const rest = vi.fn<(work: () => void) => void>();
    vi.stubGlobal("requestIdleCallback", rest);
    service.on();
    expect(rest).not.toHaveBeenCalled();
    void service.send({ kind: "page" }, where);
    void service.send({ kind: "piece", piece: sofa }, where);
    expect(googleScript()).toBeNull();
    for (const [work] of rest.mock.calls) work();
    void service.send({ kind: "page" }, where);
    expect(rest).toHaveBeenCalledTimes(2);
    expect(googleScript()?.src).toBe(`https://www.googletagmanager.com/gtag/js?id=${ID}`);
    expect(document.head.querySelectorAll("script")).toHaveLength(1);
    // Told first that adverts were not asked for, and that we say ourselves which page is seen.
    expect(saidToGoogle().slice(0, 3)).toEqual([
      [
        "consent",
        "default",
        {
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
          analytics_storage: "granted",
        },
      ],
      ["js", expect.any(Date)],
      [
        "config",
        ID,
        {
          send_page_view: false,
          allow_google_signals: false,
          allow_ad_personalization_signals: false,
        },
      ],
    ]);
  });

  it("is added a second later in a browser that can't say when it is at rest", () => {
    vi.stubGlobal("requestIdleCallback", undefined);
    Reflect.deleteProperty(window, "requestIdleCallback");
    service.on();
    void service.send({ kind: "page" }, where);
    vi.advanceTimersByTime(999);
    expect(googleScript()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(googleScript()).not.toBeNull();
  });

  it("is not added when the yes was taken back first, nor on a page for one customer", () => {
    const rest = vi.fn<(work: () => void) => void>();
    vi.stubGlobal("requestIdleCallback", rest);
    service.on();
    void service.send({ kind: "page" }, where);
    service.off();
    rest.mock.calls[0]?.[0]();
    expect(googleScript()).toBeNull();
    service.on();
    window.history.replaceState(null, "", "/en/account");
    rest.mock.calls[0]?.[0]();
    expect(googleScript()).toBeNull();
  });
});

describe("Google's off switch", () => {
  it("answers at that moment: on a public page with a yes it may send, else never", () => {
    service.on();
    window.history.replaceState(null, "", "/en/shop");
    expect(off()).toBe(false);
    window.history.replaceState(null, "", "/en/orders/order_1/k3y");
    expect(off()).toBe(true);
    window.history.replaceState(null, "", "/en/shop");
    expect(off()).toBe(false);
    service.off();
    expect(off()).toBe(true);
    service.on();
    expect(off()).toBe(false);
  });
});

describe("what Google is told", () => {
  it.each<[Happening, string, Record<string, unknown>]>([
    [{ kind: "page" }, "page_view", {}],
    [
      { kind: "piece", piece: sofa },
      "view_item",
      { currency: "EGP", value: 68_000, items: [item] },
    ],
    [
      { kind: "bag", piece: sofa },
      "add_to_cart",
      { currency: "EGP", value: 68_000, items: [item] },
    ],
    [
      { kind: "checkout", pieces: [sofa, glasses], total: 71_900 },
      "begin_checkout",
      { currency: "EGP", value: 71_900, items },
    ],
    [{ kind: "consultation" }, "generate_lead", {}],
    [{ kind: "newsletter" }, "sign_up", { method: "newsletter" }],
    [{ kind: "search", words: "linen sofa" }, "search", { search_term: "linen sofa" }],
    [{ kind: "search", words: "mona@example.com" }, "search", {}],
  ])("of %o", async (happening, name, more) => {
    service.on();
    await service.send(happening, { ...where, from: "https://www.instagram.com/" });
    expect(saidToGoogle().at(-2)).toEqual([
      "set",
      { page_location: where.address, page_referrer: "https://www.instagram.com/" },
    ]);
    expect(googleEvents()).toEqual([[name, more]]);
  });
});

describe("an order", () => {
  const order = { kind: "order" as const, number: "1042", pieces: [sofa, glasses], total: 71_900 };
  /** Places it, and says whether the next page may open. */
  const place = () => {
    const state = { open: false };
    void service.send(order, where).then(() => {
      state.open = true;
    });
    return state;
  };
  const moment = () => vi.advanceTimersByTimeAsync(0);

  it("loads the script at once, and the next page waits until Google has it", async () => {
    vi.stubGlobal("requestIdleCallback", vi.fn());
    service.on();
    const state = place();
    expect(googleScript()).not.toBeNull();
    const [[name, more]] = googleEvents() as [[string, Record<string, unknown>]];
    expect([name, more]).toEqual([
      "purchase",
      {
        transaction_id: "1042",
        currency: "EGP",
        value: 71_900,
        items,
        event_callback: expect.any(Function) as unknown,
      },
    ]);
    await moment();
    expect(state.open).toBe(false);
    (more.event_callback as () => void)();
    await moment();
    expect(state.open).toBe(true);
  });

  it("holds the next page back for 2 seconds at most", async () => {
    service.on();
    const state = place();
    await vi.advanceTimersByTimeAsync(ORDER_WAIT_MS - 1);
    expect(state.open).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(state.open).toBe(true);
  });

  it("holds nothing back when the script is blocked, then or before", async () => {
    service.on();
    const first = place();
    googleScript()?.dispatchEvent(new Event("error"));
    await moment();
    expect(first.open).toBe(true);
    const second = place();
    await moment();
    expect(second.open).toBe(true);
  });
});

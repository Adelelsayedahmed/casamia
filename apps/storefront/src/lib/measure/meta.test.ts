import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetMeasuring, metaImages } from "@/test/measure";
import type { Happening, Service } from "./events";
import { meta } from "./meta";

// Feature 006 T030, FR-015 to FR-019, contracts/measuring.md: Meta's adverts, each thing one image
// asked of Meta with only the words we give it.
const where = { address: "https://casamia.example/en/shop?fbclid=ab_1", from: "" };
const sofa = { id: "nile-sofa", name: "Nile sofa", price: 68_000, quantity: 1 };
const glasses = { id: "rosetta-glasses", name: "Rosetta glasses", price: 1_200, quantity: 2 };
const sofaGoods = {
  "cd[content_type]": "product",
  "cd[content_ids]": '["nile-sofa"]',
  "cd[contents]": '[{"id":"nile-sofa","quantity":1,"item_price":68000}]',
  "cd[num_items]": "1",
  "cd[value]": "68000",
  "cd[currency]": "EGP",
};
const both = {
  "cd[content_type]": "product",
  "cd[content_ids]": '["nile-sofa","rosetta-glasses"]',
  "cd[contents]":
    '[{"id":"nile-sofa","quantity":1,"item_price":68000},{"id":"rosetta-glasses","quantity":2,"item_price":1200}]',
  "cd[num_items]": "3",
  "cd[value]": "71900",
  "cd[currency]": "EGP",
};

let service: Service;
let images: ReturnType<typeof metaImages>;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-15T10:00:00Z") });
  images = metaImages();
  vi.stubGlobal("Image", images.Image);
  service = meta("1234567890");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  forgetMeasuring();
});
const cookie = (name: string) =>
  document.cookie
    .split("; ")
    .find((one) => one.startsWith(`${name}=`))
    ?.slice(name.length + 1);

describe("what Meta is told", () => {
  it.each<[Happening, string, Record<string, string>]>([
    [{ kind: "page" }, "PageView", {}],
    [
      { kind: "piece", piece: sofa },
      "ViewContent",
      { "cd[content_name]": "Nile sofa", ...sofaGoods },
    ],
    [{ kind: "bag", piece: sofa }, "AddToCart", { "cd[content_name]": "Nile sofa", ...sofaGoods }],
    [{ kind: "checkout", pieces: [sofa, glasses], total: 71_900 }, "InitiateCheckout", both],
    [
      { kind: "order", number: "1042", pieces: [sofa, glasses], total: 71_900 },
      "Purchase",
      { ...both, eid: "1042" },
    ],
    [{ kind: "consultation" }, "Lead", {}],
    [{ kind: "newsletter" }, "Subscribe", {}],
    [{ kind: "search", words: "linen sofa" }, "Search", { "cd[search_string]": "linen sofa" }],
    [{ kind: "search", words: "010 1234 5678" }, "Search", {}],
  ])("of %o", async (happening, name, more) => {
    await service.send(happening, { ...where, from: "https://www.instagram.com/" });
    expect(images.asked).toHaveLength(1);
    const [asked] = images.asked as [URL];
    expect(asked.origin + asked.pathname).toBe("https://www.facebook.com/tr/");
    expect(Object.fromEntries(asked.searchParams)).toEqual({
      id: "1234567890",
      ev: name,
      dl: where.address,
      rl: "https://www.instagram.com/",
      if: "false",
      ts: String(Date.now()),
      ...more,
    });
  });
});

describe("Meta's two cookies", () => {
  it("are written with a yes: this browser's number, and the advert it came from", async () => {
    window.history.replaceState(null, "", "/en/sale?fbclid=IwAR2-b_1&utm_source=ig");
    service.on();
    const [fbp, fbc] = [cookie("_fbp"), cookie("_fbc")];
    expect(fbp).toMatch(/^fb\.1\.1800007200000\.\d+$/);
    expect(fbc).toBe("fb.1.1800007200000.IwAR2-b_1");
    await service.send({ kind: "page" }, where);
    const sent = images.asked[0]?.searchParams;
    expect([sent?.get("fbp"), sent?.get("fbc")]).toEqual([fbp, fbc]);

    // The same browser later, from no advert, then from another.
    vi.setSystemTime(new Date("2027-01-16T10:00:00Z"));
    window.history.replaceState(null, "", "/en");
    service.on();
    expect([cookie("_fbp"), cookie("_fbc")]).toEqual([fbp, fbc]);
    window.history.replaceState(null, "", "/en?fbclid=IwAR2-b_1");
    service.on();
    expect(cookie("_fbc")).toBe(fbc);
    window.history.replaceState(null, "", "/en?fbclid=other");
    service.on();
    expect([cookie("_fbp"), cookie("_fbc")]).toEqual([fbp, "fb.1.1800093600000.other"]);
  });

  it("take nothing but an advert's letters from the address", () => {
    window.history.replaceState(null, "", "/en?fbclid=a%3B%20Domain%3Dx");
    service.on();
    expect(cookie("_fbc")).toBeUndefined();
  });

  it("are kept over https alone where the site is", () => {
    const written = vi.spyOn(document, "cookie", "set");
    vi.stubGlobal("location", { protocol: "https:", search: "" });
    service.on();
    expect(written).toHaveBeenCalledWith(
      expect.stringMatching(/^_fbp=.+; Path=\/; Max-Age=7776000; SameSite=lax; Secure$/),
    );
  });

  it("go when the yes is taken back, and nothing else does", () => {
    window.history.replaceState(null, "", "/en?fbclid=ab");
    document.cookie = "casamia_count=2; Path=/";
    service.on();
    service.off();
    expect(document.cookie).toBe("casamia_count=2");
  });
});

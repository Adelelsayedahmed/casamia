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
  "cd[num_items]": "1",
  "cd[value]": "68000",
  "cd[currency]": "EGP",
};
const both = {
  "cd[content_type]": "product",
  "cd[content_ids]": '["nile-sofa","rosetta-glasses"]',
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
    [{ kind: "newsletter" }, "CompleteRegistration", {}],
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
      // Written with a page; those of an earlier page go with the rest.
      ...(happening.kind === "page" ? { fbp: cookie("_fbp"), fbc: "fb.1.1800007200000.ab_1" } : {}),
      ...more,
    });
  });
});

describe("Meta's two cookies", () => {
  const at = (address: string) =>
    service.send({ kind: "page" }, { address: `https://casamia.example/en${address}`, from: "" });
  /** What the last image said of them. */
  const sent = () => {
    const said = images.asked.at(-1)?.searchParams;
    return [said?.get("fbp"), said?.get("fbc")];
  };

  it("are written with the first page told: this browser's number, and the advert it came from", async () => {
    service.on();
    expect(document.cookie).toBe("");
    await at("/sale?fbclid=IwAR2-b_1&utm_source=ig");
    const [fbp, fbc] = [cookie("_fbp"), cookie("_fbc")];
    expect(fbp).toMatch(/^fb\.1\.1800007200000\.\d+$/);
    expect(fbc).toBe("fb.1.1800007200000.IwAR2-b_1");
    expect(sent()).toEqual([fbp, fbc]);

    // The same browser later, from no advert, then from the same, then from another.
    vi.setSystemTime(new Date("2027-01-16T10:00:00Z"));
    for (const address of ["", "?fbclid=IwAR2-b_1"]) {
      await at(address);
      expect(sent()).toEqual([fbp, fbc]);
    }
    await at("?fbclid=other");
    expect(sent()).toEqual([fbp, "fb.1.1800093600000.other"]);
  });

  it("are kept over https alone where the site is", async () => {
    const written = vi.spyOn(document, "cookie", "set");
    vi.stubGlobal("location", { protocol: "https:" });
    await at("");
    expect(written).toHaveBeenCalledWith(
      expect.stringMatching(/^_fbp=.+; Path=\/; Max-Age=7776000; SameSite=lax; Secure$/),
    );
  });

  it("go when the yes is taken back, and nothing else does", async () => {
    document.cookie = "casamia_count=2; Path=/";
    await at("?fbclid=ab");
    service.off();
    expect(document.cookie).toBe("casamia_count=2");
  });
});

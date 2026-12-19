// @vitest-environment node
import { readFileSync } from "node:fs";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv, storeApi } from "@/test/categories";
import { contentSource } from "@/content/source";
import LocaleLayout from "./layout";
import HomePage from "./page";

// T101, T133, FR-027 to FR-037: the homepage's sections in Adel's order, every photo described
// in both languages, prices in the page's language, and the sale gone from Egypt midnight after
// its end date (FR-029).
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });

// Next's "wait for the visit" needs a real request, which a unit test has none of.
const connection = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection,
}));

async function home(locale: "en" | "ar") {
  const layout = await LocaleLayout({
    children: await HomePage(params(locale)),
    ...params(locale),
  });
  return renderToStaticMarkup(
    <PathnameContext.Provider value={`/${locale}`}>{layout}</PathnameContext.Provider>,
  );
}

beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://staging.casamia.example/");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", storeApi);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** The homepage's sections as docs/homepage-design.md lists them ("The whole page, in order"). */
function documentedOrder(): string[] {
  const doc = readFileSync(
    new URL("../../../../../docs/homepage-design.md", import.meta.url),
    "utf8",
  );
  const line =
    /\*\*The whole page, in order\*\*: ([^;]+);/.exec(doc.replace(/\n\s+/g, " "))?.[1] ?? "";
  const keys: Record<string, string> = {
    hero: "hero",
    "sale banner": "sale",
    Rooms: "rooms",
    "Mattresses banner": "mattress_banner",
    "For every corner of the home": "corners",
    "Shop the look": "looks",
    "Picked for you": "picked",
    collections: "collections",
    "Made to measure": "made_to_measure",
    "designer spread": "designer",
    showroom: "showroom",
    reviews: "reviews",
  };
  return line.split(", ").flatMap((name) => (name in keys ? [keys[name] as string] : []));
}

/** One section's part of the page. */
const section = (html: string, key: string) =>
  new RegExp(`data-section="${key}"[\\s\\S]*?</section>`).exec(html)?.[0] ?? "";
const sections = (html: string) => [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1]);

describe("homepage", () => {
  it("shows its sections in the order of docs/homepage-design.md", async () => {
    const order = documentedOrder();
    expect(order).toEqual([
      "hero",
      "sale",
      "rooms",
      "mattress_banner",
      "corners",
      "looks",
      "picked",
      "collections",
      "made_to_measure",
      "designer",
      "showroom",
      "reviews",
    ]);
    expect(sections(await home("en"))).toEqual(order);
    expect(sections(await home("ar"))).toEqual(order);
  });

  it.each(["en", "ar"] as const)("describes every photo (alt text) in %s", async (locale) => {
    const html = await home(locale);
    const images = html.match(/<img [^>]*>/g) ?? [];
    // Hero, sale, Rooms, Mattresses, the band (two test categories have pieces with photos), picked,
    // made to measure, the designer and the showroom.
    expect(images.length).toBeGreaterThanOrEqual(4 + 3 + 5 + 1 + 1 + 1 + 3);
    const band = section(html, "corners");
    for (const img of images) {
      const alt = /alt="([^"]*)"/.exec(img)?.[1] ?? "";
      // In the band the category's name is written right under its piece.
      if (band.includes(img)) {
        expect(alt, img).toBe("");
        continue;
      }
      expect(alt.trim(), img).not.toBe("");
      if (locale === "ar") expect(alt, img).toMatch(/[؀-ۿ]/);
    }
  });

  it.each([
    ["en", "Made by hand,", "Rooms", "All Furniture", "EGP 68,000", "Shop Mattresses"],
    ["ar", "مصنوع يدويًا،", "الغرف", "كل الأثاث", "68,000 ج.م", "تسوّق المراتب"],
  ] as const)(
    "has its headings, links and prices in %s",
    async (locale, line, rooms, all, price, mattresses) => {
      const html = await home(locale);
      expect(html).toContain(line);
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      expect(html).toContain(`>${rooms}</h2>`);
      expect(html).toContain(`>${all}</a>`);
      expect(html).toContain(price);
      expect(html).toContain(`>${mattresses}</a>`);
    },
  );

  it("loads only the first hero and sale photo up front; the others wait (SC-003)", async () => {
    const html = await home("en");
    for (const key of ["hero", "sale"]) {
      const section = new RegExp(`data-section="${key}"[\\s\\S]*?</section>`).exec(html)?.[0] ?? "";
      const imgs = section.match(/<img [^>]*>/g) ?? [];
      expect(imgs.length).toBeGreaterThan(1);
      expect(imgs[0]).not.toMatch(/class="[^"]* hidden"/);
      for (const img of imgs.slice(1)) expect(img).toMatch(/class="[^"]* hidden"/);
    }
  });

  it("shows the sale without date text while it has no end date", async () => {
    const html = await home("en");
    expect(html).toContain("Up to 20% off");
    expect(html).not.toContain("Until");
    expect(html).toContain("The Winter Sale: up to 20% off"); // the top bar's sale line
  });

  it("gathers the Storage, table, textiles and decor categories in one band, in that order", async () => {
    const band = section(await home("en"), "corners");
    const links = [...band.matchAll(/href="\/en\/shop\/([^"]+)"/g)].map((m) => m[1]);
    expect(links).toEqual([
      "bookcases",
      "shoe-cabinets",
      "dinnerware",
      "serveware",
      "glassware",
      "textiles",
      "decor",
    ]);
    expect(band).toContain("siwa-bookcase.jpg"); // its first piece
  });

  it.each([
    ["en", "View all"],
    ["ar", "عرض الكل"],
  ] as const)(
    "shows the marked collection's pieces, with a link to it, in Picked for you (FR-031, %s)",
    async (locale, viewAll) => {
      const picked = section(await home(locale), "picked");
      // The test shop's collection holds one piece, the Nile sofa.
      expect(picked).toContain(locale === "en" ? ">Nile sofa<" : ">كنبة النيل<");
      expect(picked).toContain(`href="/${locale}/collections/picked-for-you">${viewAll}</a>`);
    },
  );

  it.each([
    ["en", "3 pieces", "Bookcases", "1 piece"],
    ["ar", "3 قطع", "المكتبات", "قطعة واحدة"],
  ] as const)(
    "says how many pieces a category holds, and nothing for one with none (FR-038, %s)",
    async (locale, living, bookcases, one) => {
      const html = await home(locale);
      const rooms = section(html, "rooms");
      expect(rooms).toContain(`>${living}</span>`); // Living, with its Bookcases
      expect(rooms.match(/(piece|قطع)/g)).toHaveLength(1); // the other rooms hold none
      const band = section(html, "corners");
      expect(band.slice(band.indexOf(bookcases))).toContain(`>${one}</span>`);
    },
  );

  it("leads to the looks with the first one's photo, without its pins (T122)", async () => {
    const banner = section(await home("en"), "looks");
    expect(banner).toContain("A green room in the evening");
    expect(banner).toContain(">Shop the look</h2>");
    expect(banner).toContain('href="/en/looks">All looks</a>');
    expect(banner).not.toContain("look-pin");
  });

  it("shows a marked collection as a large photo that leads to its page (T108)", async () => {
    const large = section(await home("ar"), "collections");
    expect(large).toContain("كنبة خضراء تحت نافذة عالية");
    expect(large).toContain(">قطيفة خضراء</h2>");
    expect(large).toContain('href="/ar/collections/green-velvet"');
  });

  it("keeps its placeholder reviews while none is picked for it (FR-047)", async () => {
    const reviews = section(await home("en"), "reviews");
    expect(reviews).toContain("Sample review");
    expect(reviews).toContain("01 / 03");
  });

  it("is drawn for each visit, so no copy drawn before the sale ended is shown after (FR-029)", async () => {
    connection.mockClear();
    await home("en");
    // The page (the sale banner) and the frame (the top bar's sale line) each wait for the visit
    // before reading the clock.
    expect(connection).toHaveBeenCalledTimes(2);
  });
});

describe("homepage: the sale's end date (FR-029, Egypt time)", () => {
  /** The content, with a sale that ends on the given day. */
  async function saleEnding(endDate: string) {
    const content = await contentSource.getHomeContent();
    expect(content.sale).not.toBeNull();
    vi.spyOn(contentSource, "getHomeContent").mockResolvedValue({
      ...content,
      sale: content.sale && { ...content.sale, endDate },
    });
  }
  /** The moment the page is drawn (Egypt is UTC+2 in winter). */
  const at = (iso: string) => {
    vi.useFakeTimers({ now: new Date(iso), toFake: ["Date"] });
  };
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    ["en", "Until 31 January", "The Winter Sale: up to 20% off"],
    ["ar", "حتى 31 يناير", "تخفيضات الشتاء: خصم حتى 20%"],
  ] as const)(
    "shows the sale with its end date, and the top bar's line, through the last day (%s)",
    async (locale, until, topBarLine) => {
      await saleEnding("2027-01-31");
      at("2027-01-31T21:59:59Z"); // 23:59:59 on 31 January in Egypt
      const html = await home(locale);
      expect(sections(html)).toContain("sale");
      expect(html).toContain(`>${until}</span>`);
      expect(html).toContain(topBarLine);
    },
  );

  it.each([
    ["en", "Until 31 January", "The Winter Sale"],
    ["ar", "حتى 31 يناير", "تخفيضات الشتاء"],
  ] as const)(
    "leaves the sale and the top bar's line out from 00:00 the next day (%s)",
    async (locale, until, saleName) => {
      await saleEnding("2027-01-31");
      at("2027-01-31T22:00:00Z"); // 00:00 on 1 February in Egypt
      const html = await home(locale);
      expect(sections(html)).toEqual(documentedOrder().filter((key) => key !== "sale"));
      expect(html).not.toContain(until);
      expect(html).not.toContain(saleName);
    },
  );
});

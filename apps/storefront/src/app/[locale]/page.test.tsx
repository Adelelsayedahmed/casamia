// @vitest-environment node
import { readFileSync } from "node:fs";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LocaleLayout from "./layout";
import HomePage, { revalidate } from "./page";

// T101, FR-027 to FR-031, FR-037: the homepage's sections in Adel's order, every photo described
// in both languages, prices in the page's language.
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });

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
});
afterEach(() => {
  vi.unstubAllEnvs();
});

/** The homepage's sections as docs/homepage-design.md "Homepage part 1" lists them. */
function documentedOrder(): string[] {
  const doc = readFileSync(
    new URL("../../../../../docs/homepage-design.md", import.meta.url),
    "utf8",
  );
  const line = /\*\*Order\*\*: ([^;]+);/.exec(doc.replace(/\n\s+/g, " "))?.[1] ?? "";
  const keys: Record<string, string> = {
    hero: "hero",
    "sale banner": "sale",
    Rooms: "rooms",
    "Mattresses banner": "mattress_banner",
    Storage: "storage",
    "For the table": "table",
    "Textiles & Decor": "textiles_decor",
    "Picked for you": "picked",
  };
  return line.split(", ").flatMap((name) => (name in keys ? [keys[name] as string] : []));
}

const sections = (html: string) => [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1]);

describe("homepage", () => {
  it("shows its sections in the order of docs/homepage-design.md", async () => {
    const order = documentedOrder();
    expect(order).toEqual([
      "hero",
      "sale",
      "rooms",
      "mattress_banner",
      "storage",
      "table",
      "textiles_decor",
      "picked",
    ]);
    expect(sections(await home("en"))).toEqual(order);
    expect(sections(await home("ar"))).toEqual(order);
  });

  it.each(["en", "ar"] as const)("describes every photo (alt text) in %s", async (locale) => {
    const html = await home(locale);
    const images = html.match(/<img [^>]*>/g) ?? [];
    expect(images.length).toBeGreaterThanOrEqual(4 + 3 + 4 + 1 + 2 + 3 + 2 + 4);
    for (const img of images) {
      const alt = /alt="([^"]*)"/.exec(img)?.[1] ?? "";
      expect(alt.trim(), img).not.toBe("");
      if (locale === "ar") expect(alt, img).toMatch(/[؀-ۿ]/);
    }
  });

  it.each([
    ["en", "Made by hand,", "Rooms", "All furniture", "EGP 48,000", "Shop mattresses"],
    ["ar", "مصنوع يدويًا،", "الغرف", "كل الأثاث", "48,000 ج.م", "تسوّق المراتب"],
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

  it("links the Textiles & Decor head row to the whole shop (its cards share no category)", async () => {
    const html = await home("en");
    const section = /data-section="textiles_decor"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    expect(section).toContain(">Shop all</a>");
  });

  it("is checked again every minute, so an ended sale goes away (FR-029)", () => {
    expect(revalidate).toBe(60);
  });
});

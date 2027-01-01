import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NavCategory } from "@/lib/catalog/navigation";
import type { Locale } from "@/i18n/locales";
import { navCategories } from "@/test/categories";
import { renderIn } from "@/test/intl";
import { Footer, type FooterProps, WIDE_COLUMNS } from "./Footer";

// T064, footer B (homepage-design.md): columns follow the admin's categories and stay readable
// however many there are (Adel, 11 Dec 2026, option B); no dead links.
function props(locale: Locale, patch: Partial<FooterProps> = {}): FooterProps {
  return {
    categories: navCategories(locale),
    shopLinks: [{ label: "Sale", href: "/sale" }],
    helpLinks: [
      { label: "Delivery", href: "/help/delivery" },
      { label: "Care", href: "/help/care" },
    ],
    contact: { whatsapp: "201234567890", instagram: "casamia.home" },
    newsletterLine: "New pieces and fabrics, once a month.",
    paymentBadges: ["visa", "mastercard", "meeza", "applepay", "valu"],
    year: 2027,
    ...patch,
  };
}

/** A footer column's links, by its heading. */
function column(title: string) {
  const heading = screen.getByRole("heading", { name: title });
  return within(heading.parentElement as HTMLElement)
    .getAllByRole("link")
    .map((a) => a.textContent);
}

describe("Footer", () => {
  it("has the newsletter, a column per group with sub-categories, More, Help and Contact", () => {
    renderIn("en", <Footer {...props("en")} />);
    expect(screen.getByRole("heading", { name: "Newsletter" })).toBeTruthy();
    expect(column("Furniture")).toEqual(["Living", "Bedroom", "Dining", "Entrance", "Outdoor"]);
    expect(column("Tableware")).toEqual(["Dinnerware", "Serveware", "Glassware"]);
    expect(column("Textiles")).toEqual(["Cushions", "Throws", "Bed linen"]);
    expect(column("Decor")).toEqual(["Mirrors", "Lighting", "Vases & objects"]);
    // The groups without sub-categories, then the extra shop links (shop structure A).
    expect(column("More")).toEqual(["Mattresses", "Sale"]);
    expect(column("Help")).toEqual(["Delivery", "Care"]);
    expect(column("Contact")).toEqual(["WhatsApp", "Instagram", "Showroom", "العربية"]);
  });

  it("follows the categories: a group that gains sub-categories gets its own column", () => {
    const [furniture, mattresses, ...rest] = navCategories("en") as [
      NavCategory,
      NavCategory,
      ...NavCategory[],
    ];
    const sleep = {
      ...mattresses,
      name: "Sleep",
      children: [{ ...mattresses, id: "m2", handle: "pillows", name: "Pillows", children: [] }],
    };
    const { container } = renderIn(
      "en",
      <Footer {...props("en", { categories: [furniture, sleep, ...rest] })} />,
    );
    expect(column("Sleep")).toEqual(["Pillows"]);
    expect(column("More")).toEqual(["Sale"]);
    // 5 groups with sub-categories + 3 = 8 columns: from 1440 px, 7 beside the newsletter and the
    // eighth on a second row under them, the newsletter spanning both rows.
    const grid = container.querySelector("footer > div") as HTMLElement;
    expect(grid.style.getPropertyValue("--columns")).toBe(String(WIDE_COLUMNS));
    expect(grid.style.getPropertyValue("--rows")).toBe("2");
  });

  it("puts the links in rows of 4 under the newsletter on smaller laptops, beside it from 1440 px", () => {
    const { container } = renderIn("en", <Footer {...props("en")} />);
    const grid = container.querySelector("footer > div") as HTMLElement;
    // Today's 4 groups with sub-categories + 3 = 7 columns, all in one row from 1440 px.
    expect(grid.style.getPropertyValue("--columns")).toBe("7");
    expect(grid.style.getPropertyValue("--rows")).toBe("1");
    expect(grid.className).toContain("desktop:grid-cols-4");
    expect(grid.className).toContain("wide:grid-cols-[2fr_repeat(var(--columns),minmax(0,1fr))]");
    const newsletter = screen
      .getByRole("heading", { name: "Newsletter" })
      .closest("footer > div > div") as HTMLElement;
    expect(newsletter.className).toContain("desktop:col-span-full");
    expect(newsletter.className).toContain("wide:col-span-1");
    expect(newsletter.className).toContain("wide:row-span-(--rows)");
  });

  it("keeps fewer columns than a full row in one row", () => {
    const [furniture, mattresses] = navCategories("en") as [NavCategory, NavCategory];
    const { container } = renderIn(
      "en",
      <Footer {...props("en", { categories: [furniture, mattresses] })} />,
    );
    const grid = container.querySelector("footer > div") as HTMLElement;
    expect(grid.style.getPropertyValue("--columns")).toBe("4"); // Furniture, More, Help, Contact
    expect(grid.style.getPropertyValue("--rows")).toBe("1");
  });

  it("links WhatsApp and Instagram, and hides each when empty (FR-025)", () => {
    renderIn("en", <Footer {...props("en")} />);
    expect(screen.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toBe(
      "https://wa.me/201234567890",
    );
    expect(screen.getByRole("link", { name: "Instagram" }).getAttribute("href")).toBe(
      "https://www.instagram.com/casamia.home/",
    );
  });

  it("hides WhatsApp and Instagram without a number or account", () => {
    renderIn("en", <Footer {...props("en", { contact: { whatsapp: "", instagram: "" } })} />);
    expect(column("Contact")).toEqual(["Showroom", "العربية"]);
  });

  it("shows the wordmark, © year, the 5 payment badges and Privacy · Terms", () => {
    renderIn("en", <Footer {...props("en")} />);
    expect(screen.getByText("CASAMIA").getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("© 2027 Casamia")).toBeTruthy();
    const badges = screen.getByRole("list", {
      name: "We accept Visa, Mastercard, meeza, Apple Pay, and valU",
    });
    expect(within(badges).getAllByRole("listitem")).toHaveLength(5);
    // Every badge is a logo since Adel's pick (15 Dec 2026); meeza and valU were words before.
    expect(badges.querySelectorAll("svg")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/en/privacy");
    expect(screen.getByRole("link", { name: "Terms" }).getAttribute("href")).toBe("/en/terms");
  });

  it("shows only the badges switched on, and none when all are off", () => {
    const { unmount } = renderIn(
      "ar",
      <Footer {...props("ar", { paymentBadges: ["meeza", "valu"] })} />,
    );
    expect(screen.getByRole("list", { name: "نقبل meeza وvalU" })).toBeTruthy();
    expect(screen.getByText("© 2027 كازاميا")).toBeTruthy();
    unmount();
    renderIn("en", <Footer {...props("en", { paymentBadges: [] })} />);
    expect(screen.queryByRole("list", { name: /We accept/ })).toBeNull();
  });

  it("draws every badge as its logo in one colour, with no words (Adel, 15 Dec 2026, option A)", () => {
    const all = ["visa", "mastercard", "meeza", "applepay", "valu", "souhoola", "seven"] as const;
    renderIn("en", <Footer {...props("en", { paymentBadges: [...all] })} />);
    const badges = screen.getByRole("list", {
      name: "We accept Visa, Mastercard, meeza, Apple Pay, valU, souhoola, and seven",
    });
    expect(badges.textContent).toBe("");
    const logos = [...badges.querySelectorAll("svg")];
    expect(logos).toHaveLength(all.length);
    for (const logo of logos) {
      expect(logo.getAttribute("aria-hidden")).toBe("true");
      expect(logo.getAttribute("fill")).toBe("currentColor");
      // No colour of its own: every fill and stroke drawn (not a mask's black and white) is the
      // badge's colour.
      const painted = [...logo.querySelectorAll("[fill], [stroke]")].filter(
        (e) => !e.closest("mask"),
      );
      const colours = painted.flatMap((e) => [e.getAttribute("fill"), e.getAttribute("stroke")]);
      expect(colours.filter((c) => c !== null && c !== "currentColor")).toEqual([]);
    }
    // souhoola outlines its letters as well; the others are filled only.
    expect(logos[5]?.querySelector("path")?.getAttribute("stroke")).toBe("currentColor");
    expect(logos[0]?.querySelector("path")?.getAttribute("stroke")).toBeNull();
  });

  it("cuts the card out of meeza's panel with a mask of its own", () => {
    renderIn("en", <Footer {...props("en", { paymentBadges: ["meeza"] })} />);
    const logo = screen.getByRole("list", { name: "We accept meeza" }).querySelector("svg");
    const mask = logo?.querySelector("mask");
    const id = mask?.getAttribute("id") ?? "";
    expect(id).toMatch(/^cut[a-zA-Z0-9]+$/);
    expect(logo?.querySelector("rect")?.getAttribute("mask")).toBe(`url(#${id})`);
    expect(mask?.querySelectorAll('path[fill="#000"]')).toHaveLength(2);
  });

  it("has no dead links: each goes to a built page or another site, none to coming soon (feature 006, FR-007)", () => {
    renderIn("ar", <Footer {...props("ar")} />);
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(
        /^(\/ar\/(help\/[a-z-]+|privacy|terms)|\/ar(#[a-z-]+)?|\/ar\/shop(\/[a-z-]+)?|\/ar\/sale|\/en|https:\/\/.+)$/,
      );
    }
  });

  it("takes the Contact column's Showroom link to the homepage's showroom (Adel, 11 Dec 2026)", () => {
    renderIn("en", <Footer {...props("en")} />);
    expect(screen.getByRole("link", { name: "Showroom" }).getAttribute("href")).toBe(
      "/en#showroom",
    );
  });
});

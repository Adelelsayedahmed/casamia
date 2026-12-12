import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/locales";
import { messages, renderIn } from "@/test/intl";
import { Showroom } from "./Showroom";

// T125, FR-035 (Adel, 11 Dec 2026, as in the mockup): a centred title and line, one wide photo
// (square on phones), then the address and opening hours from the site's content (admin content,
// not settings: Adel, 11 Dec 2026). One left empty is left out. The header's and footer's
// "Showroom" links scroll here (#showroom).
const image = {
  src: "/img/so-editorial.jpg",
  alt: "A long white sofa in a calm grey room at the showroom",
  focus: "18% 62%",
};
const line = {
  en: "Every piece, in person. Sit on it, touch the fabrics, and choose with our designer.",
  ar: "كل قطعة أمامك. اجلس عليها، والمس الأقمشة، واختر مع مصممنا.",
};
const details = {
  en: { address: "Your showroom address", hours: "Saturday to Thursday,\n11 am to 9 pm" },
  ar: { address: "عنوان المعرض", hours: "من السبت إلى الخميس،\n11 صباحًا حتى 9 مساءً" },
};

function renderShowroom(locale: Locale, address: string | null, hours: string | null) {
  renderIn(locale, <Showroom line={line[locale]} image={image} address={address} hours={hours} />);
  return messages[locale].home;
}

describe("Showroom", () => {
  it.each(["en", "ar"] as const)(
    "shows its title, line, photo, address and opening hours (%s)",
    (locale) => {
      const d = details[locale];
      const m = renderShowroom(locale, d.address, d.hours);
      const section = screen.getByRole("region", { name: m.showroom });
      expect(section.id).toBe("showroom");
      expect(section.dataset.section).toBe("showroom");
      expect(within(section).getByText(line[locale])).toBeTruthy();
      const photo = within(section).getByRole("img");
      expect(photo.getAttribute("alt")).toBe(image.alt);
      expect(photo.style.objectPosition).toBe("18% 62%");
      const terms = within(section)
        .getAllByRole("term")
        .map((t) => t.textContent);
      expect(terms).toEqual([m.address, m.hours]);
      const values = within(section).getAllByRole("definition");
      expect(values.map((v) => v.textContent)).toEqual([d.address, d.hours]);
      // The hours keep the line break the content gives.
      expect(values[1]?.className).toContain("whitespace-pre-line");
    },
  );

  it("leaves out an address or hours that is not set", () => {
    const m = renderShowroom("en", null, details.en.hours);
    expect(screen.getAllByRole("term").map((t) => t.textContent)).toEqual([m.hours]);
  });

  it("leaves out the whole row when neither is set", () => {
    renderShowroom("en", null, null);
    expect(screen.queryByRole("term")).toBeNull();
    expect(document.querySelector("dl")).toBeNull();
  });
});

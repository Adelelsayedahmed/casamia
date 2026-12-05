import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { NavCategory } from "@/content/source";
import { navCategories, renderIn } from "@/test/intl";
import { Header, SOLID_AFTER } from "./Header";

// T059, Header A and menu B (homepage-design.md): the shop words follow the admin's categories.
const links = [
  { label: "Made to measure", href: "/made-to-measure" },
  { label: "Showroom", href: "/showroom" },
  { label: "Sale", href: "/sale" },
];

function header() {
  return screen.getByRole("banner");
}
function mainNav() {
  return screen.getByRole("navigation", { name: "Main" });
}
function scrollTo(y: number) {
  act(() => {
    window.scrollTo(0, y);
    window.dispatchEvent(new Event("scroll"));
  });
}

describe("Header", () => {
  it("is solid on a page without a hero", () => {
    renderIn("en", <Header categories={navCategories("en")} links={links} />);
    expect(header().dataset.solid).toBe("true");
  });

  it("is transparent over a hero and turns solid after scrolling past most of it", () => {
    window.scrollTo(0, 0);
    const { unmount } = renderIn(
      "en",
      <Header categories={navCategories("en")} links={links} overHero />,
    );
    expect(header().dataset.solid).toBe("false");
    expect(header().className).toContain("text-white");
    scrollTo(window.innerHeight * SOLID_AFTER + 1);
    expect(header().dataset.solid).toBe("true");
    scrollTo(0);
    expect(header().dataset.solid).toBe("false");
    unmount();
    scrollTo(window.innerHeight); // no listener left behind
  });

  it("shows the group words in rank order, then the extra links", () => {
    renderIn("en", <Header categories={navCategories("en")} links={links} />);
    const words = within(mainNav())
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(words).toEqual([
      "Furniture",
      "Mattresses",
      "Tableware",
      "Textiles",
      "Decor",
      "Made to measure",
      "Showroom",
      "Sale",
    ]);
  });

  it("shows a renamed or reordered category as the admin left it", () => {
    const [furniture, ...rest] = navCategories("en") as [NavCategory, ...NavCategory[]];
    const renamed = [...rest, { ...furniture, name: "Furnishings" }];
    renderIn("en", <Header categories={renamed} links={[]} />);
    const words = within(mainNav())
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(words).toEqual(["Mattresses", "Tableware", "Textiles", "Decor", "Furnishings"]);
  });

  it("has Search, Account, Bag (0) and the language switch, in Arabic too", () => {
    renderIn("ar", <Header categories={navCategories("ar")} links={[]} />);
    for (const name of [
      "بحث",
      "حسابي",
      "الحقيبة (0)",
      "Read the site in English",
      "CASAMIA، الصفحة الرئيسية",
    ]) {
      expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
    }
    expect(screen.getByRole("button", { name: "القائمة" })).toBeTruthy();
  });

  it("opens the room cards when pointing at a group with rooms, solid over a hero", () => {
    renderIn("en", <Header categories={navCategories("en")} links={links} overHero />);
    fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
    const panel = screen.getByRole("region", { name: "Furniture: rooms" });
    expect(header().dataset.solid).toBe("true");
    expect(within(panel).getByRole("link", { name: "All furniture" }).getAttribute("href")).toBe(
      "/en/coming-soon",
    );
    const cards = within(panel)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(cards).toEqual([
      "LivingSofas, armchairs, TV units",
      "BedroomBeds, wardrobes, side tables",
      "DiningTables, chairs, sideboards",
      "OutdoorLounge and dining",
      "StorageShoe cabinets, bookcases",
    ]);
    expect(panel.querySelectorAll("img")).toHaveLength(5);
    expect(
      within(mainNav()).getByRole("link", { name: "Furniture" }).getAttribute("aria-expanded"),
    ).toBe("true");
    fireEvent.mouseLeave(mainNav());
    expect(screen.queryByRole("region", { name: "Furniture: rooms" })).toBeNull();
  });

  it("opens no panel for a group without rooms or an extra link", () => {
    renderIn("en", <Header categories={navCategories("en")} links={links} />);
    fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
    fireEvent.mouseEnter(within(mainNav()).getByText("Mattresses").closest("li") as Element);
    expect(screen.queryByRole("region")).toBeNull();
    expect(
      within(mainNav()).getByRole("link", { name: "Mattresses" }).hasAttribute("aria-expanded"),
    ).toBe(false);
    fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
    fireEvent.mouseEnter(within(mainNav()).getByText("Sale").closest("li") as Element);
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("opens with the keyboard and closes on Escape or when focus leaves", async () => {
    const user = userEvent.setup();
    renderIn(
      "ar",
      <Header categories={navCategories("ar")} links={[{ label: "المعرض", href: "/showroom" }]} />,
    );
    const nav = screen.getByRole("navigation", { name: "القائمة الرئيسية" });
    act(() => {
      within(nav).getByRole("link", { name: "الأثاث" }).focus();
    });
    const panel = screen.getByRole("region", { name: "الأثاث: الغرف" });
    expect(within(panel).getByRole("link", { name: "كل الأثاث" })).toBeTruthy();
    await user.tab(); // into the panel: "All" and the room cards come next
    expect(document.activeElement?.textContent).toBe("كل الأثاث");
    expect(screen.getByRole("region")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region")).toBeNull();
    act(() => {
      within(nav).getByRole("link", { name: "الأثاث" }).focus();
    });
    act(() => {
      within(nav).getByRole("link", { name: "المعرض" }).focus();
    });
    expect(screen.queryByRole("region")).toBeNull();
    act(() => {
      within(nav).getByRole("link", { name: "الأثاث" }).focus();
    });
    act(() => {
      (document.activeElement as HTMLElement).blur();
    });
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("shows a quiet tile for a room without a photo and no caption line without a caption", () => {
    const [furniture] = navCategories("en") as [NavCategory];
    const bare = {
      ...furniture,
      children: [
        {
          ...furniture,
          id: "r",
          handle: "hall",
          name: "Hall",
          imageUrl: null,
          caption: null,
          children: [],
        },
      ],
    };
    renderIn("en", <Header categories={[bare]} links={[]} />);
    fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
    const panel = screen.getByRole("region");
    expect(panel.querySelectorAll("img")).toHaveLength(0);
    expect(within(panel).getAllByRole("listitem")[0]?.textContent).toBe("Hall");
  });
});

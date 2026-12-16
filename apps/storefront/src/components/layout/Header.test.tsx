import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { NavCategory } from "@/lib/catalog/navigation";
import { navCategories } from "@/test/categories";
import { renderIn } from "@/test/intl";
import { Header } from "./Header";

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
  // Whether a page opens with a photo is read in the styles (globals.css `over-photo`), so the
  // browser tests check how it looks (e2e/listing.spec.ts); here, what the header asks for.
  it("is solid where nothing opens the page, and over a photo asks to be see-through", () => {
    renderIn("en", <Header categories={navCategories("en")} links={links} />, "/en/coming-soon");
    const classes = header().className.split(" ");
    expect(classes).toEqual(expect.arrayContaining(["sticky", "top-0", "bg-paper", "text-ink"]));
    expect(classes).toEqual(
      expect.arrayContaining([
        "over-photo:fixed",
        "over-photo:top-9", // under the top bar
        "over-photo:bg-transparent",
        "over-photo:text-white",
        "over-photo:header-shade", // readable over bright photos
      ]),
    );
    scrollTo(window.innerHeight * 5);
    expect(header().dataset.solid).toBe("false"); // no photo to leave behind
  });

  it("sits at the top of the window over the photo when there is no top bar", () => {
    window.scrollTo(0, 0);
    renderIn("en", <Header categories={navCategories("en")} links={links} topBar={false} />, "/en");
    expect(header().className).toContain("top-0");
    expect(header().className).not.toContain("top-9");
  });

  it.each([
    ["en", 0.7], // the homepage's hero
    ["ar", 0.5], // a shop page's photo
  ] as const)(
    "turns solid after the share of the window the photo gives (%s, %d)",
    (locale, share) => {
      window.scrollTo(0, 0);
      const { unmount } = renderIn(
        locale,
        <>
          <Header categories={navCategories(locale)} links={links} />
          <section data-photo-top={share} />
        </>,
      );
      scrollTo(window.innerHeight * share - 1);
      expect(header().dataset.solid).toBe("false");
      scrollTo(window.innerHeight * share + 1);
      expect(header().dataset.solid).toBe("true");
      expect(header().className).not.toContain("top-9"); // the top bar has scrolled away
      expect(header().className).not.toContain("header-shade");
      scrollTo(0);
      expect(header().dataset.solid).toBe("false");
      unmount();
      scrollTo(window.innerHeight); // no listener left behind
    },
  );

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
    window.scrollTo(0, 0);
    renderIn("en", <Header categories={navCategories("en")} links={links} />, "/en");
    fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
    const panel = screen.getByRole("region", { name: "Furniture: rooms" });
    expect(header().dataset.solid).toBe("true");
    expect(within(panel).getByRole("link", { name: "All Furniture" }).getAttribute("href")).toBe(
      "/en/shop/furniture",
    );
    const cards = within(panel)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(cards).toEqual([
      "LivingSofas, armchairs, TV units, bookcases",
      "BedroomBeds, wardrobes, side tables",
      "DiningTables, chairs, sideboards",
      "EntranceShoe cabinets, consoles, benches",
      "OutdoorLounge and dining",
    ]);
    expect(panel.querySelectorAll("img")).toHaveLength(5);
    for (const img of panel.querySelectorAll("img")) {
      // The photos grow on pointing only when motion is allowed (SC-007), as everywhere else.
      expect(img.className.split(" ")).toContain("motion-safe:group-hover:scale-[1.03]");
      expect(img.className.split(" ")).not.toContain("group-hover:scale-[1.03]");
    }
    expect(
      within(mainNav()).getByRole("link", { name: "Furniture" }).getAttribute("aria-expanded"),
    ).toBe("true");
    fireEvent.pointerLeave(mainNav(), { pointerType: "touch" }); // the end of a tap
    expect(screen.getByRole("region", { name: "Furniture: rooms" })).toBeTruthy();
    fireEvent.pointerLeave(mainNav(), { pointerType: "mouse" });
    expect(screen.queryByRole("region", { name: "Furniture: rooms" })).toBeNull();
  });

  it("opens the room cards on the first tap on a touch screen, and follows the link on the next", () => {
    renderIn("en", <Header categories={navCategories("en")} links={links} />);
    const furniture = within(mainNav()).getByRole("link", { name: "Furniture" });
    fireEvent.pointerDown(furniture, { pointerType: "touch" });
    expect(fireEvent.click(furniture)).toBe(false); // the link is not followed
    expect(screen.getByRole("region", { name: "Furniture: rooms" })).toBeTruthy();
    fireEvent.pointerDown(furniture, { pointerType: "touch" });
    expect(fireEvent.click(furniture)).toBe(true);
  });

  it("follows the link at once for a mouse, the keyboard, or a group without rooms", () => {
    renderIn("en", <Header categories={navCategories("en")} links={links} />);
    const furniture = within(mainNav()).getByRole("link", { name: "Furniture" });
    fireEvent.pointerDown(furniture, { pointerType: "mouse" });
    expect(fireEvent.click(furniture)).toBe(true);
    fireEvent.pointerLeave(mainNav(), { pointerType: "mouse" });
    fireEvent.pointerDown(furniture, { pointerType: "touch" });
    expect(fireEvent.click(furniture)).toBe(false);
    fireEvent.pointerLeave(mainNav(), { pointerType: "mouse" });
    expect(fireEvent.click(furniture)).toBe(true); // Enter on the focused word: no touch first
    const mattresses = within(mainNav()).getByRole("link", { name: "Mattresses" });
    fireEvent.pointerDown(mattresses, { pointerType: "touch" });
    expect(fireEvent.click(mattresses)).toBe(true);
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

  it.each([
    [1, 5],
    [3, 5],
    [5, 5],
    [7, 7],
    [8, 8],
    [11, 8],
  ])(
    "lays %i room cards in %i columns: Furniture's size up to 5, one line up to 8 (code review, 15 Dec 2026)",
    (count, columns) => {
      const [furniture] = navCategories("en") as [NavCategory];
      const room = furniture.children[0] as NavCategory;
      const group = {
        ...furniture,
        children: Array.from({ length: count }, (_, i) => ({ ...room, id: `r${String(i)}` })),
      };
      renderIn("en", <Header categories={[group]} links={[]} />);
      fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
      const grid = within(screen.getByRole("region")).getByRole("list");
      expect(grid.style.getPropertyValue("--cols")).toBe(String(columns));
      expect(grid.className).toContain("grid-cols-[repeat(var(--cols),minmax(0,1fr))]");
    },
  );

  it("gives a small group's cards the size of the largest group's", () => {
    const [furniture, ...rest] = navCategories("en") as [NavCategory, ...NavCategory[]];
    const room = furniture.children[0] as NavCategory;
    const children = [...furniture.children, { ...room, id: "sixth", handle: "sixth" }];
    renderIn("en", <Header categories={[{ ...furniture, children }, ...rest]} links={[]} />);
    for (const group of ["Furniture", "Decor"]) {
      fireEvent.mouseEnter(within(mainNav()).getByText(group).closest("li") as Element);
      const grid = within(screen.getByRole("region")).getByRole("list");
      expect(grid.style.getPropertyValue("--cols"), group).toBe("6");
    }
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

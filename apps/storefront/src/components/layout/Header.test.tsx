import { act, createEvent, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { NavCategory } from "@/lib/catalog/navigation";
import { navCategories, navPieces as pieces } from "@/test/categories";
import { renderIn, testRouter } from "@/test/intl";
import { Header } from "./Header";

// T059, Header A, and menu A of 16 Dec 2026 (homepage-design.md): the shop words follow the
// admin's categories; each room in a group's menu is shown by one whole piece.
const links = [
  { label: "Made to measure", href: "/made-to-measure" },
  { label: "Showroom", href: "/showroom" },
  { label: "Sale", href: "/sale" },
];

const rooms = [{ id: "pcat_living", handle: "living", name: "Living" }];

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
    renderIn(
      "en",
      <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={links} />,
      "/en/coming-soon",
    );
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
    renderIn(
      "en",
      <Header
        rooms={rooms}
        pieces={pieces}
        categories={navCategories("en")}
        links={links}
        topBar={false}
      />,
      "/en",
    );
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
          <Header rooms={rooms} pieces={pieces} categories={navCategories(locale)} links={links} />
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
    renderIn(
      "en",
      <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={links} />,
    );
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
    renderIn("en", <Header rooms={rooms} pieces={pieces} categories={renamed} links={[]} />);
    const words = within(mainNav())
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(words).toEqual(["Mattresses", "Tableware", "Textiles", "Decor", "Furnishings"]);
  });

  it("has Search, Account, Bag (0) and the language switch, in Arabic too", () => {
    renderIn(
      "ar",
      <Header rooms={rooms} pieces={pieces} categories={navCategories("ar")} links={[]} />,
    );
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

  it("shows each room by its piece when pointing at a group with rooms, solid over a hero", () => {
    window.scrollTo(0, 0);
    renderIn(
      "en",
      <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={links} />,
      "/en",
    );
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
    const photos = [...panel.querySelectorAll("img")];
    expect(photos.map((img) => /p-[a-z]+/.exec(decodeURIComponent(img.src))?.[0])).toEqual([
      "p-living",
      "p-bedroom",
      "p-dining",
      "p-entrance",
      "p-outdoor",
    ]);
    expect(panel.className.split(" ")).toContain("bg-tile"); // one solid tone
    for (const img of photos) {
      const classes = img.className.split(" ");
      expect(img.alt).toBe(""); // the name is next to it
      expect(classes).toEqual(expect.arrayContaining(["object-contain", "mix-blend-multiply"]));
      // The photos grow on pointing only when motion is allowed (SC-007), as everywhere else.
      expect(classes).toContain("motion-safe:group-hover:scale-[1.03]");
      expect(classes).not.toContain("group-hover:scale-[1.03]");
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
    renderIn(
      "en",
      <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={links} />,
    );
    const furniture = within(mainNav()).getByRole("link", { name: "Furniture" });
    fireEvent.pointerDown(furniture, { pointerType: "touch" });
    expect(fireEvent.click(furniture)).toBe(false); // the link is not followed
    expect(screen.getByRole("region", { name: "Furniture: rooms" })).toBeTruthy();
    fireEvent.pointerDown(furniture, { pointerType: "touch" });
    expect(fireEvent.click(furniture)).toBe(true);
  });

  it("follows the link at once for a mouse, the keyboard, or a group without rooms", () => {
    renderIn(
      "en",
      <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={links} />,
    );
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
    renderIn(
      "en",
      <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={links} />,
    );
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
      <Header
        rooms={rooms}
        pieces={pieces}
        categories={navCategories("ar")}
        links={[{ label: "المعرض", href: "/showroom" }]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "القائمة الرئيسية" });
    act(() => {
      within(nav).getByRole("link", { name: "الأثاث" }).focus();
    });
    const panel = screen.getByRole("region", { name: "الأثاث: الغرف" });
    expect(within(panel).getByRole("link", { name: "كل الأثاث" })).toBeTruthy();
    await user.tab(); // into the panel: the rooms come next, then "All"
    expect(document.activeElement?.textContent).toContain("المعيشة");
    within(panel).getByRole("link", { name: "كل الأثاث" }).focus();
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
    [1, 1],
    [3, 3],
    [6, 6],
    [8, 8],
    [11, 8],
  ])(
    "lays %i rooms in %i columns in the middle: one line up to 8 (menu A, 16 Dec 2026)",
    (count, columns) => {
      const [furniture] = navCategories("en") as [NavCategory];
      const room = furniture.children[0] as NavCategory;
      const group = {
        ...furniture,
        children: Array.from({ length: count }, (_, i) => ({ ...room, id: `r${String(i)}` })),
      };
      renderIn("en", <Header rooms={rooms} pieces={pieces} categories={[group]} links={[]} />);
      fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
      const grid = within(screen.getByRole("region")).getByRole("list");
      expect(grid.style.getPropertyValue("--cols")).toBe(String(columns));
      expect(grid.className.split(" ")).toEqual(
        expect.arrayContaining([
          "grid-cols-[repeat(var(--cols),minmax(0,320px))]",
          "justify-center",
        ]),
      );
    },
  );

  describe("a group whose rooms have no photo of a piece", () => {
    const openFurniture = (
      shown: Record<string, string>,
      change: (room: NavCategory) => NavCategory = (room) => room,
    ) => {
      const [furniture] = navCategories("en") as [NavCategory];
      const group = { ...furniture, children: furniture.children.map(change) };
      renderIn("en", <Header rooms={rooms} pieces={shown} categories={[group]} links={[]} />);
      fireEvent.mouseEnter(within(mainNav()).getByText("Furniture").closest("li") as Element);
      return screen.getByRole("region");
    };

    it("keeps the place of a room without one beside the others", () => {
      const panel = openFurniture({ pcat_bedroom: "http://localhost:9000/static/p-bedroom.jpg" });
      expect(panel.querySelectorAll("img")).toHaveLength(1);
      expect(panel.querySelectorAll(".aspect-\\[3\\/2\\]")).toHaveLength(5);
    });

    it("shows the names alone when no room has one (the backend is down, or no pieces yet)", () => {
      const panel = openFurniture({});
      expect(panel.querySelectorAll(".aspect-\\[3\\/2\\]")).toHaveLength(0);
      expect(within(panel).getAllByRole("listitem")).toHaveLength(5);
      expect(within(panel).getByRole("link", { name: "All Furniture" })).toBeTruthy();
    });

    it("shows no caption line for a room without a caption", () => {
      const panel = openFurniture({}, (room) => ({ ...room, caption: null }));
      expect(within(panel).getAllByRole("listitem")[0]?.textContent).toBe("Living");
    });
  });

  // T100, search A (Adel, 17 Dec 2026): Search opens a panel under the header.
  describe("Search", () => {
    const draw = () => {
      window.scrollTo(0, 0);
      renderIn(
        "en",
        <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={[]} />,
      );
      return { user: userEvent.setup(), search: screen.getByRole("link", { name: "Search" }) };
    };

    it("opens the panel under a solid header, the shop's menus at rest, and closes it again", async () => {
      const { user, search } = draw();
      expect(search.getAttribute("href")).toBe("/en/search"); // before the page's scripts load
      expect(search.getAttribute("aria-haspopup")).toBe("dialog");
      expect(search.getAttribute("aria-expanded")).toBe("false");
      await user.click(search);
      const panel = screen.getByRole("dialog", { name: "Search" });
      expect(header().contains(panel)).toBe(true);
      expect(within(panel).getByRole("link", { name: "Living" })).toBeTruthy();
      expect(search.getAttribute("aria-expanded")).toBe("true");
      expect(header().dataset.solid).toBe("true");
      expect(document.querySelector("nav")?.closest("[inert]")).not.toBeNull();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(search);
      expect(header().dataset.solid).toBe("false");
      expect(document.querySelector("nav")?.closest("[inert]")).toBeNull();
    });

    it("leads to the results: focus goes to the page, not back to Search", async () => {
      window.scrollTo(0, 0);
      renderIn(
        "en",
        <>
          <Header rooms={rooms} pieces={pieces} categories={navCategories("en")} links={[]} />
          <main id="main" tabIndex={-1} />
        </>,
        "/en",
        testRouter(vi.fn()),
      );
      const user = userEvent.setup();
      await user.click(screen.getByRole("link", { name: "Search" }));
      await user.keyboard("sofa{Enter}");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole("main"));
    });

    it("closes on a second click on Search", async () => {
      const { user, search } = draw();
      await user.click(search);
      await user.click(search);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it.each(["ctrlKey", "metaKey", "shiftKey"])(
      "leaves a click with %s to the browser: the search page in a new tab or window",
      (key) => {
        const { search } = draw();
        const click = createEvent.click(search, { [key]: true });
        // The browser would go there: the test's page stays where it is.
        document.addEventListener(
          "click",
          (event) => {
            event.preventDefault();
          },
          { once: true },
        );
        fireEvent(search, click);
        expect(screen.queryByRole("dialog")).toBeNull();
      },
    );

    it("opens from the phone menu, which closes; the menu closes the search in turn", async () => {
      const { user } = draw();
      const menu = screen.getByRole("button", { name: "Menu" });
      await user.click(menu);
      const dialog = screen.getByRole("dialog", { name: "Menu" });
      await user.click(within(dialog).getByRole("link", { name: "Search" }));
      expect(screen.getAllByRole("dialog").map((d) => d.getAttribute("aria-label"))).toEqual([
        "Search",
      ]);
      expect(document.activeElement).toBe(screen.getByRole("searchbox"));
      await user.click(menu);
      expect(screen.getAllByRole("dialog").map((d) => d.getAttribute("aria-label"))).toEqual([
        "Menu",
      ]);
      await user.keyboard("{Escape}");
      expect(document.activeElement).toBe(menu);
      expect(document.body.style.overflow).toBe("");
    });
  });
});

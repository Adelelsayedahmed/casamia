import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { NavCategory } from "@/lib/catalog/navigation";
import { navCategories, navPieces } from "@/test/categories";
import { renderIn } from "@/test/intl";
import { PhoneMenu } from "./PhoneMenu";

// T060, phone menu B (homepage-design.md): full screen, focus kept inside, Escape and links
// close it, focus goes back to "Menu".
const links = [
  { label: "Made to measure", href: "/made-to-measure" },
  { label: "Showroom", href: "/showroom" },
];

/** What the header does when the menu opens, and on a tap on Search (Header.test.tsx). */
const calls = { onOpen: vi.fn(), onSearch: vi.fn() };

async function openMenu(locale: "en" | "ar" = "en") {
  const user = userEvent.setup();
  renderIn(
    locale,
    <PhoneMenu {...calls} pieces={navPieces} categories={navCategories(locale)} links={links} />,
  );
  const button = screen.getByRole("button", { name: locale === "en" ? "Menu" : "القائمة" });
  await user.click(button);
  return { user, button, dialog: screen.getByRole("dialog") };
}

describe("PhoneMenu", () => {
  it("shows each room by one whole piece on the solid tone (Adel, 16 Dec 2026)", async () => {
    const { user, dialog } = await openMenu();
    await user.click(within(dialog).getByRole("button", { name: "Furniture" }));
    const photos = [...dialog.querySelectorAll("img")];
    expect(photos.map((img) => /p-[a-z]+/.exec(decodeURIComponent(img.src))?.[0])).toEqual([
      "p-living",
      "p-bedroom",
      "p-dining",
      "p-entrance",
      "p-outdoor",
    ]);
    for (const img of photos) {
      expect(img.className).toContain("object-contain mix-blend-multiply");
      expect(img.parentElement?.className).toContain("bg-tile aspect-square");
    }
  });

  it.each([
    ["keeps the place of a room without one", { pcat_dining: "http://localhost:9000/x.jpg" }, 1, 5],
    ["shows the names alone when no room has one", {}, 0, 0],
  ])("%s", async (_, pieces: Record<string, string>, photos, tiles) => {
    const user = userEvent.setup();
    renderIn(
      "en",
      <PhoneMenu {...calls} pieces={pieces} categories={navCategories("en")} links={[]} />,
    );
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Furniture" }));
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(5);
    expect(dialog.querySelectorAll("img")).toHaveLength(photos);
    expect(dialog.querySelectorAll(".bg-tile")).toHaveLength(tiles);
  });

  it("opens full screen with the groups, the extra links, the language switch, Search and Account", async () => {
    const { button, dialog } = await openMenu();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.id).toBe(button.getAttribute("aria-controls"));
    expect(dialog.className).toContain("fixed inset-0");
    expect(dialog.parentElement).toBe(document.body); // above the top bar and header
    expect(document.body.style.overflow).toBe("hidden");
    const names = within(dialog)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(names).toEqual([
      "Furniture",
      "Mattresses",
      "Tableware",
      "Textiles",
      "Decor",
      "Made to measure",
      "Showroom",
    ]);
    expect(within(dialog).getByRole("button", { name: "Furniture" })).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: "Mattresses" }).getAttribute("href")).toBe(
      "/en/shop/mattresses",
    );
    for (const name of ["اقرأ الموقع بالعربية", "Search", "Account"]) {
      expect(within(dialog).getByRole("link", { name })).toBeTruthy();
    }
  });

  it("puts focus inside and keeps it there", async () => {
    const { user, dialog } = await openMenu();
    expect(dialog.contains(document.activeElement)).toBe(true);
    for (let i = 0; i < 20; i++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it("closes on Escape after a click on its text, not on a link", async () => {
    const { user, button } = await openMenu();
    await user.click(screen.getByRole("dialog"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("closes on Escape and gives focus back to Menu", async () => {
    const { user, button } = await openMenu();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.body.style.overflow).toBe("");
  });

  it("closes with Close", async () => {
    const { user, button, dialog } = await openMenu();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("closes when a link is followed", async () => {
    const { user, button, dialog } = await openMenu();
    const link = within(dialog).getByRole("link", { name: "Showroom" });
    link.addEventListener("click", (event) => {
      event.preventDefault(); // stay on the test page
    });
    await user.click(link);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("stays open when the page around a link is clicked", async () => {
    const { user, dialog } = await openMenu();
    await user.click(within(dialog).getAllByRole("list")[0] as HTMLElement);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("slides in the rooms of a group with Back and All, then goes back to that group", async () => {
    const { user, dialog } = await openMenu("ar");
    await user.click(within(dialog).getByRole("button", { name: "الأثاث" }));
    const back = within(dialog).getByRole("button", { name: "رجوع" });
    expect(document.activeElement).toBe(back);
    expect(within(dialog).getByRole("heading", { name: "الأثاث" })).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: "كل الأثاث" })).toBeTruthy();
    const tiles = within(dialog)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(tiles).toEqual(["المعيشة", "غرفة النوم", "السفرة", "المدخل", "الخارجي"]);
    expect(dialog.querySelectorAll("img")).toHaveLength(5);
    await user.click(back);
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "الأثاث" }));
  });

  it("goes back to a group whose handle the admin wrote with quotes or a backslash", async () => {
    const [furniture, ...others] = navCategories("en") as [NavCategory, ...NavCategory[]];
    const user = userEvent.setup();
    renderIn(
      "en",
      <PhoneMenu
        {...calls}
        pieces={navPieces}
        categories={[{ ...furniture, handle: 'sofa"s\\x' }, ...others]}
        links={links}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Furniture" }));
    await user.click(within(dialog).getByRole("button", { name: "Back" }));
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Furniture" }));
  });

  it("writes the group's name in All as the admin wrote it", async () => {
    const { user, dialog } = await openMenu();
    await user.click(within(dialog).getByRole("button", { name: "Furniture" }));
    expect(within(dialog).getByRole("link", { name: "All Furniture" })).toBeTruthy();
    expect(within(dialog).queryByRole("link", { name: "All furniture" })).toBeNull();
  });

  it("starts on the first screen when opened again", async () => {
    const { user, button, dialog } = await openMenu();
    await user.click(within(dialog).getByRole("button", { name: "Furniture" }));
    await user.keyboard("{Escape}");
    await user.click(button);
    expect(within(screen.getByRole("dialog")).queryByRole("button", { name: "Back" })).toBeNull();
  });
});

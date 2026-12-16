import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { use, useState } from "react";
import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/locales";
import { type Facets, listing } from "@/lib/catalog/listing";
import { type CatalogueProduct, toCatalogueProduct } from "@/lib/catalog/snapshot";
import { renderIn, testRouter } from "@/test/intl";
import { storeProducts } from "@/test/products";
import { Filters } from "./Filters";

// T039, FR-029, SC-007, filters A (docs/homepage-design.md "Shop pages"). The test shop: Zamalek
// sofa (green, velvet, 200 cm, EGP 44,200, ready to ship), Nile sofa (cream, oak, 220 and 260 cm,
// EGP 68,000), Siwa bookcase (oak, EGP 31,000) and Fayoum plates (EGP 1,450).
const shop = (locale: Locale) =>
  storeProducts(locale).map((p) => toCatalogueProduct(p, locale) as CatalogueProduct);

/** Every address the filters went to. */
let visited: string[] = [];

interface PageProps {
  locale: Locale;
  start: string;
  pieces: CatalogueProduct[];
  /** Holds each new page back until it is called, as a slow network does. */
  answer?: Promise<void>;
}

/** The filters on a page that follows its address, as the server draws it. */
function Page({ locale, start, pieces, answer }: PageProps) {
  const [address, setAddress] = useState<Promise<string> | string>(start);
  const shown = typeof address === "string" ? address : use(address);
  const [router] = useState(() =>
    testRouter((href) => {
      visited.push(href);
      setAddress(answer === undefined ? href : answer.then(() => href));
    }),
  );
  const [basePath = "", search] = shown.split("?");
  const { query, facets, total, products } = listing(
    pieces,
    Object.fromEntries(new URLSearchParams(search)),
    locale,
  );
  return (
    <AppRouterContext.Provider value={router}>
      <Filters basePath={basePath} query={query} facets={facets as Facets} total={total} />
      <ul aria-label="Pieces">
        {products.map((p) => (
          <li key={p.id}>{p.name}</li>
        ))}
      </ul>
    </AppRouterContext.Provider>
  );
}

function draw(search = "", options: Partial<PageProps> = {}) {
  visited = [];
  const locale = options.locale ?? "en";
  renderIn(
    locale,
    <Page locale={locale} start={`/${locale}/shop${search}`} pieces={shop(locale)} {...options} />,
  );
  return userEvent.setup();
}

const names = () =>
  within(screen.getByRole("list", { name: "Pieces" }))
    .queryAllByRole("listitem")
    .map((li) => li.textContent);
// The button holds both wordings, the computer's and the phone's; the styles show one of them.
const opener = () => screen.getByRole("button", { name: /Filter and sort/ });
const panel = () => screen.getByRole("dialog", { name: /Filter/ });
const openPanel = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(opener());
  return within(panel());
};
const visitedLast = () => visited.at(-1);

describe("Filters: the row", () => {
  it("has the Filter button, how many pieces are left and the sort, and no chips", () => {
    draw();
    expect(opener().textContent).toBe("FilterFilter and sort");
    expect(opener().getAttribute("aria-haspopup")).toBe("dialog");
    expect(screen.getByRole("status").textContent).toBe("4 pieces");
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Sort" }).value).toBe("owner");
    expect(screen.queryByRole("link", { name: "Clear filters" })).toBeNull();
  });

  it("shows each chosen filter with a way to remove it, and how many there are", () => {
    draw("?sort=newest&price=1000-70000&colour=ptag_cream&material=ptag_oak&size=220%20cm");
    expect(opener().textContent).toBe("Filter (4)Filter and sort (4)");
    expect(names()).toEqual(["Nile sofa"]);
    const without = (name: string) =>
      screen.getByRole("link", { name: `Remove filter: ${name}` }).getAttribute("href");
    expect(without("EGP 1,000 to EGP 70,000")).toBe(
      "/en/shop?sort=newest&colour=ptag_cream&material=ptag_oak&size=220%20cm",
    );
    expect(without("Cream")).toBe(
      "/en/shop?sort=newest&price=1000-70000&material=ptag_oak&size=220%20cm",
    );
    expect(without("Oak")).toBe(
      "/en/shop?sort=newest&price=1000-70000&colour=ptag_cream&size=220%20cm",
    );
    expect(without("220 cm")).toBe(
      "/en/shop?sort=newest&price=1000-70000&colour=ptag_cream&material=ptag_oak",
    );
    expect(screen.getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe(
      "/en/shop?sort=newest",
    );
  });

  it.each([
    ["en", "?price=40000-", "Remove filter: From EGP 40,000"],
    ["en", "?price=-40000", "Remove filter: Up to EGP 40,000"],
    ["en", "?ready=1", "Remove filter: Ready to ship"],
    ["ar", "?price=40000-", "إزالة التصفية: من 40,000 ج.م"],
    ["ar", "?colour=ptag_green", "إزالة التصفية: أخضر"],
  ] as const)("names the filter of an open range or a switch (%s %s)", (locale, search, name) => {
    draw(search, { locale });
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(`/${locale}/shop`);
  });

  it.each(["Remove filter: Cream", "Clear filters"])(
    "moves the keyboard's place to the Filter button when '%s' goes away with its filter",
    async (name) => {
      const user = draw("?colour=ptag_cream");
      const link = screen.getByRole("link", { name });
      link.addEventListener("click", (event) => {
        event.preventDefault(); // stay on the test page
      });
      await user.click(link);
      expect(document.activeElement).toBe(opener());
    },
  );
});

describe("Filters: the panel", () => {
  it("opens over a still page with focus inside, and offers only what the pieces have", async () => {
    const user = draw();
    const dialog = await openPanel(user);
    expect(panel().parentElement?.parentElement).toBe(document.body);
    expect(panel().contains(document.activeElement)).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    const group = (name: string) =>
      within(dialog.getByRole("group", { name }))
        .getAllByRole("checkbox")
        .map((box) => box.closest("label")?.textContent);
    expect(group("Colour")).toEqual(["Cream", "Green"]);
    expect(group("Material")).toEqual(["Oak", "Velvet"]);
    expect(group("Size")).toEqual(["200 cm", "220 cm", "260 cm"]);
    expect(dialog.getByRole("textbox", { name: "From" }).getAttribute("placeholder")).toBe("1,450");
    expect(dialog.getByRole("textbox", { name: "To" }).getAttribute("placeholder")).toBe("68,000");
    expect(dialog.getByRole("switch", { name: "Ready to ship" })).toBeTruthy();
  });

  it("leaves out the groups no piece on the page has", async () => {
    const plates = shop("en").filter((p) => p.handle === "fayoum-plates");
    const dialog = await openPanel(draw("", { pieces: plates }));
    expect(dialog.getAllByRole("group").map((g) => g.querySelector("h3")?.textContent)).toEqual([
      "Sort",
      "Price",
    ]);
    expect(dialog.queryByRole("switch")).toBeNull();
  });

  it.each([
    ["Close", (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByText("Close"))],
    [
      "Show 4 pieces",
      (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByText("Show 4 pieces")),
    ],
    ["Escape", (u: ReturnType<typeof userEvent.setup>) => u.keyboard("{Escape}")],
    [
      "the dimmed page",
      (u: ReturnType<typeof userEvent.setup>) =>
        u.click(document.querySelector("[data-backdrop]") as HTMLElement),
    ],
  ])("closes with %s and gives focus back to Filter", async (_, close) => {
    const user = draw();
    const dialog = await openPanel(user);
    await user.click(dialog.getByRole("heading", { name: /Filter/ })); // text, not a control
    await user.keyboard("a"); // any other key leaves it open
    expect(panel()).toBeTruthy();
    await close(user);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener());
    expect(document.body.style.overflow).toBe("");
    expect(visited).toEqual([]);
  });

  it("filters as values are ticked: any of one kind, and every kind at once", async () => {
    const user = draw("?shown=48");
    const dialog = await openPanel(user);
    await user.click(dialog.getByRole("checkbox", { name: "Oak" }));
    expect(visitedLast()).toBe("/en/shop?material=ptag_oak"); // back to the first 24
    expect(names()).toEqual(["Nile sofa", "Siwa bookcase"]);
    await user.click(dialog.getByRole("checkbox", { name: "Velvet" }));
    expect(names()).toEqual(["Nile sofa", "Zamalek sofa", "Siwa bookcase"]);
    await user.click(dialog.getByRole("checkbox", { name: "Cream" }));
    await user.click(dialog.getByRole("checkbox", { name: "220 cm" }));
    expect(visitedLast()).toBe(
      "/en/shop?colour=ptag_cream&material=ptag_oak,ptag_velvet&size=220%20cm",
    );
    expect(names()).toEqual(["Nile sofa"]);
    expect(dialog.getByRole("button", { name: "Show 1 piece" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("1 piece");
    await user.click(dialog.getByRole("checkbox", { name: "Velvet" })); // off again
    expect(visitedLast()).toBe("/en/shop?colour=ptag_cream&material=ptag_oak&size=220%20cm");
    expect(dialog.getByRole<HTMLInputElement>("checkbox", { name: "Velvet" }).checked).toBe(false);
  });

  it("keeps only pieces ready to ship while the switch is on", async () => {
    const user = draw();
    const dialog = await openPanel(user);
    await user.click(dialog.getByRole("switch", { name: "Ready to ship" }));
    expect(visitedLast()).toBe("/en/shop?ready=1");
    expect(names()).toEqual(["Zamalek sofa"]);
    await user.click(dialog.getByRole("switch", { name: "Ready to ship" }));
    expect(visitedLast()).toBe("/en/shop");
    expect(names()).toHaveLength(4);
  });

  it("works from the keyboard alone", async () => {
    const user = draw();
    opener().focus();
    await user.keyboard("{Enter}");
    const dialog = within(panel());
    while (document.activeElement !== dialog.getByRole("checkbox", { name: "Green" })) {
      await user.tab();
      expect(panel().contains(document.activeElement)).toBe(true);
    }
    await user.keyboard(" ");
    expect(names()).toEqual(["Zamalek sofa"]);
    expect(document.activeElement).toBe(dialog.getByRole("checkbox", { name: "Green" }));
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(opener());
  });

  it("clears every filter, keeps the sort and stays open with focus inside", async () => {
    const user = draw("?sort=price-asc&price=30000-&ready=1");
    const dialog = await openPanel(user);
    await user.click(dialog.getByRole("button", { name: "Clear filters" }));
    expect(visitedLast()).toBe("/en/shop?sort=price-asc");
    expect(names()).toEqual(["Fayoum plates", "Siwa bookcase", "Zamalek sofa", "Nile sofa"]);
    expect(dialog.getByRole<HTMLInputElement>("textbox", { name: "From" }).value).toBe("");
    expect(panel().contains(document.activeElement)).toBe(true);
  });

  it("shows a choice at once and adds the next one to it while the list is on its way", async () => {
    let arrive: () => void = () => undefined;
    const answer = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    const user = draw("", { answer });
    const dialog = await openPanel(user);
    const box = (name: string) => dialog.getByRole<HTMLInputElement>("checkbox", { name });
    // The page waits for its new list, as it does for the server's, so each click is awaited whole.
    await act(() => user.click(box("Cream")));
    expect(box("Cream").checked).toBe(true);
    expect(names()).toHaveLength(4); // not here yet
    await act(() => user.click(box("Green")));
    expect(visited).toEqual([
      "/en/shop?colour=ptag_cream",
      "/en/shop?colour=ptag_cream,ptag_green",
    ]);
    expect(names()).toHaveLength(4);
    await act(async () => {
      arrive();
      await answer;
    });
    await waitFor(() => {
      expect(names()).toEqual(["Nile sofa", "Zamalek sofa"]);
    });
    expect([box("Cream").checked, box("Green").checked]).toEqual([true, true]);
  });
});

describe("Filters: the price", () => {
  const fields = async (search = "", locale: Locale = "en") => {
    const user = draw(search, { locale });
    await user.click(screen.getByRole("button", { name: /Filter and sort|التصفية والترتيب/ }));
    const [from, to] = screen.getAllByRole<HTMLInputElement>("textbox");
    return { user, from: from as HTMLInputElement, to: to as HTMLInputElement };
  };

  it("filters on Enter, then on leaving a field", async () => {
    const { user, from, to } = await fields();
    await user.type(from, "30000{Enter}");
    expect(visited).toEqual(["/en/shop?price=30000-"]);
    expect(names()).toEqual(["Nile sofa", "Zamalek sofa", "Siwa bookcase"]);
    await user.type(to, "44200");
    expect(visited).toHaveLength(1); // still typing
    await user.tab();
    expect(visitedLast()).toBe("/en/shop?price=30000-44200"); // both ends included
    expect(names()).toEqual(["Zamalek sofa", "Siwa bookcase"]);
    await user.clear(from);
    await user.tab();
    expect(visitedLast()).toBe("/en/shop?price=-44200");
    await user.clear(to);
    await user.tab();
    expect(visitedLast()).toBe("/en/shop");
  });

  it("shows the applied range, and asks for nothing when it did not change", async () => {
    const { user, from, to } = await fields("?price=1000-70000");
    expect([from.value, to.value]).toEqual(["1000", "70000"]);
    await user.click(from);
    await user.keyboard("{Enter}");
    await user.tab();
    await user.tab();
    expect(visited).toEqual([]);
  });

  it("turns a range typed backwards", async () => {
    const { user, from, to } = await fields("?price=40000-");
    await user.type(to, "1000{Enter}");
    expect(visitedLast()).toBe("/en/shop?price=1000-40000");
    expect([from.value, to.value]).toEqual(["1000", "40000"]);
  });

  it("keeps digits only, nine at most, and reads Arabic digits", async () => {
    const { user, from, to } = await fields("", "ar");
    await user.type(from, "٣٠٬٠٠٠ ج.م");
    expect(from.value).toBe("30000");
    await user.type(to, "12345678901");
    expect(to.value).toBe("123456789");
  });
});

describe("Sort", () => {
  it("sorts from the list at the end of the row, the filters kept", async () => {
    const user = draw("?material=ptag_oak");
    const sort = screen.getByRole("combobox", { name: "Sort" });
    expect(
      within(sort)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Featured", "Newest", "Price, low to high", "Price, high to low"]);
    await user.selectOptions(sort, "Price, low to high");
    expect(visitedLast()).toBe("/en/shop?sort=price-asc&material=ptag_oak");
    expect(names()).toEqual(["Siwa bookcase", "Nile sofa"]);
  });

  it("sorts from the top of the phone's panel", async () => {
    const user = draw();
    const dialog = await openPanel(user);
    const group = dialog.getByRole("group", { name: "Sort" });
    expect(panel().querySelector("[role=group]")).toBe(group);
    expect(within(group).getByRole<HTMLInputElement>("radio", { name: "Featured" }).checked).toBe(
      true,
    );
    await user.click(within(group).getByRole("radio", { name: "Price, high to low" }));
    expect(visitedLast()).toBe("/en/shop?sort=price-desc");
    expect(names()).toEqual(["Nile sofa", "Zamalek sofa", "Siwa bookcase", "Fayoum plates"]);
  });
});

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { SearchAnswer } from "@/components/search/answer";
import { renderIn, testRouter } from "@/test/intl";
import { SearchBox } from "./SearchBox";

// T097, the panel from the header (A, Adel, 17 Dec 2026): what the shopper types, and what shows.
const rooms = [
  { id: "living", handle: "living", name: "Living" },
  { id: "dining", handle: "dining", name: "Dining" },
];
const piece = (name: string, priceEgp = 68_000) => ({
  handle: name.toLowerCase().replaceAll(" ", "-"),
  name,
  materialLine: null,
  photo: { url: `http://localhost:9000/static/${name}.jpg`, alt: `${name} by a window` },
  price: { priceEgp, regularPriceEgp: 80_000, onSale: priceEgp < 80_000 },
});
const none: SearchAnswer = { total: 0, pieces: [] };

/** The site's own /api/search: what it answers for each search, after what was asked of it. */
let answers: Record<string, SearchAnswer | "down" | "offline" | "slow">;
const asked: string[] = [];
const signals: AbortSignal[] = [];
/** Sends the answer to a "slow" search, however late. */
let answerLate: (answer: SearchAnswer) => void;
beforeEach(() => {
  answers = {
    sofa: { total: 12, pieces: ["Nile sofa", "Zamalek sofa"].map((name) => piece(name)) },
    "sofa nile": { total: 1, pieces: [piece("Nile sofa")] },
  };
  asked.length = 0;
  signals.length = 0;
  vi.stubGlobal("fetch", (input: string, init: { signal: AbortSignal }) => {
    const url = new URL(input, "http://localhost:3200");
    asked.push(`${url.pathname} ${String(url.searchParams.get("locale"))}`);
    signals.push(init.signal);
    const answer = answers[url.searchParams.get("q") ?? ""] ?? none;
    if (answer === "offline") return Promise.reject(new TypeError("Failed to fetch"));
    if (answer === "down") return Promise.resolve(new Response("", { status: 503 }));
    if (answer === "slow") {
      return new Promise<Response>((resolve) => {
        answerLate = (late) => {
          resolve(Response.json(late));
        };
      });
    }
    return Promise.resolve(Response.json(answer));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function open(locale: Locale = "en", offered = rooms) {
  const onClose = vi.fn();
  const push = vi.fn();
  const { unmount } = renderIn(
    locale,
    <SearchBox rooms={offered} onClose={onClose} />,
    `/${locale}`,
    testRouter(push),
  );
  return {
    user: userEvent.setup(),
    panel: screen.getByRole("dialog"),
    field: screen.getByRole<HTMLInputElement>("searchbox"),
    onClose,
    push,
    unmount,
  };
}
const links = (within_: HTMLElement) =>
  within(within_)
    .queryAllByRole("link")
    .map((a) => [a.textContent, a.getAttribute("href")]);

describe("SearchBox", () => {
  it("opens ready to type, over a still page, with the rooms as words", () => {
    const { panel, field } = open();
    expect(panel.getAttribute("aria-modal")).toBe("true");
    expect(panel.getAttribute("aria-label")).toBe("Search");
    expect(document.activeElement).toBe(field);
    expect(field.placeholder).toBe("What are you looking for?");
    expect(field.maxLength).toBe(100);
    expect(document.body.style.overflow).toBe("hidden");
    expect(links(panel)).toEqual([
      ["Living", "/en/shop/living"],
      ["Dining", "/en/shop/dining"],
    ]);
  });

  it("shows the pieces while typing, with how many there are and a way to all of them", async () => {
    const { user, panel, field } = open();
    await user.type(field, "sofa");
    await within(panel).findByRole("link", { name: /Nile sofa/ });
    expect(links(panel)).toEqual([
      ["Nile sofaEGP 68,000", "/en/products/nile-sofa"],
      ["Zamalek sofaEGP 68,000", "/en/products/zamalek-sofa"],
      ["See all 12 pieces", "/en/search?q=sofa"],
    ]);
    expect(within(panel).getByRole("status").textContent).toBe("12 pieces");
    for (const img of panel.querySelectorAll("img")) expect(img.alt).toBe(""); // the name says it
    expect(asked).toEqual(["/api/search en"]); // once the typing stops, not for each letter
  });

  it("speaks Arabic", async () => {
    answers["كنبة"] = { total: 3, pieces: [piece("كنبة النيل")] };
    const { user, panel, field } = open("ar");
    expect(field.placeholder).toBe("ما الذي تبحث عنه؟");
    await user.type(field, "كنبة");
    await within(panel).findByText("68,000 ج.م");
    expect(within(panel).getByRole("link", { name: "عرض كل القطع (3)" }).getAttribute("href")).toBe(
      `/ar/search?q=${encodeURIComponent("كنبة")}`,
    );
    expect(asked).toEqual(["/api/search ar"]);
  });

  it("says when nothing matches, and offers the rooms again", async () => {
    const { user, panel, field } = open();
    await user.type(field, "wardrobe");
    await within(panel).findByText("No piece matches “wardrobe”. Try one of these:");
    expect(links(panel).map(([name]) => name)).toEqual(["Living", "Dining"]);
  });

  it("names the words it looked for, not those still being typed", async () => {
    const { user, panel, field } = open();
    await user.type(field, "wardrobe");
    await within(panel).findByText("No piece matches “wardrobe”. Try one of these:");
    answers["wardrobe sofa"] = "slow";
    await user.type(field, " sofa");
    expect(within(panel).getByText("No piece matches “wardrobe”. Try one of these:")).toBeTruthy();
  });

  it("says only that nothing matches when there is no room to offer", async () => {
    const { user, panel, field } = open("en", []);
    expect(links(panel)).toEqual([]);
    await user.type(field, "wardrobe");
    await within(panel).findByText("No pieces match “wardrobe”.");
  });

  it("goes back to the rooms when the field is emptied", async () => {
    const { user, panel, field } = open();
    await user.type(field, "sofa");
    await within(panel).findByRole("link", { name: /Nile sofa/ });
    await user.clear(field);
    expect(links(panel).map(([name]) => name)).toEqual(["Living", "Dining"]);
    expect(within(panel).getByRole("status").textContent).toBe("");
  });

  it("keeps the last pieces while the next ones are on their way, then shows the one left", async () => {
    const { user, panel, field } = open();
    await user.type(field, "sofa");
    await within(panel).findByRole("link", { name: /Zamalek sofa/ });
    await user.type(field, " nile");
    expect(links(panel).map(([name]) => name)).toContain("Zamalek sofaEGP 68,000");
    await within(panel).findByRole("link", { name: "See the result" });
    expect(links(panel)[0]?.[0]).toBe("Nile sofaEGP 68,000");
    expect(signals[0]?.aborted).toBe(true); // an answer that is no longer wanted is dropped
  });

  it("drops an answer that comes after the words have changed", async () => {
    answers.sofa = "slow";
    const { user, panel, field } = open();
    await user.type(field, "sofa");
    await waitFor(() => {
      expect(asked).toHaveLength(1);
    });
    await user.type(field, " nile");
    await within(panel).findByRole("link", { name: "See the result" });
    answerLate({ total: 1, pieces: [piece("Late sofa")] });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(links(panel)[0]?.[0]).toBe("Nile sofaEGP 68,000");
  });

  it("keeps the place of a piece without a photo", async () => {
    answers.sofa = { total: 1, pieces: [{ ...piece("Nile sofa"), photo: null }] };
    const { user, panel, field } = open();
    await user.type(field, "sofa");
    const link = await within(panel).findByRole("link", { name: /Nile sofa/ });
    expect(link.querySelector("img")).toBeNull();
    expect(link.querySelector(".bg-tile")).not.toBeNull();
  });

  it.each(["down", "offline"] as const)(
    "offers the rooms while the shop is %s; Enter still leads to the results page",
    async (state) => {
      answers.sofa = state;
      const { user, panel, field, push, onClose } = open();
      await user.type(field, "sofa");
      await waitFor(() => {
        expect(asked).toHaveLength(1);
      });
      expect(links(panel).map(([name]) => name)).toEqual(["Living", "Dining"]);
      await user.keyboard("{Enter}");
      expect(push).toHaveBeenCalledWith("/en/search?q=sofa");
      expect(onClose).toHaveBeenCalledTimes(1);
    },
  );

  it("closes with Close, Escape, a click on the dimmed page, and any link", async () => {
    const { user, panel, field, onClose } = open();
    await user.click(within(panel).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(field);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
    await user.click(document.querySelector("[data-backdrop]") as Element);
    expect(onClose).toHaveBeenCalledTimes(3);
    await user.click(panel); // its empty paper is not a way out
    expect(onClose).toHaveBeenCalledTimes(3);
    const link = within(panel).getByRole("link", { name: "Living" });
    link.addEventListener("click", (event) => {
      event.preventDefault();
    });
    await user.click(link);
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it("is a full circle for the keyboard: Tab goes through the panel and stays in it", async () => {
    const { user, panel, field } = open();
    await user.type(field, "sofa");
    await within(panel).findByRole("link", { name: /Nile sofa/ });
    const order: (string | null)[] = [];
    for (let i = 0; i < 5; i++) {
      await user.tab();
      order.push((document.activeElement as HTMLElement).textContent);
    }
    expect(order).toEqual([
      "Close",
      "Nile sofaEGP 68,000",
      "Zamalek sofaEGP 68,000",
      "See all 12 pieces",
      "", // the field again
    ]);
    expect(document.activeElement).toBe(field);
  });

  it("asks nothing more once it is closed", async () => {
    const { user, field, unmount } = open();
    await user.type(field, "so");
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(asked).toEqual([]);
  });
});

import { act, createEvent, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { renderIn } from "@/test/intl";
import { Look } from "./Look";
import type { LookView } from "./view";

// T116, FR-042, options A (Adel, 17 Dec 2026): a room photo whose pins open a small card; a product
// that stands in several places is one piece: its pins light up together, with one card.
const card = (handle: string, name: string, priceEgp: number) => ({
  handle,
  name,
  materialLine: name === "Nile sofa" ? "Velvet on slim metal legs" : null,
  photo: { url: `http://localhost:9000/static/${handle}.jpg`, alt: `${name} by a window` },
  price: { priceEgp, regularPriceEgp: priceEgp, onSale: false },
});
const look: LookView = {
  id: "look_lake",
  photo: { url: "http://localhost:9000/static/lake.jpg", alt: "A room by a lake" },
  pieces: [
    { card: card("nile-sofa", "Nile sofa", 68_000), places: [{ x: 495, y: 700 }] },
    {
      card: card("chair", "Garden City armchair", 28_000),
      places: [
        { x: 165, y: 750 },
        { x: 780, y: 700 },
        { x: 900, y: 780 },
      ],
    },
  ],
};
const draw = (locale: Locale = "en") => {
  const { container, unmount } = renderIn(locale, <Look look={look} />);
  return { user: userEvent.setup(), root: container.firstElementChild as HTMLElement, unmount };
};
/** Every pin, those kept from the keyboard and screen readers too. */
const pins = () => [...document.querySelectorAll<HTMLElement>(".look-pin")];
const lit = () => pins().map((pin) => pin.dataset.on === "true");
const openCard = () => {
  const found = document.querySelector<HTMLElement>("[data-card]");
  return found?.dataset.card === "open" ? found.textContent : null;
};
/** Clicks a link and tells whether the look kept the browser from following it. */
function stopped(link: Element, init: MouseEventInit): boolean {
  const click = createEvent.click(link, init);
  const prevented = vi.spyOn(click, "preventDefault");
  // The test itself stays on its page: that is the first call.
  document.addEventListener(
    "click",
    (event) => {
      event.preventDefault();
    },
    { capture: true, once: true },
  );
  fireEvent(link, click);
  return prevented.mock.calls.length > 1;
}
const sofaCard = "Nile sofaVelvet on slim metal legsEGP 68,000View details";
const chairCard = "Garden City armchairEGP 28,000View details";
const mouse = { pointerType: "mouse" };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Look", () => {
  it("shows the photo with a pin at each place, each product named once, as a link to it", () => {
    draw();
    expect(screen.getByRole("img", { name: "A room by a lake" })).toBeTruthy();
    expect(pins().map((pin) => [pin.style.left, pin.style.top])).toEqual([
      ["49.5%", "70%"],
      ["16.5%", "75%"],
      ["78%", "70%"],
      ["90%", "78%"],
    ]);
    const named = pins().filter((pin) => pin.getAttribute("aria-hidden") !== "true");
    expect(named.map((pin) => [pin.getAttribute("aria-label"), pin.getAttribute("href")])).toEqual([
      ["Nile sofa", "/en/products/nile-sofa"],
      ["Garden City armchair", "/en/products/chair"],
    ]);
    // The set's other pins are for the pointer only, so it is heard and reached once.
    for (const pin of pins().slice(2)) expect(pin.tabIndex).toBe(-1);
    expect(openCard()).toBeNull();
  });

  it("opens a piece's card, and lights up all of its pins, when one is pointed at", () => {
    const { root } = draw();
    fireEvent.pointerEnter(pins()[2] as HTMLElement, mouse);
    expect(openCard()).toBe(chairCard);
    expect(lit()).toEqual([false, true, true, true]);
    expect(root.dataset.open).toBe("true"); // the others step back
    const lines = [...document.querySelectorAll<SVGElement>(".look-line")];
    expect(lines.map((line) => line.dataset.on)).toEqual(["true", "true"]); // first pin to each other

    fireEvent.pointerEnter(pins()[0] as HTMLElement, mouse);
    expect(openCard()).toBe(sofaCard);
    expect(lit()).toEqual([true, false, false, false]);
    expect(lines.map((line) => line.dataset.on)).toEqual(["false", "false"]);
    fireEvent.pointerLeave(root, mouse);
    expect(openCard()).toBeNull();
    expect(root.dataset.open).toBe("false");
  });

  it("puts the card beside the pin pointed at, where it hides no other pin", () => {
    draw();
    const side = () => {
      const { left, right } = (document.querySelector("[data-card]") as HTMLElement).style;
      return { left, right };
    };
    fireEvent.pointerEnter(pins()[0] as HTMLElement, mouse);
    expect(side()).toEqual({ left: "calc(49.5% + 36px)", right: "" });
    fireEvent.pointerEnter(pins()[3] as HTMLElement, mouse);
    expect(side()).toEqual({ left: "", right: "calc(10% + 36px)" });
  });

  it("opens on the keyboard's focus, follows on Enter, and closes on Escape", async () => {
    const { user } = draw();
    await user.tab();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Nile sofa");
    expect(openCard()).toBe(sofaCard);
    expect(stopped(document.activeElement as Element, { detail: 0 })).toBe(false); // Enter
    await user.tab();
    expect(openCard()).toBe(chairCard);
    await user.keyboard("{Escape}");
    expect(openCard()).toBeNull();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Garden City armchair");
    await user.tab(); // out of the look: the set's other pins are passed by
    expect(document.activeElement).toBe(document.body);
  });

  it("opens on a tap without leaving the page; a tap on the photo closes it", () => {
    const { root } = draw();
    const pin = pins()[3] as HTMLElement;
    fireEvent.pointerEnter(pin, { pointerType: "touch" }); // the finger comes down: not yet a tap
    expect(openCard()).toBeNull();
    vi.spyOn(pin, "matches").mockReturnValue(false); // a tap's focus is not the keyboard's
    fireEvent.focus(pin);
    expect(openCard()).toBeNull();
    const tap = createEvent.click(pin, { detail: 1 });
    fireEvent(pin, tap);
    expect(tap.defaultPrevented).toBe(true);
    expect(openCard()).toBe(chairCard);
    fireEvent.pointerLeave(root, { pointerType: "touch" }); // the finger is lifted
    expect(openCard()).toBe(chairCard);
    fireEvent.click(screen.getByRole("img", { name: "A room by a lake" }));
    expect(openCard()).toBeNull();
  });

  it("leaves a click with Ctrl, Cmd or Shift to the browser: a new tab or window", () => {
    draw();
    const pin = pins()[0] as HTMLElement;
    for (const key of ["ctrlKey", "metaKey", "shiftKey"]) {
      expect(stopped(pin, { detail: 1, [key]: true })).toBe(false);
    }
    expect(stopped(pin, { detail: 1 })).toBe(true);
  });

  it("leads from the card to the piece, and a click on it does not close it", () => {
    draw();
    fireEvent.pointerEnter(pins()[0] as HTMLElement, mouse);
    const found = document.querySelector("[data-card]") as HTMLElement;
    expect(found.getAttribute("href")).toBe("/en/products/nile-sofa");
    const photo = within(found).getByRole("presentation");
    expect(photo.getAttribute("alt")).toBe(""); // the name under it says it
    found.addEventListener("click", (event) => {
      event.preventDefault();
    });
    fireEvent.click(found);
    expect(openCard()).toBe(sofaCard);
  });

  it("keeps the place of a piece without a photo", () => {
    const lamp = { card: { ...card("lamp", "Lamp", 100), photo: null }, places: [{ x: 1, y: 1 }] };
    renderIn("en", <Look look={{ ...look, pieces: [lamp] }} />);
    const found = document.querySelector("[data-card]");
    expect(found?.querySelector("img")).toBeNull();
    expect(found?.querySelector(".bg-tile")).not.toBeNull();
  });

  it("has the first piece's card ready under the photo on phones, in Arabic too", () => {
    renderIn("ar", <Look look={look} />);
    const found = document.querySelector<HTMLElement>("[data-card]");
    expect(found?.dataset.card).toBe("first");
    expect(found?.className).toContain("desktop:hidden");
    expect(found?.textContent).toContain("68,000 ج.م");
    expect(found?.textContent).toContain("شاهد التفاصيل");
    expect(pins().map((pin) => pin.dataset.first)).toEqual(["true", "false", "false", "false"]);
  });

  it.each(["en", "ar"] as const)(
    "starts a phone's photo with the first pin in the middle (%s)",
    (locale) => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
      vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(1000);
      vi.spyOn(window, "getComputedStyle").mockReturnValue({
        direction: locale === "ar" ? "rtl" : "ltr",
      } as CSSStyleDeclaration);
      act(() => {
        draw(locale);
      });
      const scroller = document.querySelector(".look-scroller") as HTMLElement;
      // 49.5% of 1000 px, less half of 300; from the right in Arabic, where 0 is the far end.
      expect(scroller.scrollLeft).toBe(locale === "en" ? 345 : 345 - 700);
    },
  );
});

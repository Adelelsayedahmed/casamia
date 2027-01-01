// Meta's adverts (feature 006, research R6): each thing is one image asked of Meta, the way Meta
// documents for a page without its script
// (https://developers.facebook.com/documentation/meta-pixel/advanced). Its script is not used, as it
// reads the page's address by itself: tried on 1 Jan 2027, an order counted just before the order's
// page opened went out with that page's private address. Here every word is ours.
import { searchable } from "./address";
import { forget, type Happening, type Piece, type Service, worth } from "./events";

const NINETY_DAYS = 90 * 24 * 60 * 60;

const goods = (pieces: Piece[], value = worth(pieces)) => ({
  content_type: "product",
  content_ids: JSON.stringify(pieces.map(({ id }) => id)),
  contents: JSON.stringify(
    pieces.map(({ id, price, quantity }) => ({ id, quantity, item_price: price })),
  ),
  num_items: String(pieces.reduce((sum, { quantity }) => sum + quantity, 0)),
  value: String(value),
  currency: "EGP",
});

/** Each thing in Meta's words, and the number it is known by, so a repeat counts once. */
function inWords(happening: Happening): {
  name: string;
  more?: Record<string, string>;
  number?: string;
} {
  switch (happening.kind) {
    case "page":
      return { name: "PageView" };
    case "piece":
      return {
        name: "ViewContent",
        more: { content_name: happening.piece.name, ...goods([happening.piece]) },
      };
    case "bag":
      return {
        name: "AddToCart",
        more: { content_name: happening.piece.name, ...goods([happening.piece]) },
      };
    case "checkout":
      return { name: "InitiateCheckout", more: goods(happening.pieces, happening.total) };
    case "order":
      return {
        name: "Purchase",
        more: goods(happening.pieces, happening.total),
        number: happening.number,
      };
    case "consultation":
      return { name: "Lead" };
    case "newsletter":
      return { name: "Subscribe" };
    case "search": {
      const words = searchable(happening.words);
      return { name: "Search", more: words === null ? {} : { search_string: words } };
    }
  }
}

const cookie = (name: string): string | undefined =>
  document.cookie
    .split("; ")
    .find((one) => one.startsWith(`${name}=`))
    ?.slice(name.length + 1);

/** One of Meta's own two cookies, kept for 90 days as Meta asks. */
function keep(name: string, value: string): void {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Path=/; Max-Age=${String(NINETY_DAYS)}; SameSite=lax${secure}`;
}

/**
 * Meta's two cookies, in the form it documents: this browser, by a number made here; and the advert
 * that was pressed, from the address it opened.
 * https://developers.facebook.com/documentation/ads-commerce/conversions-api/parameters/fbp-and-fbc
 */
function remember(): void {
  const now = String(Date.now());
  if (cookie("_fbp") === undefined) {
    const [number = 0] = crypto.getRandomValues(new Uint32Array(1));
    keep("_fbp", `fb.1.${now}.${String(number)}`);
  }
  const click = new URLSearchParams(location.search).get("fbclid");
  if (click !== null && /^[\w-]+$/.test(click) && cookie("_fbc")?.split(".")[3] !== click) {
    keep("_fbc", `fb.1.${now}.${click}`);
  }
}

export function meta(id: string): Service {
  return {
    on: remember,
    off() {
      forget(/^_fb[pc]$/);
    },
    send(happening, { address, from }) {
      const { name, more = {}, number } = inWords(happening);
      const said = new URLSearchParams({ id, ev: name, dl: address, rl: from, if: "false" });
      said.set("ts", String(Date.now()));
      for (const [key, value] of Object.entries(more)) said.set(`cd[${key}]`, value);
      for (const known of ["fbp", "fbc"]) {
        const value = cookie(`_${known}`);
        if (value !== undefined) said.set(known, value);
      }
      if (number !== undefined) said.set("eid", number);
      new Image().src = `https://www.facebook.com/tr/?${said.toString()}`;
      return Promise.resolve();
    },
  };
}

// Google Analytics (feature 006, research R6): its own script, added only after a yes, once a public
// page is at rest. Two things keep it quiet: the address it may tell is always given by us, and its off
// switch (`window["ga-disable-<id>"]`, which it reads before it takes anything) answers "off" without
// a yes and on every page but the public ones. So nothing it does by itself is taken there. It sends
// what it took within 5 seconds: what was told just before a no, or before an order's page opened,
// may still leave then, with the address of the public page it happened on.
import { searchable } from "./address";
import { forget, type Happening, type Piece, type Service, worth } from "./events";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

/** How long the next page waits for Google's script to take an order, should it be held up. */
export const ORDER_WAIT_MS = 2_000;

const items = (pieces: Piece[]) =>
  pieces.map(({ id, name, price, quantity }) => ({
    item_id: id,
    item_name: name,
    price,
    quantity,
  }));
const money = (pieces: Piece[], value = worth(pieces)) => ({
  currency: "EGP",
  value,
  items: items(pieces),
});

/** Each thing in Google's words. */
function inWords(happening: Happening): [name: string, more: Record<string, unknown>] {
  switch (happening.kind) {
    case "page":
      return ["page_view", {}];
    case "piece":
      return ["view_item", money([happening.piece])];
    case "bag":
      return ["add_to_cart", money([happening.piece])];
    case "checkout":
      return ["begin_checkout", money(happening.pieces, happening.total)];
    case "order":
      return [
        "purchase",
        { transaction_id: happening.number, ...money(happening.pieces, happening.total) },
      ];
    case "consultation":
      return ["generate_lead", {}];
    case "newsletter":
      return ["sign_up", { method: "newsletter" }];
    case "search": {
      const words = searchable(happening.words);
      return ["search", words === null ? {} : { search_term: words }];
    }
  }
}

/** As Google writes it: its script takes only the very `arguments` of a call, not a list of them. */
const gtag = function () {
  window.dataLayer?.push(arguments);
} as (...said: unknown[]) => void;

/** When the page is at rest, or soon. */
const atRest = (work: () => void) => {
  if ("requestIdleCallback" in window) window.requestIdleCallback(work, { timeout: 3_000 });
  else setTimeout(work, 1_000);
};

/** `mayHear` is asked each time: a yes, as it is now, and a public page. */
export function google(id: string, mayHear: () => boolean): Service {
  let script: HTMLScriptElement | undefined;
  let failed = false;

  const load = () => {
    if (script !== undefined || !mayHear()) return;
    script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    script.addEventListener("error", () => {
      failed = true;
    });
    document.head.append(script);
  };

  const begin = () => {
    window.dataLayer = [];
    Object.defineProperty(window, `ga-disable-${id}`, {
      get: () => !mayHear(),
      configurable: true,
    });
    // Measuring was asked for, not adverts: Google is told so, whatever its own settings say.
    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });
    gtag("js", new Date());
    gtag("config", id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  };

  return {
    on() {
      if (window.dataLayer === undefined) begin();
    },
    off() {
      forget(/^(_ga|_gcl_)/);
    },
    send(happening, { address, from }) {
      const [name, more] = inWords(happening);
      if (script === undefined) atRest(load);
      gtag("set", { page_location: address, page_referrer: from });
      if (happening.kind !== "order") {
        gtag("event", name, more);
        return Promise.resolve();
      }
      // The order's page comes next, and is silent: it opens once Google's script has the order.
      load();
      return new Promise((resolve) => {
        const done = () => {
          resolve();
        };
        gtag("event", name, { ...more, event_callback: done });
        if (failed) done();
        script?.addEventListener("error", done);
        setTimeout(done, ORDER_WAIT_MS);
      });
    },
  };
}

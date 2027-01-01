// What happens on the site, told to Google Analytics and Meta by what the visitor allows (feature
// 006, US4, contracts/measuring.md). Everything goes through `tell`: the components say what
// happened and know nothing of who hears it. Without a yes nothing is loaded, sent or stored, and
// on the pages for one customer nothing is sent, whatever was allowed.
import { cameFrom, isQuiet, pageAddress } from "./address";
import { type Choice, choiceOf, keepChoice, readChoice } from "./consent";
import type { Happening, Service, Where } from "./events";
import { paths } from "@/lib/routes";
import { google } from "./google";
import { meta } from "./meta";

/** The accounts' numbers, settings of the server (FR-020); "" for one that is not used. */
export interface Accounts {
  google: string;
  meta: string;
}

let services: { allows: (choice: Choice) => boolean; service: Service; on: boolean }[] = [];
/** What the page on screen is, told again to a service allowed while it is open. */
let shown: Happening[] = [];
let where: Where | null = null;

/** Starts with what the visitor chose before. Once, before the first page is told. */
export function startMeasuring(accounts: Accounts): void {
  services = [
    { id: accounts.google, make: google, allows: (choice: Choice) => choice.measuring },
    { id: accounts.meta, make: meta, allows: (choice: Choice) => choice.adverts },
  ]
    .filter(({ id }) => id !== "")
    .map(({ id, make, allows }) => ({ allows, service: make(id), on: false }));
  shown = [];
  where = null;
  apply(choiceOf(readChoice()));
}

/** Each service by the choice: on with a yes, off and its cookies gone without one. */
function apply(choice: Choice | null): void {
  for (const one of services) {
    const on = choice !== null && one.allows(choice);
    if (on && !one.on) {
      one.service.on();
      const at = where;
      if (at !== null) for (const happening of shown) void one.service.send(happening, at);
    }
    if (!on) one.service.off();
    one.on = on;
  }
}

/** The visitor's answer: kept, and followed at once. */
export function choose(choice: Choice): void {
  keepChoice(choice);
  apply(choice);
}

/** The pages that say what they are, apart from what is done on them. */
const ON_SCREEN = new Set<Happening["kind"]>(["page", "piece", "checkout", "search"]);

/** Tells what happened to whoever may hear it. Settles when it has gone out. */
export async function tell(happening: Happening): Promise<void> {
  if (happening.kind === "page") {
    // Back from paying is no new visit: Paymob would be credited with the sale, in place of the
    // advert that brought the customer.
    const referrer = location.pathname.endsWith(paths.paying) ? "" : document.referrer;
    const from = where === null ? cameFrom(referrer, location.origin) : where.address;
    // A page for one customer is the next one's "" too.
    const address = isQuiet(location.pathname) ? "" : pageAddress(location.href);
    where = { address, from };
    shown = [];
  }
  const at = where;
  if (at === null || at.address === "") return;
  if (ON_SCREEN.has(happening.kind)) shown.push(happening);
  await Promise.all(
    services.filter(({ on }) => on).map(({ service }) => service.send(happening, at)),
  );
}

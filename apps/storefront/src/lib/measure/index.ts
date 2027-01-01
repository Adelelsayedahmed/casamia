// What happens on the site, told to Google Analytics and Meta by what the visitor allows (feature
// 006, US4, contracts/measuring.md). Everything goes through `tell`: the components say what
// happened and know nothing of who hears it. Without a yes nothing is loaded, sent or stored, and of
// any page but the public ones nothing is sent, whatever was allowed. The choice is read from its
// cookie each time, so a no given in another tab holds here too. Nothing here ever stops the shop: a
// fault in the measuring is logged, and the page goes on.
import { paths } from "@/lib/routes";
import { cameFrom, isPublic, pageAddress } from "./address";
import { type Accounts, type Choice, choiceOf, onChoice, readChoice } from "./consent";
import type { Happening, Service, Where } from "./events";
import { google } from "./google";
import { meta } from "./meta";

interface Hearer {
  allows: (choice: Choice) => boolean;
  service: Service;
  on: boolean;
  /** Allowed while this page was open: the page as it is told to this service alone. */
  at: Where | null;
}
let hearers: Hearer[] = [];
/** The page on screen; null when nobody is told of it. */
let where: Where | null = null;
/** The page before it, "" for one nobody is told of; null on the visit's first page. */
let before: string | null = null;
/** The visit's first page, kept in memory alone: a yes given later still says what brought them. */
let landing: Where | null = null;
/** What the page on screen is, told again to a service allowed while it is open. */
let shown: Happening[] = [];
/** When the page on screen has its title, which Next may write a moment after the page. */
let titled: Promise<void> = Promise.resolve();
let stop: () => void = () => undefined;

const TITLE_WAIT_MS = 1_000;
const titleWritten = () =>
  new Promise<void>((resolve) => {
    const since = Date.now();
    const look = () => {
      if (document.title !== "" || Date.now() - since >= TITLE_WAIT_MS) resolve();
      else setTimeout(look, 50);
    };
    look();
  });

const log = (error: unknown) => {
  console.error("The measuring failed; the page goes on without it.", error);
};

const mayHear = (allows: Hearer["allows"]) => {
  const choice = choiceOf(readChoice());
  return choice !== null && allows(choice);
};

/** Once, before the first page is told. */
export function startMeasuring(accounts: Accounts): void {
  stop();
  const wanted = [
    { id: accounts.google, make: google, allows: (choice: Choice) => choice.measuring === true },
    { id: accounts.meta, make: meta, allows: (choice: Choice) => choice.adverts === true },
  ];
  hearers = wanted
    .filter(({ id }) => id !== "")
    .map(({ id, make, allows }) => ({
      allows,
      service: make(id, () => mayHear(allows) && isPublic(location.pathname)),
      on: false,
      at: null,
    }));
  [where, before, landing, shown] = [null, null, null, []];
  stop = onChoice(follow);
}

/** The page as the visit's first was reached: by its advert, and from where. */
const asReached = (page: Where, first: Where): Where =>
  first.address === ""
    ? page
    : {
        address: page.address.includes("?")
          ? page.address
          : `${page.address}${new URL(first.address).search}`,
        from: first.from,
      };

/** Each service by the choice as it is now: on with a yes, off and its cookies gone without one. */
function follow(): void {
  for (const one of hearers) {
    const on = mayHear(one.allows);
    if (!on) one.service.off();
    else if (!one.on) {
      one.service.on();
      if (where !== null) {
        const at = asReached(where, landing as Where);
        one.at = at;
        const page = shown;
        void titled
          .then(() => Promise.all(page.map((what) => one.service.send(what, at))))
          .catch(log);
      }
    }
    one.on = on;
  }
}

/** The kinds that say what a page is, apart from what is done on it. */
const ON_SCREEN = new Set<Happening["kind"]>(["page", "piece", "checkout", "search"]);

function open(): void {
  // Back from paying is no new visit: Paymob would be credited with the sale, in place of the advert
  // that brought the customer.
  const referrer = location.pathname.endsWith(paths.paying) ? "" : document.referrer;
  const from = before ?? cameFrom(referrer, location.origin);
  before = isPublic(location.pathname) ? pageAddress(location.href) : "";
  where = before === "" ? null : { address: before, from };
  landing ??= { address: before, from };
  shown = [];
  for (const one of hearers) one.at = null;
  titled = titleWritten();
}

/** Tells what happened to whoever may hear it. Settles when they have it, and never fails. */
export async function tell(happening: Happening): Promise<void> {
  try {
    if (happening.kind === "page") open();
    follow();
    const at = where;
    if (at === null) return;
    if (ON_SCREEN.has(happening.kind)) {
      // Another search on the same page takes the place of the one before.
      shown = [...shown.filter(({ kind }) => kind !== happening.kind), happening];
    }
    await titled;
    await Promise.all(
      hearers
        .filter((one) => one.on && mayHear(one.allows))
        .map((one) => one.service.send(happening, one.at ?? at)),
    );
  } catch (error) {
    log(error);
  }
}

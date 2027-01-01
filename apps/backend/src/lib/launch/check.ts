// Whether the shop is ready to open (feature 006, FR-026 to FR-028, contracts/commands.md
// "launch-check.sh"): each point on its own, so one that can't be looked at hides no other. Only
// reads. What it finds is in plain words, without a secret: a setting is named, never shown.
import {
  type HomePart,
  homeParts,
  type Localized,
  type PagePart,
  pageParts,
  pagePaths,
  type PaymentBadge,
  startValues,
} from "@casamia/site-content";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { type Env, photoStorage, smtpSettings } from "../../config/modules";
import { type PaymobMethod, paymobSettings, waysOn } from "../../modules/paymob/settings";
import { REVIEW_MODULE } from "../../modules/review";
import type ReviewModuleService from "../../modules/review/service";
import { smtpTransport } from "../../modules/smtp-email/service";
import { missingToPublish } from "../../api/checks/publish";
import { PLACEHOLDER_REVIEWS } from "../../scripts/seed-data/placeholder-reviews";
import { readGovernorateFees } from "../delivery-fees";
import { egyptDay } from "../egypt-days";
import { paymobNow } from "../paymob-now";
import { savedParts } from "../site-content";
import { staffService } from "../staff";
import { databaseOf, examplesLeft } from "./clear-trial";

/** "stops" the opening, is only "advised", or is "unchecked" because it couldn't be looked at. */
export interface Finding {
  mark: "stops" | "advised" | "unchecked";
  words: string;
}
export interface Point {
  name: string;
  /** Where it is put right. */
  where: string;
  /** What is not as it should be; none when the point is done. */
  found: Finding[];
}

interface Shop {
  container: MedusaContainer;
  env: Env;
  now: Date;
}

const stops = (words: string): Finding => ({ mark: "stops", words });
const advised = (words: string): Finding => ({ mark: "advised", words });
const unchecked = (words: string): Finding => ({ mark: "unchecked", words });

/** The first of these by name, and how many more there are. */
function named(names: string[], most = 10): string {
  const more = names.length - most;
  return more > 0
    ? `${names.slice(0, most).join(", ")} and ${String(more)} more`
    : names.join(", ");
}

const given = (env: Env, name: string) => env[name]?.trim() ?? "";
const same = (a: Localized | null, b: Localized | null) => a?.en === b?.en && a?.ar === b?.ar;

/** One part of the site as it is now, and whether it was ever saved. */
async function partOf<P extends HomePart | "seller">(container: MedusaContainer, part: P) {
  const [saved] = await savedParts(container, [part]);
  return saved?.value as (typeof startValues)[P];
}

/** The shop's address, such as https://casamia.example. */
const siteOf = (env: Env) => given(env, "STORE_CORS").split(",")[0] as string;
/** An address that is only for trying the shop: a server's number, sslip.io, or this computer. */
const isTrial = (host: string) =>
  /(^|\.)(sslip\.io|nip\.io|localhost)$/.test(host) || /^[\d.]+$/.test(host) || host === "[::1]";

/** The way each badge of the footer stands for. */
const BADGE_WAY: Record<PaymentBadge, PaymobMethod> = {
  visa: "card",
  mastercard: "card",
  meeza: "card",
  applepay: "apple_pay",
  valu: "valu",
  souhoola: "souhoola",
  seven: "seven",
};

const HOMEPAGE = "Back office, Homepage content";
const PAGES = "Back office, Pages";
const SETTINGS = "deploy/.env on the server";

const POINTS: { name: string; where: string; look: (shop: Shop) => Promise<Finding[]> }[] = [
  {
    name: "Seller's details",
    where: PAGES,
    look: async ({ container }) => {
      const seller = await partOf(container, "seller");
      const missing = (
        [
          ["name", "name"],
          ["address", "address"],
          ["phone", "phone"],
          ["email", "email"],
          ["register", "commercial register number"],
          ["tax", "tax number"],
        ] as const
      ).flatMap(([key, words]) => (seller[key] ? [] : [words]));
      return missing.length === 0 ? [] : [stops(`missing: ${missing.join(", ")}`)];
    },
  },
  {
    name: "Showroom",
    where: HOMEPAGE,
    look: async ({ container }) => {
      const { address } = await partOf(container, "showroom");
      if (address === null) return [stops("it has no address")];
      return same(address, startValues.showroom.address)
        ? [stops("its address is still the starting words")]
        : [];
    },
  },
  {
    name: "Pages",
    where: PAGES,
    look: async ({ container }) => {
      const drafts = (await savedParts(container, pageParts))
        .filter(({ version }) => version === 0)
        .map(({ part }) => pagePaths[part as PagePart]);
      return drafts.length === 0 ? [] : [advised(`still the draft: ${drafts.join(", ")}`)];
    },
  },
  {
    name: "WhatsApp and Instagram",
    where: HOMEPAGE,
    look: async ({ container }) => {
      const { whatsapp, instagram } = await partOf(container, "contact");
      return [
        ...(whatsapp === "" ? [stops("there is no WhatsApp number")] : []),
        ...(instagram === "" ? [advised("there is no Instagram account")] : []),
      ];
    },
  },
  {
    name: "Delivery fees",
    where: "Back office, Delivery fees",
    look: async ({ container }) => {
      const fees = await readGovernorateFees(container);
      const without = fees.filter(({ fee }) => fee === null).map(({ nameEn }) => nameEn);
      if (without.length === fees.length) return [stops("no governorate has a fee")];
      return without.length === 0
        ? []
        : [advised(`none, so no orders from: ${named(without, fees.length)}`)];
    },
  },
  {
    name: "Pieces",
    where: "Back office, Products",
    look: async ({ container }) => {
      const pieces = await piecesOf(container);
      if (pieces.length === 0) return [stops("there is none in the shop")];
      const without = (what: string, is: (piece: Piece) => boolean) => {
        const names = pieces.filter(is).map(({ title }) => title);
        return names.length === 0 ? [] : [advised(`${what}: ${named(names)}`)];
      };
      // What the back office asks for before a piece is published; an import could pass it by.
      const incomplete = pieces.flatMap(({ title, images, variants }) => {
        const missing = missingToPublish({
          title,
          photos: images.length,
          variants: variants.map((variant) => ({
            title: variant.title,
            hasPrice: variant.prices.some((price) => price.currency_code === "egp"),
          })),
        });
        return missing.length === 0 ? [] : [`${title} (${missing.join("; ")})`];
      });
      const described = ({ metadata }: Piece["images"][number]) =>
        Boolean(metadata?.alt_en) && Boolean(metadata?.alt_ar);
      return [
        ...(incomplete.length === 0 ? [] : [stops(`not complete: ${named(incomplete)}`)]),
        ...without("no Arabic name", ({ arabic }) => !arabic.title),
        ...without("no Arabic description", ({ arabic }) => !arabic.description),
        ...without(
          "a photo not described in both languages",
          ({ images }) => !images.every(described),
        ),
        // It is the photo of a shared link, and WhatsApp leaves a heavy one out.
        ...without("the first photo is a PNG, often too heavy for WhatsApp; save it as JPEG", (p) =>
          /\.png$/i.test(p.images[0]?.url ?? ""),
        ),
      ];
    },
  },
  {
    name: "Examples",
    where: "deploy/clear-trial.sh",
    look: async ({ container }) => {
      const left = await examplesLeft(container);
      const reviews = await container
        .resolve<ReviewModuleService>(REVIEW_MODULE)
        .listReviews({ body: PLACEHOLDER_REVIEWS.map(({ body }) => body) }, { take: null });
      return [
        ...(left.length === 0 ? [] : [stops(`still in the shop: ${named(left)}`)]),
        ...(reviews.length === 0
          ? []
          : [stops(`example reviews are still there: ${String(reviews.length)}`)]),
      ];
    },
  },
  {
    name: "Trial orders",
    where: "deploy/clear-trial.sh",
    look: async ({ container, env }) => {
      // Once the shop is open, an order paid in cash is a real one.
      if (env.SITE_INDEXABLE === "true") return [];
      const { rows } = await databaseOf(container).raw(
        `select count(*)::int as n from "order" o where o.deleted_at is null and not exists
           (select 1 from order_payment_collection l join payment p
              on p.payment_collection_id = l.payment_collection_id
            where l.order_id = o.id and p.data::text ~ '_live_')`,
      );
      const count = rows[0]?.n as number;
      return count === 0 ? [] : [stops(`orders without a real payment: ${String(count)}`)];
    },
  },
  {
    name: "Homepage photos",
    where: HOMEPAGE,
    look: async ({ container }) => {
      const parts = (await savedParts(container, homeParts))
        // A photo that came with the site is a path of it; an uploaded one has a whole address.
        .filter(({ value }) => /"src":"\//.test(JSON.stringify(value)))
        .map(({ part }) => part.replaceAll("_", " "));
      return parts.length === 0 ? [] : [advised(`still a starting photo in: ${parts.join(", ")}`)];
    },
  },
  {
    name: "Sale banner",
    where: HOMEPAGE,
    look: async ({ container, now }) => {
      const sale = await partOf(container, "sale");
      if (sale === null) return [];
      return [
        ...(sale.endDate !== null && sale.endDate < egyptDay(now)
          ? [advised(`its last day has passed: ${sale.endDate}`)]
          : []),
        ...(same(sale.title, startValues.sale?.title ?? null)
          ? [advised("its words are still the starting ones")]
          : []),
      ];
    },
  },
  {
    name: "Emails",
    where: SETTINGS,
    look: async ({ env }) => {
      const settings = smtpSettings(env);
      if (settings === null) return [stops("no email is sent: SMTP_HOST is empty")];
      const sender = (/@([^\s@>]+)>?\s*$/.exec(settings.from)?.[1] ?? "").toLowerCase();
      const site = new URL(siteOf(env)).hostname.replace(/^www\./, "");
      const own = sender === site || sender.endsWith(`.${site}`) || site.endsWith(`.${sender}`);
      const transport = smtpTransport(settings);
      const signedIn = await transport.verify().then(
        () => [],
        (error: unknown) =>
          (error as { code?: string }).code === "EAUTH"
            ? [stops("the email service refuses the shop's name and password")]
            : [unchecked("the email service did not answer")],
      );
      transport.close();
      return [
        ...(own ? [] : [stops(`the sender is at ${sender}, not at the shop's own address`)]),
        ...signedIn,
      ];
    },
  },
  {
    name: "Paying online",
    where: "deploy/set-paymob-keys.sh",
    look: async ({ container, env }) => {
      const settings = paymobSettings(env);
      if (settings === null) return [stops("it is off: Paymob's keys are missing")];
      const live = [settings.secretKey, settings.publicKey].every((key) => key.includes("_live_"));
      const taken = await paymobNow(env)
        ?.client.takesKey()
        .catch(() => null);
      const on = waysOn(settings);
      const off = (await partOf(container, "payment_badges")).filter(
        (badge) => !on.includes(BADGE_WAY[badge]),
      );
      return [
        ...(live ? [] : [stops("the keys are test keys")]),
        ...(taken === false ? [stops("Paymob refuses the shop's API key")] : []),
        ...(taken === null ? [unchecked("Paymob did not answer")] : []),
        ...(off.length === 0
          ? []
          : [advised(`shown in the footer but switched off: ${off.join(", ")}`)]),
      ];
    },
  },
  {
    name: "Photo address",
    where: "deploy/move-photos.sh",
    look: async ({ container, env }) => {
      const storage = photoStorage(env);
      const { hostname } = new URL(storage);
      const strays = await straysOf(container, storage);
      return [
        ...(hostname.endsWith(".r2.dev") || isTrial(hostname)
          ? [stops(`photos are still at a trial address (${hostname})`)]
          : []),
        ...(strays === 0 ? [] : [stops(`photos saved with another address: ${String(strays)}`)]),
      ];
    },
  },
  {
    name: "Site address",
    where: SETTINGS,
    look: async ({ env }) => {
      const site = siteOf(env);
      if (isTrial(new URL(site).hostname)) return [stops(`it is a trial address (${site})`)];
      const answer = await fetch(`${site}/en`, { signal: AbortSignal.timeout(10_000) }).catch(
        () => null,
      );
      return answer?.ok === true ? [] : [stops(`${site}/en does not open`)];
    },
  },
  {
    name: "Backups",
    where: "deploy/README.md, Backups",
    look: ({ env, now }) => Promise.resolve(backups(env, now)),
  },
  {
    name: "Measuring",
    where: SETTINGS,
    look: ({ env }) =>
      Promise.resolve(
        given(env, "GA_MEASUREMENT_ID") + given(env, "META_PIXEL_ID") === ""
          ? [advised("neither Google's nor Meta's number is set")]
          : [],
      ),
  },
  {
    name: "Team",
    where: "Back office, Team",
    look: async ({ container }) => {
      const people = await staffService(container).listStaffMembers(
        { status: "active" },
        { take: null },
      );
      return people.some(({ role }) => role !== "owner")
        ? []
        : [advised("the Owner's is the only account")];
    },
  },
  {
    name: "Search engines",
    where: SETTINGS,
    look: ({ env }) =>
      Promise.resolve(
        env.SITE_INDEXABLE === "true" ? [] : [advised("still kept out: the last step")],
      ),
  },
];

/** The last backup, which deploy/launch-check.sh looks up: this script cannot see the bucket. */
function backups(env: Env, now: Date): Finding[] {
  const last = env.LAST_BACKUP;
  if (last === undefined || last === "unread") return [unchecked("the backups could not be read")];
  const time = /^casamia-(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)Z/.exec(last);
  const made = time && Date.parse(`${time[1] as string}T${time.slice(2).join(":")}Z`);
  return [
    ...(made === null
      ? [stops("there is none")]
      : now.getTime() - made > 26 * 3_600_000
        ? [stops(`the last is from ${egyptDay(new Date(made))}`)]
        : []),
    ...(env.BACKUP_WATCHED === "yes"
      ? []
      : [advised("nobody is told when one is missed (BACKUP_PING_URL)")]),
  ];
}

interface Piece {
  id: string;
  title: string;
  images: { url: string; rank: number; metadata: Record<string, unknown> | null }[];
  variants: { title: string; prices: { currency_code: string }[] }[];
  arabic: { title?: string; description?: string };
}

/** The pieces a customer can find, with what each says in Arabic. */
async function piecesOf(container: MedusaContainer): Promise<Piece[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "images.url",
      "images.metadata",
      "images.rank",
      "variants.title",
      "variants.prices.*",
    ],
    filters: { status: "published" },
  });
  const translations = await container
    .resolve(Modules.TRANSLATION)
    .listTranslations({ reference: "product", locale_code: "ar-EG" }, { take: null });
  const arabic = new Map(translations.map((one) => [one.reference_id, one.translations]));
  return (data as unknown as Omit<Piece, "arabic">[])
    .map((piece) => ({
      ...piece,
      images: piece.images.toSorted((a, b) => a.rank - b.rank),
      arabic: arabic.get(piece.id) ?? {},
    }))
    .toSorted((a, b) => a.title.localeCompare(b.title, "en"));
}

/** How many of the shop's photos are saved with another address than its photo storage's. */
async function straysOf(container: MedusaContainer, storage: string): Promise<number> {
  const { rows } = await databaseOf(container).raw(
    `select count(distinct url)::int as n from (
       select url from image where deleted_at is null
       union select thumbnail from product where deleted_at is null
       union select url from category_image where deleted_at is null
       union select (regexp_matches(value::text, '"src": "(http[^"]+)"', 'g'))[1] from site_content) a
     where url is not null and left(url, length(?)) <> ?`,
    [`${storage}/`, `${storage}/`],
  );
  return rows[0]?.n as number;
}

/** Every point, in the order the command prints them. */
export const checkLaunch = (
  container: MedusaContainer,
  env: Env = process.env,
  now = new Date(),
): Promise<Point[]> =>
  Promise.all(
    POINTS.map(async ({ name, where, look }) => ({
      name,
      where,
      // Why is not said: an error's words can hold an address with its password.
      found: await look({ container, env, now }).catch(() => [
        unchecked("it could not be looked at"),
      ]),
    })),
  );

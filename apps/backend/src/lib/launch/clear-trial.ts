// Clearing the trial before the shop opens (feature 006, FR-029, FR-030, contracts/commands.md
// "clear-trial.sh"): the trial's orders, customers, bookings and sign-ups, and the example pieces
// with their looks and collections. Everything in one database transaction: all of it or nothing.
// What would go is counted first and shown; clearing takes the fingerprint of that, and does nothing
// when anything has changed since. deploy/clear-trial.sh asks for the words and makes the backup.
import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { photoStorage } from "../../config/modules";
import {
  PLACEHOLDER_COLLECTIONS,
  PLACEHOLDER_FABRICS,
  PLACEHOLDER_PRODUCTS,
  PLACEHOLDER_SALE,
  PLACEHOLDER_TAGS,
} from "../../scripts/seed-data/placeholder-products";
import { FABRIC_OPTION_KEY } from "../fabric-option";
import { EXAMPLE_PHOTO } from "./photos";
import { CLEARED, KEPT, PARTLY } from "./trial-tables";

type Env = Readonly<Record<string, string | undefined>>;

/** What a transaction gives back, as PostgreSQL's driver has it. */
interface Answer {
  rows: Record<string, unknown>[];
}
export interface Transaction {
  raw: (sql: string, values?: readonly unknown[]) => Promise<Answer>;
}
interface Database extends Transaction {
  transaction: <T>(work: (trx: Transaction) => Promise<T>) => Promise<T>;
}

/** The database itself: only there can twenty modules change together or not at all. */
export const databaseOf = (container: MedusaContainer): Database =>
  container.resolve(ContainerRegistrationKeys.PG_CONNECTION);

/** Why nothing may be cleared, in words; empty when it may. */
export type Refusal = "open" | "live_keys" | "live_payment" | "new_table";

/** What goes by name: "deleted" are the pieces taken out of the shop in the back office before. */
export type Named = "pieces" | "deleted" | "looks" | "collections" | "fabrics";

export interface TrialPlan {
  /** What goes: how many of each, as the shop calls them. Those with none are left out. */
  goes: { what: string; count: number }[];
  /** What goes by name: a look or a collection the owner made of example pieces is among them. */
  named: Record<Named, string[]>;
  /** What stays, in the same way. */
  stays: { what: string; count: number }[];
  /** Real pieces that were in a trial order: their stock may need counting again. */
  recount: string[];
  /** Links on the site to what goes, to change in the back office: the page and the address. */
  links: string[];
  /** What was counted, to the last row; clearing does nothing when it has changed. */
  fingerprint: string;
}

/**
 * The example pieces, and what is theirs alone, as lists the transaction keeps: an option, a fabric,
 * a tag, a collection, a look or a price that a real piece has too stays. A piece, a fabric or a
 * collection is an example while it shows an example's photo: one the owner made their own, with
 * photos of their own, stays at the same web address (the fabric swatches have to, D16).
 */
async function mark(trx: Transaction): Promise<void> {
  const list = (name: string, select: string, values: readonly unknown[] = []) =>
    trx.raw(`create temp table gone_${name} on commit drop as ${select}`, values);
  const names = (entries: readonly { name: { en: string } }[]) =>
    entries.map(({ name }) => name.en);

  // A piece deleted in the back office is still in the database: it goes too.
  await list(
    "product",
    `select id from product p where deleted_at is not null or (handle = any(?) and exists
       (select 1 from image i where i.product_id = p.id and i.deleted_at is null and i.url ~ ?))`,
    [PLACEHOLDER_PRODUCTS.map(({ handle }) => handle), EXAMPLE_PHOTO.piece],
  );
  /** Whether the row of this table, named `row`, shows an example's photo. */
  const showsOne = (table: string, column: string, row: string) =>
    `exists (select 1 from ${table} l join category_image i on i.id = l.category_image_id
       where l.${column} = ${row}.id and i.url ~ ?)`;
  const ours = (column: string) => `${column} in (select id from gone_product)`;
  await list("variant", `select id from product_variant where ${ours("product_id")}`);
  const variants = "(select id from gone_variant)";
  await list(
    "item",
    `select inventory_item_id as id from product_variant_inventory_item where variant_id in ${variants}
     except select inventory_item_id from product_variant_inventory_item where variant_id not in ${variants}`,
  );
  await list(
    "price_set",
    `select price_set_id as id from product_variant_price_set where variant_id in ${variants}
     except select price_set_id from product_variant_price_set where variant_id not in ${variants}`,
  );
  await list(
    "detail",
    `select product_detail_id as id from product_product_product_detail_product_detail
     where ${ours("product_id")}`,
  );
  // A size list belongs to its piece; the fabrics are the whole shop's.
  await list(
    "option",
    `select o.id from product_option o where o.is_exclusive and exists
       (select 1 from product_product_option p where p.product_option_id = o.id and ${ours("p.product_id")})
     and not exists
       (select 1 from product_product_option p where p.product_option_id = o.id and not ${ours("p.product_id")})`,
  );
  await list(
    "value",
    `select v.id from product_option_value v where v.option_id in (select id from gone_option)
     or (v.value = any(?) and ${showsOne("product_product_option_value_category_media_category_image", "product_option_value_id", "v")}
       and v.option_id = (select metadata->>'${FABRIC_OPTION_KEY}' from store limit 1)
       and not exists (select 1 from product_product_option_value pv
         join product_product_option p on p.id = pv.product_product_option_id
         where pv.product_option_value_id = v.id and not ${ours("p.product_id")}))`,
    [names(PLACEHOLDER_FABRICS), EXAMPLE_PHOTO.fabric],
  );
  await list(
    "tag",
    `select t.id from product_tag t where t.value = any(?) and not exists
       (select 1 from product_tags p where p.product_tag_id = t.id and not ${ours("p.product_id")})`,
    [names(PLACEHOLDER_TAGS)],
  );
  await list(
    "collection",
    `select c.id from product_collection c where c.handle = any(?) and ${showsOne("product_product_collection_category_media_category_image", "product_collection_id", "c")}
       and not exists (select 1 from product p where p.collection_id = c.id and not ${ours("p.id")})`,
    [PLACEHOLDER_COLLECTIONS.map(({ handle }) => handle), EXAMPLE_PHOTO.collection],
  );
  // A look goes once none of its pieces is left; a real piece's look only loses the example's pin.
  const pins = `select l.look_pin_id as id, l.product_id, p.look_id from look_pin p
    join product_product_look_look_pin l on l.look_pin_id = p.id`;
  await list("pin", `select id from (${pins}) pins where ${ours("product_id")}`);
  await list(
    "look",
    `select look_id as id from (${pins}) pins group by look_id having bool_and(${ours("product_id")})`,
  );
  await list(
    "list",
    `select l.id from price_list l where l.description = ? and not exists
       (select 1 from price p where p.price_list_id = l.id
         and p.price_set_id not in (select id from gone_price_set))`,
    [PLACEHOLDER_SALE.description],
  );
  const shown = [
    ["look_look_category_media_category_image", "look_id", "look"],
    [
      "product_product_collection_category_media_category_image",
      "product_collection_id",
      "collection",
    ],
    [
      "product_product_option_value_category_media_category_image",
      "product_option_value_id",
      "value",
    ],
  ] as const;
  const photos = (is: "in" | "not in") =>
    shown
      .map(
        ([table, column, of]) =>
          `select category_image_id as id from ${table} where ${column} ${is} (select id from gone_${of})`,
      )
      .join(" union ");
  await list(
    "photo",
    `select id from (${photos("in")}) theirs except (${photos("not in")}
       union select category_image_id from product_product_category_category_media_category_image)`,
  );
  // Customers sign in by an emailed link, and only they do (feature 003, R10).
  await list(
    "identity",
    "select distinct auth_identity_id as id from provider_identity where provider = 'email-link'",
  );
}

/** A table's name as PostgreSQL takes it: "order" and "user" are words of its own. */
const quoted = (table: string) => `"${table}"`;
const countOf = async (trx: Transaction, table: string, where = "true"): Promise<number> => {
  const { rows } = await trx.raw(`select count(*)::int as n from ${quoted(table)} where ${where}`);
  return rows[0]?.n as number;
};
const listOf = async (trx: Transaction, sql: string): Promise<string[]> =>
  (await trx.raw(sql)).rows.map(({ one }) => one as string);

/** The trial's rows, by the name the shop gives them. */
const COUNTED: [what: string, table: string, where?: string][] = [
  ["orders", "order"],
  ["returns asked for", "return_request"],
  ["consultations", "consultation"],
  ["customers", "customer"],
  ["bags", "cart"],
  ["newsletter sign-ups", "newsletter_signup"],
  ["reviews", "review"],
  ["emails kept after sending", "notification"],
];
const HALF: [what: string, table: string][] = [
  ["pieces", "product"],
  ["looks", "look"],
  ["collections", "product_collection"],
  ["fabrics, sizes and colours", "product_option_value"],
  ["tags", "product_tag"],
  ["sales", "price_list"],
];
const STAYING: [what: string, table: string][] = [
  ["categories", "product_category"],
  ["codes and offers", "promotion"],
  ["size rules", "custom_size_rule"],
  ["delivery fees", "shipping_option"],
  ["parts of the site's words", "site_content"],
  ["people of the team", "staff_member"],
];

const alive = "deleted_at is null";

async function planOf(trx: Transaction): Promise<TrialPlan> {
  const counted = async (
    entries: [what: string, table: string][],
    where: (table: string) => string,
  ) => {
    const found = [];
    for (const [what, table] of entries) {
      found.push({ what, count: await countOf(trx, table, where(table)) });
    }
    return found.filter(({ count }) => count > 0);
  };
  const going = (table: string) => PARTLY[table] as string;
  const goes = [
    ...(await counted(COUNTED as [string, string][], () => "true")),
    ...(await counted(HALF, (table) => `(${going(table)})`)),
  ];
  const stays = [
    ...(await counted(HALF, (table) => `not (${going(table)}) and ${alive}`)),
    ...(await counted(STAYING, () => alive)),
  ];
  const names = (name: string, table: string, where: string) =>
    listOf(
      trx,
      `select distinct ${name} as one from ${table} where ${going(table)} and ${where} order by 1`,
    );
  const named = {
    pieces: await names("title", "product", alive),
    deleted: await names("title", "product", "deleted_at is not null"),
    looks: await names("name", "look", alive),
    collections: await names("title", "product_collection", alive),
    // A size goes with its piece; a fabric is one of the shop's own list.
    fabrics: await names(
      "value",
      "product_option_value",
      "option_id not in (select id from gone_option)",
    ),
  };
  const recount = await listOf(
    trx,
    `select distinct p.title as one from order_line_item i join product p on p.id = i.product_id
     where p.id not in (select id from gone_product) and p.${alive} order by 1`,
  );
  // Addresses of the site, as the owner types them in a link.
  const links = await listOf(
    trx,
    `select distinct part || ': ' || address as one from site_content,
       (select '/products/' || handle as address from product where id in (select id from gone_product)
        union select '/collections/' || handle from product_collection
          where id in (select id from gone_collection)) a
     where value::text like '%"' || address || '"%' or value::text like '%(' || address || ')%'
     order by 1`,
  );
  // Every row that goes, by how many there are in each table: one more order, and it differs. Not
  // what the shop writes by itself, or it would differ with every email and every nightly job.
  const own: readonly string[] = ["notification", "workflow_execution"];
  const rows: [table: string, count: number][] = [];
  for (const table of CLEARED.filter((one) => !own.includes(one)))
    rows.push([table, await countOf(trx, table)]);
  for (const [table, where] of Object.entries(PARTLY)) {
    rows.push([table, await countOf(trx, table, where)]);
  }
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([rows, named]))
    .digest("hex")
    .slice(0, 16);
  return { goes, named, stays, recount, links, fingerprint };
}

/** Why the trial may not be cleared: the shop is open, or money in it is real. */
async function refusalsOf(trx: Transaction, env: Env): Promise<Refusal[]> {
  const live = /_live_/;
  const { rows } = await trx.raw(
    `select 1 from payment where data::text ~ '_live_'
     union all select 1 from payment_session where data::text ~ '_live_' limit 1`,
  );
  const tables = await listOf(
    trx,
    "select tablename::text as one from pg_tables where schemaname = current_schema()",
  );
  const known = new Set<string>([...CLEARED, ...KEPT, ...Object.keys(PARTLY)]);
  return [
    ...(env.SITE_INDEXABLE === "true" ? (["open"] as const) : []),
    ...(live.test(env.PAYMOB_SECRET_KEY ?? "") ? (["live_keys"] as const) : []),
    ...(rows.length > 0 ? (["live_payment"] as const) : []),
    ...(tables.some((table) => !known.has(table)) ? (["new_table"] as const) : []),
  ];
}

/** What is thrown to leave the transaction with nothing changed. */
class Nothing<T> extends Error {
  constructor(readonly answer: T) {
    super("Nothing is changed");
  }
}

/** Runs `work` and takes back whatever it did. */
async function lookOnly<T>(database: Database, work: (trx: Transaction) => Promise<T>): Promise<T> {
  try {
    return await database.transaction(async (trx): Promise<T> => {
      throw new Nothing(await work(trx));
    });
  } catch (error) {
    if (error instanceof Nothing) return error.answer as T;
    throw error;
  }
}

/** What clearing would remove and keep, or why it may not; changes nothing. */
export function readTrial(
  container: MedusaContainer,
  env: Env = process.env,
): Promise<{ refused: Refusal[] } | { plan: TrialPlan; left: null }> {
  return lookOnly(databaseOf(container), async (trx) => {
    const refused = await refusalsOf(trx, env);
    if (refused.length > 0) return { refused };
    await mark(trx);
    return { plan: await planOf(trx), left: null };
  });
}

/** What of the examples is still in the shop, by name; changes nothing. */
export const examplesLeft = (
  container: MedusaContainer,
): Promise<{
  /** The examples themselves, which clearing removes. */
  examples: string[];
  /** What stays when it does, and still shows one of their photos. */
  photos: string[];
}> =>
  lookOnly(databaseOf(container), async (trx) => {
    await mark(trx);
    const whole = [
      ["title", "product", "product"],
      ["name", "look", "look"],
      ["title", "product_collection", "collection"],
    ] as const;
    const examples = await listOf(
      trx,
      whole
        .map(
          ([name, table]) =>
            `select ${name} as one from ${table} where ${PARTLY[table] as string} and ${alive}`,
        )
        .join(" union all "),
    );
    const shown = [
      ["name", "product_category", "product_category_id", "product_product_category"],
      ["title", "product_collection", "product_collection_id", "product_product_collection"],
      ["value", "product_option_value", "product_option_value_id", "product_product_option_value"],
      ["name", "look", "look_id", "look_look"],
    ] as const;
    const { rows } = await trx.raw(
      `select distinct one from (
         select p.title as one, i.url from image i join product p on p.id = i.product_id
         where i.deleted_at is null and p.deleted_at is null and p.id not in (select id from gone_product)
         ${shown
           .map(
             ([name, table, column, link]) =>
               `union all select t.${name}, i.url from ${link}_category_media_category_image l
                join ${table} t on t.id = l.${column} join category_image i on i.id = l.category_image_id
                where t.deleted_at is null and i.deleted_at is null and l.deleted_at is null
                  and i.id not in (select id from gone_photo)`,
           )
           .join(" ")}) a
       where url ~ ? order by 1`,
      [EXAMPLE_PHOTO.any],
    );
    return { examples, photos: rows.map(({ one }) => one as string) };
  });

/** How often codes were used, and what is set aside of each piece: none, with no order left. */
const RESET = [
  "update promotion set used = 0 where used <> 0",
  `update promotion_campaign_budget set used = 0, raw_used = '{"value": "0", "precision": 20}'
   where used <> 0`,
  `update inventory_level set reserved_quantity = 0, raw_reserved_quantity = '{"value": "0", "precision": 20}'
   where reserved_quantity <> 0`,
];

/**
 * The examples' photo files that only the trial's rows show, by their addresses. A photo the owner
 * uploaded stays in the storage, whatever showed it: no backup holds the files.
 */
async function photosOf(trx: Transaction, storage: string): Promise<string[]> {
  const { rows } = await trx.raw(
    `select distinct url from (
       select url from image where ${PARTLY.image as string}
       union select thumbnail from product where ${PARTLY.product as string}
       union select url from category_image where ${PARTLY.category_image as string}) a
     where starts_with(url, ?) and url ~ ?
       and not exists (select 1 from image i where i.url = a.url and not (${PARTLY.image as string}))
       and not exists (select 1 from product p where p.thumbnail = a.url
         and p.id not in (select id from gone_product))
       and not exists (select 1 from category_image c where c.url = a.url
         and c.id not in (select id from gone_photo))
       and not exists (select 1 from site_content s where s.value::text like '%' || a.url || '%')
     order by 1`,
    [`${storage}/`, EXAMPLE_PHOTO.any],
  );
  return rows.map(({ url }) => url as string);
}

/**
 * Deletes a photo file, and answers whether it is gone. It is asked for once more, as Medusa's S3
 * storage only writes a failed deletion to its log.
 */
async function deleted(container: MedusaContainer, file: string): Promise<boolean> {
  const files = container.resolve(Modules.FILE);
  try {
    await files.deleteFiles(file);
    await files.getAsBuffer(file);
    return false;
  } catch (error) {
    const { name, code } = error as { name: string; code?: string };
    return name === "NoSuchKey" || code === "ENOENT";
  }
}

export interface Cleared {
  plan: TrialPlan;
  /** The photo files that could not be deleted, by their addresses; no row shows them any more. */
  left: string[];
}

/**
 * Clears the trial shown with this fingerprint. Answers why not, or null when what is there is not
 * what was shown, with nothing changed then.
 */
export async function clearTrial(
  container: MedusaContainer,
  fingerprint: string,
  env: Env = process.env,
): Promise<{ refused: Refusal[] } | Cleared | null> {
  const storage = photoStorage(env);
  type Done = { refused: Refusal[] } | { plan: TrialPlan; photos: string[] } | null;
  const done = await databaseOf(container).transaction(async (trx): Promise<Done> => {
    const refused = await refusalsOf(trx, env);
    if (refused.length > 0) return { refused };
    // Nothing is placed or changed while it goes.
    await trx.raw(`lock table ${CLEARED.map(quoted).join(", ")} in exclusive mode`);
    await mark(trx);
    const plan = await planOf(trx);
    if (plan.fingerprint !== fingerprint) return null;
    const photos = await photosOf(trx, storage);
    // What points at a row goes before it.
    for (const table of Object.keys(PARTLY)) {
      await trx.raw(`delete from ${quoted(table)} where ${PARTLY[table] as string}`);
    }
    for (const table of ["credit_line", ...CLEARED]) await trx.raw(`delete from ${quoted(table)}`);
    for (const sql of RESET) await trx.raw(sql);
    return { plan, photos };
  });
  if (done === null || "refused" in done) return done;
  const left: string[] = [];
  for (const photo of done.photos) {
    // A file's id is its name in the storage, the rest of its address.
    const file = decodeURIComponent(photo.slice(storage.length + 1));
    if (!(await deleted(container, file))) left.push(photo);
  }
  return { plan: done.plan, left };
}

// Paymob's settings (feature 004, contracts/paymob.md "Settings", research R1). Pure: the module
// config and the routes read them from the environment with this. Without PAYMOB_SECRET_KEY paying
// online is off; with it, every other setting is needed, so a half-filled .env stops the backend
// at start, naming what is missing. Never logged: they hold Paymob's keys.

export type Env = Readonly<Record<string, string | undefined>>;

/** The ways Paymob takes money, as PAYMOB_INTEGRATION_IDS names them (D29 `method`). */
export const PAYMOB_METHODS = ["card", "apple_pay", "wallet", "valu", "souhoola", "seven"] as const;
export type PaymobMethod = (typeof PAYMOB_METHODS)[number];

export interface PaymobSettings {
  baseUrl: string;
  secretKey: string;
  publicKey: string;
  hmacSecret: string;
  apiKey: string;
  /** The ways switched on, with Paymob's integration id for each. */
  integrations: { method: PaymobMethod; id: number }[];
}

export const PAYMOB_URL = "https://accept.paymob.com";

const NEEDED = [
  "PAYMOB_PUBLIC_KEY",
  "PAYMOB_HMAC_SECRET",
  "PAYMOB_API_KEY",
  "PAYMOB_INTEGRATION_IDS",
] as const;

function read(env: Env, name: string): string | undefined {
  const value = env[name]?.trim();
  return value === "" ? undefined : value;
}

const isMethod = (value: string): value is PaymobMethod =>
  (PAYMOB_METHODS as readonly string[]).includes(value);

function integrations(text: string): PaymobSettings["integrations"] {
  const refused = new Error(
    `PAYMOB_INTEGRATION_IDS must list each way once as way:id, the ways ${PAYMOB_METHODS.join(", ")} (got "${text}")`,
  );
  const list = text.split(",").map((pair) => {
    const found = /^([a-z_]+):(\d+)$/.exec(pair.trim());
    if (found === null) throw refused;
    const [, method = "", id = ""] = found;
    if (!isMethod(method) || Number(id) <= 0) throw refused;
    return { method, id: Number(id) };
  });
  if (new Set(list.map((entry) => entry.method)).size !== list.length) throw refused;
  return list;
}

/** Paymob's settings, or null when paying online is off. */
export function paymobSettings(env: Env): PaymobSettings | null {
  const secretKey = read(env, "PAYMOB_SECRET_KEY");
  if (secretKey === undefined) return null;
  const missing = NEEDED.filter((name) => read(env, name) === undefined);
  if (missing.length > 0) {
    throw new Error(
      `Paying online needs these settings with PAYMOB_SECRET_KEY: ${missing.join(", ")}. See apps/backend/.env.example.`,
    );
  }
  const given = read(env, "PAYMOB_BASE_URL") ?? PAYMOB_URL;
  const url = URL.canParse(given) ? new URL(given) : null;
  if (url === null || (url.protocol !== "http:" && url.protocol !== "https:")) {
    throw new Error(`PAYMOB_BASE_URL must be an http or https address (got "${given}")`);
  }
  const setting = (name: (typeof NEEDED)[number]) => read(env, name) as string;
  return {
    baseUrl: given.replace(/\/+$/, ""),
    secretKey,
    publicKey: setting("PAYMOB_PUBLIC_KEY"),
    hmacSecret: setting("PAYMOB_HMAC_SECRET"),
    apiKey: setting("PAYMOB_API_KEY"),
    integrations: integrations(setting("PAYMOB_INTEGRATION_IDS")),
  };
}

/** The ways checkout offers to pay online, in the shop's order; none when paying online is off. */
export function waysOn(settings: PaymobSettings | null): PaymobMethod[] {
  const on = new Set(settings?.integrations.map((entry) => entry.method));
  return PAYMOB_METHODS.filter((method) => on.has(method));
}

/** The way a transaction was paid, by its integration id; an integration not listed is a card. */
export function methodFor(settings: PaymobSettings, integrationId: number): PaymobMethod {
  return settings.integrations.find((entry) => entry.id === integrationId)?.method ?? "card";
}

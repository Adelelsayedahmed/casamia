// @ts-check
// A pretend Paymob for development and tests (feature 004, research R13, contracts/paymob.md
// "The stand-in"). It answers Paymob's calls at the same paths and with the same shapes, serves a
// plain Unified Checkout page with Pay, Decline and Close, and signs its notices as Paymob does.
// Everything is kept in memory. It never sees real money or real keys.
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";

/** The secret the stand-in signs with when PAYMOB_HMAC_SECRET is not set. Not a real key. */
export const DEFAULT_HMAC_SECRET = "stand-in-hmac-secret";

/** The notice fields Paymob signs, in its order (contracts/paymob.md step 1). */
export const HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
];

const BODY_LIMIT = 1_000_000;
const OWNER = 302852;
const PROFILE = 164295;
const NOTICE_TIMEOUT_MS = 10_000;

/**
 * The stand-in's integration ids and what each pays with. An id it does not know pays as a card.
 * @type {Map<number, { name: string, source: { pan: string, sub_type: string, type: string } }>}
 */
const METHODS = new Map([
  [1001, { name: "Card", source: { pan: "4242", sub_type: "Visa", type: "card" } }],
  [1002, { name: "Apple Pay", source: { pan: "4242", sub_type: "Visa", type: "apple_pay" } }],
  [
    1003,
    { name: "Mobile wallet", source: { pan: "01010101010", sub_type: "wallet", type: "wallet" } },
  ],
  [1004, { name: "valU", source: { pan: "01010101010", sub_type: "valu", type: "valu" } }],
  [
    1005,
    { name: "souhoola", source: { pan: "01010101010", sub_type: "souhoola", type: "souhoola" } },
  ],
  [1006, { name: "seven", source: { pan: "01010101010", sub_type: "seven", type: "kiosk" } }],
]);

/** @param {number} id */
function methodOf(id) {
  return (
    METHODS.get(id) ?? {
      name: `Method ${String(id)}`,
      source: { pan: "4242", sub_type: "Visa", type: "card" },
    }
  );
}

/**
 * @typedef {{ name: string, amount: number, quantity: number }} Item
 * @typedef {{
 *   id: string, intention_order_id: number, client_secret: string, amount: number, currency: string,
 *   payment_methods: number[], items: Item[], billing_data: Record<string, unknown>,
 *   special_reference: string, notification_url: string, redirection_url: string,
 *   expiration: number, created_at: string, createdMs: number, transactions: number[]
 * }} Intention
 * @typedef {{
 *   id: number, pending: boolean, amount_cents: number, success: boolean, is_auth: boolean,
 *   is_capture: boolean, is_standalone_payment: boolean, is_voided: boolean, is_refunded: boolean,
 *   is_3d_secure: boolean, integration_id: number, profile_id: number,
 *   has_parent_transaction: boolean, parent_transaction: number | null,
 *   order: { id: number, created_at: string, delivery_needed: boolean, merchant: { id: number },
 *     amount_cents: number, currency: string, merchant_order_id: string },
 *   created_at: string, currency: string,
 *   source_data: { pan: string, sub_type: string, type: string },
 *   error_occured: boolean, owner: number, data: { message: string }
 * }} Transaction
 * @typedef {{ type: "TRANSACTION", obj: Transaction }} Notice
 * @typedef {{ url: string, status: number | null, error: string | null }} Delivery
 * @typedef {{ transaction_id: number, amount_cents: number, result: "succeeded" | "refused" | "waiting" }} RefundCall
 * @typedef {{
 *   outage: boolean, deliverNotices: boolean, refunds: "succeed" | "refuse" | "late" | "wait",
 *   refuseMessage: string, refundDelayMs: number,
 *   inquiryTamper: "none" | "amount" | "order" | "currency", inquiryRefunds: boolean
 * }} Settings
 * @typedef {{
 *   port: number, host?: string, hmacSecret: string, localhostAlias?: string,
 *   log?: (line: string) => void
 * }} StartOptions
 * @typedef {{ url: string, close: () => Promise<void> }} StandIn
 */

/** @returns {Settings} */
function defaultSettings() {
  return {
    outage: false,
    deliverNotices: true,
    refunds: "succeed",
    refuseMessage: "Refund declined by the bank",
    refundDelayMs: 0,
    inquiryTamper: "none",
    inquiryRefunds: true,
  };
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** @param {unknown} value @returns {value is number} */
function isWhole(value) {
  return Number.isSafeInteger(value);
}

/** @param {unknown} value @returns {value is string} */
function nonEmpty(value) {
  return typeof value === "string" && value.trim() !== "";
}

/** @param {unknown} value @returns {value is string} */
function isHttpUrl(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const { protocol } = new URL(value);
  return protocol === "http:" || protocol === "https:";
}

/** @param {string} text */
function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** @param {number} cents */
function egp(cents) {
  return `EGP ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(cents / 100)}`;
}

/**
 * The value at a dotted path of a notice's `obj`, as Paymob writes it into the signed text.
 * @param {Record<string, unknown>} obj
 * @param {string} path
 */
function textAt(obj, path) {
  /** @type {unknown} */
  let value = obj;
  for (const key of path.split(".")) value = /** @type {Record<string, unknown>} */ (value)[key];
  return String(value);
}

/**
 * Paymob's HMAC of a notice: SHA-512 over the signed fields' values, lower-case hex.
 * @param {Transaction} obj
 * @param {string} secret
 */
export function signNotice(obj, secret) {
  const text = HMAC_FIELDS.map((path) => textAt(obj, path)).join("");
  return createHmac("sha512", secret).update(text).digest("hex");
}

/**
 * What is wrong with an intention's body, or null when it is one Paymob would accept.
 * @param {unknown} body
 */
function intentionError(body) {
  if (!isRecord(body)) return "The body must be a JSON object.";
  if (!isWhole(body.amount) || body.amount <= 0)
    return "amount must be a whole number of piasters above 0.";
  if (body.currency !== "EGP") return "currency must be EGP.";
  const methods = body.payment_methods;
  if (!Array.isArray(methods) || methods.length === 0 || !methods.every(isWhole)) {
    return "payment_methods must be a list of integration ids.";
  }
  if (!Array.isArray(body.items)) return "items must be a list.";
  let sum = 0;
  for (const item of /** @type {unknown[]} */ (body.items)) {
    if (
      !isRecord(item) ||
      !nonEmpty(item.name) ||
      !isWhole(item.amount) ||
      !isWhole(item.quantity) ||
      item.quantity <= 0
    ) {
      return "Each item needs a name, a whole amount and a quantity above 0.";
    }
    sum += item.amount * item.quantity;
  }
  if (sum !== body.amount) return "items must add up to amount.";
  const billing = body.billing_data;
  if (
    !isRecord(billing) ||
    !["first_name", "last_name", "email", "phone_number"].every((key) => nonEmpty(billing[key]))
  ) {
    return "billing_data needs first_name, last_name, email and phone_number.";
  }
  if (!nonEmpty(body.special_reference)) return "special_reference is required.";
  if (!isHttpUrl(body.notification_url) || !isHttpUrl(body.redirection_url)) {
    return "notification_url and redirection_url must be http or https addresses.";
  }
  if (!isWhole(body.expiration) || body.expiration <= 0)
    return "expiration must be a whole number of seconds above 0.";
  return null;
}

/**
 * What is wrong with a change to the settings, or null.
 * @param {Record<string, unknown>} change
 */
function settingsError(change) {
  const allowed = Object.keys(defaultSettings());
  for (const [key, value] of Object.entries(change)) {
    if (!allowed.includes(key)) return `Unknown setting ${key}.`;
    if (["outage", "deliverNotices", "inquiryRefunds"].includes(key) && typeof value !== "boolean")
      return `${key} is true or false.`;
    if (
      key === "refunds" &&
      !["succeed", "refuse", "late", "wait"].includes(/** @type {string} */ (value))
    ) {
      return "refunds is succeed, refuse, late or wait.";
    }
    if (key === "refuseMessage" && !nonEmpty(value)) return "refuseMessage is a message.";
    if (key === "refundDelayMs" && (!isWhole(value) || value < 0))
      return "refundDelayMs is a whole number from 0.";
    if (
      key === "inquiryTamper" &&
      !["none", "amount", "order", "currency"].includes(/** @type {string} */ (value))
    ) {
      return "inquiryTamper is none, amount, order or currency.";
    }
  }
  return null;
}

/**
 * Reads a request's body as text, or null when it is larger than the limit.
 * @param {import("node:http").IncomingMessage} req
 * @returns {Promise<string | null>}
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    /** @type {Buffer[]} */
    const chunks = [];
    let size = 0;
    req.on("data", (/** @type {Buffer} */ chunk) => {
      size += chunk.length;
      if (size <= BODY_LIMIT) chunks.push(chunk);
    });
    req.on("end", () => {
      resolve(size > BODY_LIMIT ? null : Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", reject);
  });
}

/** @param {string} text @returns {unknown} */
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The stand-in's settings from the environment: PORT (8030), PAYMOB_HMAC_SECRET and
 * LOCALHOST_ALIAS, the name a container uses for this machine (docker-compose.dev.yml).
 * @param {Readonly<Record<string, string | undefined>>} env
 * @returns {StartOptions}
 */
export function settingsFromEnv(env) {
  const given = (env.PORT ?? "").trim();
  const port = given === "" ? "8030" : given;
  if (!/^\d{1,5}$/.test(port)) throw new Error(`PORT must be a port number (got "${port}")`);
  const secret = (env.PAYMOB_HMAC_SECRET ?? "").trim();
  return {
    port: Number(port),
    host: "0.0.0.0",
    hmacSecret: secret === "" ? DEFAULT_HMAC_SECRET : secret,
    localhostAlias: (env.LOCALHOST_ALIAS ?? "").trim(),
  };
}

/**
 * Starts the stand-in.
 * @param {StartOptions} options
 * @returns {Promise<StandIn>}
 */
export async function startStandIn({
  port,
  host = "127.0.0.1",
  hmacSecret,
  localhostAlias = "",
  log = console.log,
}) {
  // Numbers start from the clock, so a stand-in started again never repeats one the backend has
  // already handled (it handles each transaction id once).
  let nextOrder = Date.now();
  let nextTransaction = Date.now();
  let settings = defaultSettings();
  /** @type {Map<string, Intention>} */
  let intentions = new Map();
  /** @type {Map<number, { obj: Transaction, intention: Intention, refunded: number }>} */
  let transactions = new Map();
  /** @type {RefundCall[]} */
  let refunds = [];
  /** @type {Delivery[]} */
  let deliveries = [];
  /** @type {Set<string>} */
  let tokens = new Set();
  /** @type {string[]} */
  let calls = [];
  /** @type {Set<NodeJS.Timeout>} */
  const timers = new Set();

  /** @param {(intention: Intention) => boolean} test */
  const findIntention = (test) => [...intentions.values()].find(test);

  /**
   * Posts a notice to an address, as Paymob's callback does.
   * @param {string} address
   * @param {Notice} notice
   * @param {string | null} hmac
   */
  async function deliver(address, notice, hmac) {
    const target = new URL(address);
    if (
      localhostAlias !== "" &&
      (target.hostname === "localhost" || target.hostname === "127.0.0.1")
    ) {
      target.hostname = localhostAlias;
    }
    if (hmac !== null) target.searchParams.set("hmac", hmac);
    /** @type {Delivery} */
    const delivery = { url: target.toString(), status: null, error: null };
    deliveries.push(delivery);
    try {
      const res = await fetch(target, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(notice),
        signal: AbortSignal.timeout(NOTICE_TIMEOUT_MS),
      });
      await res.arrayBuffer();
      delivery.status = res.status;
    } catch (error) {
      delivery.error = String(error);
    }
    return delivery.status;
  }

  /**
   * A new transaction on an attempt.
   * @param {Intention} intention
   * @param {"paid" | "declined" | "pending"} outcome
   * @param {number} methodId
   * @returns {Transaction}
   */
  function newTransaction(intention, outcome, methodId) {
    const method = methodOf(methodId);
    /** @type {Transaction} */
    const obj = {
      id: nextTransaction++,
      pending: outcome === "pending",
      amount_cents: intention.amount,
      success: outcome === "paid",
      is_auth: false,
      is_capture: false,
      is_standalone_payment: true,
      is_voided: false,
      is_refunded: false,
      is_3d_secure: method.source.type === "card",
      integration_id: methodId,
      profile_id: PROFILE,
      has_parent_transaction: false,
      parent_transaction: null,
      order: {
        id: intention.intention_order_id,
        created_at: intention.created_at,
        delivery_needed: false,
        merchant: { id: PROFILE },
        amount_cents: intention.amount,
        currency: "EGP",
        merchant_order_id: intention.special_reference,
      },
      created_at: new Date().toISOString().replace("Z", ""),
      currency: "EGP",
      source_data: { ...method.source },
      error_occured: false,
      owner: OWNER,
      data: {
        message: { paid: "Approved", declined: "Do not honour", pending: "Pending" }[outcome],
      },
    };
    transactions.set(obj.id, { obj, intention, refunded: 0 });
    intention.transactions.push(obj.id);
    return obj;
  }

  /**
   * A copy of a notice changed for a test, with the HMAC to send it with.
   * @param {Transaction} obj
   * @param {string | undefined} tamper
   * @returns {{ notice: Notice, hmac: string | null }}
   */
  function prepared(obj, tamper) {
    /** @type {Transaction} */
    const copy = structuredClone(obj);
    if (tamper === "amount") copy.amount_cents += 100;
    if (tamper === "order") copy.order.id += 1;
    if (tamper === "currency") copy.currency = "USD";
    if (tamper === "pounds") copy.amount_cents /= 100;
    const notice = /** @type {Notice} */ ({ type: "TRANSACTION", obj: copy });
    if (tamper === "no_hmac") return { notice, hmac: null };
    return {
      notice,
      hmac: signNotice(copy, tamper === "hmac" ? `${hmacSecret}-wrong` : hmacSecret),
    };
  }

  /**
   * A transaction as the inquiry answers it: as it is, or changed for a test.
   * @param {Transaction} obj
   * @param {Settings["inquiryTamper"]} tamper
   * @returns {Transaction}
   */
  function answered(obj, tamper) {
    if (tamper === "none") return obj;
    const copy = structuredClone(obj);
    if (tamper === "amount") copy.amount_cents += 100;
    // Another Paymob order, as the notices' "order" change.
    if (tamper === "order") copy.order.id += 1;
    if (tamper === "currency") copy.currency = "USD";
    return copy;
  }

  /** @param {Intention} intention */
  const view = (intention) => ({
    ...intention,
    transactions: intention.transactions.map(
      (id) => /** @type {{ obj: Transaction }} */ (transactions.get(id)).obj,
    ),
  });

  /** @param {Intention} intention */
  const ended = (intention) => Date.now() > intention.createdMs + intention.expiration * 1000;

  /**
   * @typedef {{ status: number, json?: unknown, html?: string, location?: string }} Answer
   * @param {string} method
   * @param {URL} url
   * @param {string} text
   * @returns {Promise<Answer>}
   */
  async function testRoute(method, url, text) {
    const route = `${method} ${url.pathname}`;
    if (route === "GET /__test/intentions") {
      // By the backend's reference (the payment session) or the page's client secret.
      const reference = url.searchParams.get("special_reference");
      const secret = url.searchParams.get("client_secret");
      const list = [...intentions.values()].filter(
        (i) =>
          (reference === null || i.special_reference === reference) &&
          (secret === null || i.client_secret === secret),
      );
      return { status: 200, json: list.map(view) };
    }
    if (route === "GET /__test/refunds") return { status: 200, json: refunds };
    if (route === "GET /__test/deliveries") return { status: 200, json: deliveries };
    // Every Paymob call received, as "METHOD /path", oldest first.
    if (route === "GET /__test/calls") return { status: 200, json: calls };
    if (route === "POST /__test/reset") {
      settings = defaultSettings();
      intentions = new Map();
      transactions = new Map();
      refunds = [];
      deliveries = [];
      tokens = new Set();
      calls = [];
      return { status: 200, json: {} };
    }
    const body = parseJson(text);
    if (route === "POST /__test/refund-outcome") return refundOutcome(body);
    if (route === "POST /__test/settings") {
      if (!isRecord(body))
        return { status: 400, json: { detail: "The body must be a JSON object." } };
      const error = settingsError(body);
      if (error !== null) return { status: 400, json: { detail: error } };
      settings = { ...settings, .../** @type {Partial<Settings>} */ (body) };
      return { status: 200, json: settings };
    }
    if (route === "POST /__test/notice") return testNotice(body);
    return { status: 404, json: { detail: "Not found." } };
  }

  /**
   * POST /__test/notice: a new notice for an attempt, or one sent again; changed, held back or late.
   * @param {unknown} body
   * @returns {Promise<Answer>}
   */
  async function testNotice(body) {
    if (!isRecord(body))
      return { status: 400, json: { detail: "The body must be a JSON object." } };
    const tampers = [undefined, "hmac", "no_hmac", "amount", "order", "currency", "pounds"];
    if (!tampers.includes(/** @type {string | undefined} */ (body.tamper))) {
      return {
        status: 400,
        json: { detail: "tamper is hmac, no_hmac, amount, order, currency or pounds." },
      };
    }
    const tamper = /** @type {string | undefined} */ (body.tamper);
    /** @type {Transaction} */
    let obj;
    /** @type {Intention} */
    let intention;
    if (body.transaction_id !== undefined) {
      const known = transactions.get(/** @type {number} */ (body.transaction_id));
      if (known === undefined) return { status: 404, json: { detail: "Unknown transaction." } };
      ({ obj, intention } = known);
    } else if (body.intention_id !== undefined) {
      const found = intentions.get(/** @type {string} */ (body.intention_id));
      if (found === undefined) return { status: 404, json: { detail: "Unknown intention." } };
      const outcome = /** @type {"paid" | "declined" | "pending"} */ (body.outcome);
      if (!["paid", "declined", "pending"].includes(outcome)) {
        return { status: 400, json: { detail: "outcome is paid, declined or pending." } };
      }
      intention = found;
      obj = newTransaction(found, outcome, /** @type {number} */ (found.payment_methods[0]));
    } else {
      return { status: 400, json: { detail: "Give transaction_id or intention_id." } };
    }
    const { notice, hmac } = prepared(obj, tamper);
    const answer = {
      transaction: obj,
      notice,
      hmac,
      delivered: /** @type {number | null} */ (null),
    };
    if (body.deliver === false) return { status: 200, json: answer };
    const delay = isWhole(body.delay_ms) ? body.delay_ms : 0;
    if (delay > 0) {
      const timer = setTimeout(() => {
        timers.delete(timer);
        void deliver(intention.notification_url, notice, hmac);
      }, delay);
      timers.add(timer);
      return { status: 202, json: answer };
    }
    answer.delivered = await deliver(intention.notification_url, notice, hmac);
    return { status: 200, json: answer };
  }

  /**
   * Paymob's own calls and pages.
   * @param {string} method
   * @param {URL} url
   * @param {import("node:http").IncomingHttpHeaders} headers
   * @param {string} text
   * @returns {Promise<Answer>}
   */
  async function paymobRoute(method, url, headers, text) {
    calls.push(`${method} ${url.pathname}`);
    if (settings.outage) return { status: 503, json: { detail: "Paymob is unavailable." } };
    const route = `${method} ${url.pathname}`;
    const hasSecretKey = /^Token \S+$/.test(headers.authorization ?? "");
    if (route === "POST /v1/intention/") {
      if (!hasSecretKey)
        return { status: 401, json: { detail: "Authentication credentials were not provided." } };
      return createIntention(parseJson(text));
    }
    if (route === "GET /unifiedcheckout/") return checkoutPage(url.searchParams);
    if (route === "POST /unifiedcheckout/") return pressed(new URLSearchParams(text));
    if (route === "POST /api/acceptance/void_refund/refund") {
      if (!hasSecretKey)
        return { status: 401, json: { detail: "Authentication credentials were not provided." } };
      return refund(parseJson(text));
    }
    if (route === "POST /api/auth/tokens") {
      const body = parseJson(text);
      if (!isRecord(body) || !nonEmpty(body.api_key))
        return { status: 403, json: { detail: "incorrect credentials" } };
      const token = `tok_${randomBytes(24).toString("hex")}`;
      tokens.add(token);
      return { status: 201, json: { token, profile: { id: PROFILE } } };
    }
    const order = /^\/api\/ecommerce\/orders\/(\d+)$/.exec(url.pathname);
    if (method === "GET" && order !== null) {
      const bearer = /^Bearer (\S+)$/.exec(headers.authorization ?? "");
      if (bearer === null || !tokens.has(/** @type {string} */ (bearer[1]))) {
        return { status: 401, json: { detail: "Invalid token." } };
      }
      const found = findIntention((i) => i.intention_order_id === Number(order[1]));
      if (found === undefined) return { status: 404, json: { detail: "Not found." } };
      // A test can make the answer disagree with the attempt (research R7: nothing is placed).
      // Nor do Paymob's docs promise the refunds in it, only their payment marked as refunded.
      const list = view(found)
        .transactions.filter((t) => settings.inquiryRefunds || !t.has_parent_transaction)
        .map((t) => answered(t, settings.inquiryTamper));
      const paid = list
        .filter((t) => t.success && !t.has_parent_transaction)
        .reduce((sum, t) => sum + t.amount_cents, 0);
      return {
        status: 200,
        json: {
          id: found.intention_order_id,
          created_at: found.created_at,
          merchant_order_id: found.special_reference,
          amount_cents: found.amount,
          currency: found.currency,
          paid_amount_cents: paid,
          transactions: list,
        },
      };
    }
    return { status: 404, json: { detail: "Not found." } };
  }

  /** @param {unknown} body @returns {Answer} */
  function createIntention(body) {
    const error = intentionError(body);
    if (error !== null) return { status: 400, json: { detail: error } };
    const fields =
      /** @type {Omit<Intention, "id" | "intention_order_id" | "client_secret" | "created_at" | "createdMs" | "transactions">} */ (
        body
      );
    if (findIntention((i) => i.special_reference === fields.special_reference) !== undefined) {
      return { status: 400, json: { detail: "special_reference must be unique." } };
    }
    const createdMs = Date.now();
    /** @type {Intention} */
    const intention = {
      id: `pi_test_${randomBytes(12).toString("hex")}`,
      intention_order_id: nextOrder++,
      client_secret: `csk_test_${randomBytes(16).toString("hex")}`,
      amount: fields.amount,
      currency: fields.currency,
      payment_methods: fields.payment_methods,
      items: fields.items,
      billing_data: fields.billing_data,
      special_reference: fields.special_reference,
      notification_url: fields.notification_url,
      redirection_url: fields.redirection_url,
      expiration: fields.expiration,
      created_at: new Date(createdMs).toISOString().replace("Z", ""),
      createdMs,
      transactions: [],
    };
    intentions.set(intention.id, intention);
    return {
      status: 201,
      json: {
        id: intention.id,
        intention_order_id: intention.intention_order_id,
        client_secret: intention.client_secret,
        amount: intention.amount,
        currency: intention.currency,
        payment_methods: intention.payment_methods,
        special_reference: intention.special_reference,
        status: "intended",
        created: intention.created_at,
      },
    };
  }

  /** @param {string} title @param {string} content @returns {string} */
  const page = (title, content) =>
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)} · Paymob stand-in</title><style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#222}.badge{display:inline-block;background:#fde68a;padding:.2rem .6rem;border-radius:1rem;font-size:.85rem}button{font-size:1rem;padding:.6rem 1.2rem;margin-inline-end:.5rem}fieldset{margin:1rem 0}</style></head><body><main><p class="badge">Paymob stand-in · test mode · no real money</p>${content}</main></body></html>`;

  /** @param {URLSearchParams} query @returns {Answer} */
  function checkoutPage(query) {
    const secret = query.get("clientSecret") ?? "";
    if ((query.get("publicKey") ?? "") === "")
      return { status: 400, html: page("Missing key", "<h1>No public key was given.</h1>") };
    const intention = findIntention((i) => i.client_secret === secret);
    if (intention === undefined)
      return { status: 404, html: page("Unknown", "<h1>This payment is not known.</h1>") };
    if (ended(intention))
      return { status: 410, html: page("Ended", "<h1>This payment has ended.</h1>") };
    const items = intention.items
      .map(
        (item) =>
          `<li>${escapeHtml(item.name)} × ${String(item.quantity)}: ${egp(item.amount * item.quantity)}</li>`,
      )
      .join("");
    const methods = intention.payment_methods
      .map(
        (id, index) =>
          `<label><input type="radio" name="method" value="${String(id)}"${index === 0 ? " checked" : ""}> ${escapeHtml(methodOf(id).name)}</label><br>`,
      )
      .join("");
    return {
      status: 200,
      html: page(
        "Pay",
        `<h1>Pay ${egp(intention.amount)}</h1><ul>${items}</ul><form method="post" action="/unifiedcheckout/"><input type="hidden" name="clientSecret" value="${escapeHtml(intention.client_secret)}"><fieldset><legend>Way to pay</legend>${methods}</fieldset><button name="action" value="pay">Pay</button><button name="action" value="decline">Decline</button><button name="action" value="close">Close</button></form>`,
      ),
    };
  }

  /** @param {URLSearchParams} form @returns {Promise<Answer>} */
  async function pressed(form) {
    const intention = findIntention((i) => i.client_secret === form.get("clientSecret"));
    if (intention === undefined)
      return { status: 404, html: page("Unknown", "<h1>This payment is not known.</h1>") };
    if (ended(intention))
      return { status: 410, html: page("Ended", "<h1>This payment has ended.</h1>") };
    const action = form.get("action");
    if (action === "close") {
      return {
        status: 200,
        html: page("Closed", "<h1>Payment window closed.</h1><p>You can close this tab.</p>"),
      };
    }
    if (action !== "pay" && action !== "decline")
      return { status: 400, html: page("Unknown", "<h1>Unknown button.</h1>") };
    const methodId = Number(form.get("method"));
    if (!intention.payment_methods.includes(methodId)) {
      return { status: 400, html: page("Unknown", "<h1>This way to pay is not offered.</h1>") };
    }
    const obj = newTransaction(intention, action === "pay" ? "paid" : "declined", methodId);
    const hmac = signNotice(obj, hmacSecret);
    if (settings.deliverNotices)
      await deliver(intention.notification_url, { type: "TRANSACTION", obj }, hmac);
    const back = new URL(intention.redirection_url);
    for (const [key, value] of Object.entries({
      id: String(obj.id),
      pending: String(obj.pending),
      success: String(obj.success),
      amount_cents: String(obj.amount_cents),
      currency: obj.currency,
      order: String(obj.order.id),
      merchant_order_id: obj.order.merchant_order_id,
      hmac,
    })) {
      back.searchParams.set(key, value);
    }
    return { status: 303, location: back.toString() };
  }

  /** @param {unknown} body @returns {Promise<Answer>} */
  async function refund(body) {
    if (
      !isRecord(body) ||
      !isWhole(body.transaction_id) ||
      !isWhole(body.amount_cents) ||
      body.amount_cents <= 0
    ) {
      return {
        status: 400,
        json: { detail: "transaction_id and amount_cents above 0 are required." },
      };
    }
    const known = transactions.get(body.transaction_id);
    if (known === undefined) return { status: 404, json: { detail: "Transaction not found." } };
    /** @type {RefundCall} */
    const call = {
      transaction_id: body.transaction_id,
      amount_cents: body.amount_cents,
      result: "refused",
    };
    refunds.push(call);
    // As it was set when asked, however long the answer takes.
    const { refunds: mode, refuseMessage, refundDelayMs } = settings;
    if (refundDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, refundDelayMs));
    /** @param {string} message */
    const refused = (message) => ({
      status: 200,
      json: {
        id: null,
        success: false,
        pending: false,
        amount_cents: call.amount_cents,
        data: { message },
      },
    });
    if (mode === "refuse") return refused(refuseMessage);
    if (!known.obj.success || known.obj.has_parent_transaction)
      return refused("This transaction can't be refunded.");
    if (call.amount_cents > known.obj.amount_cents - known.refunded) {
      return refused("The refund is more than is left to refund.");
    }
    known.refunded += call.amount_cents;
    const waiting = mode === "wait";
    call.result = waiting ? "waiting" : "succeeded";
    const obj = newTransaction(
      known.intention,
      waiting ? "pending" : "paid",
      known.obj.integration_id,
    );
    Object.assign(obj, {
      amount_cents: call.amount_cents,
      is_refunded: true,
      has_parent_transaction: true,
      parent_transaction: known.obj.id,
      data: { message: waiting ? "Pending" : "Refunded" },
    });
    // Its notice comes once a test says what became of it.
    if (waiting) return { status: 200, json: obj };
    known.obj.is_refunded = true;
    if (settings.deliverNotices) {
      await deliver(
        known.intention.notification_url,
        { type: "TRANSACTION", obj },
        signNotice(obj, hmacSecret),
      );
    }
    return { status: 200, json: obj };
  }

  /**
   * What became of a refund Paymob was still working on (`refunds: "wait"`): the bank made it or
   * not. Answers its notice, not sent.
   * @param {unknown} body
   * @returns {Answer}
   */
  function refundOutcome(body) {
    const { transaction_id, outcome } = isRecord(body) ? body : {};
    const known = transactions.get(/** @type {number} */ (transaction_id));
    if (!known?.obj.pending || !known.obj.has_parent_transaction)
      return { status: 404, json: { detail: "No refund is waiting with this number." } };
    if (outcome !== "succeeded" && outcome !== "failed")
      return { status: 400, json: { detail: "outcome is succeeded or failed." } };
    const succeeded = outcome === "succeeded";
    Object.assign(known.obj, {
      pending: false,
      success: succeeded,
      data: { message: succeeded ? "Refunded" : settings.refuseMessage },
    });
    // A refund's own payment is always known.
    const parent = /** @type {{ obj: Transaction, refunded: number }} */ (
      transactions.get(/** @type {number} */ (known.obj.parent_transaction))
    );
    if (succeeded) parent.obj.is_refunded = true;
    else parent.refunded -= known.obj.amount_cents;
    const { notice, hmac } = prepared(known.obj, undefined);
    return { status: 200, json: { transaction: known.obj, notice, hmac } };
  }

  const server = createServer((req, res) => {
    void (async () => {
      // Node's server always gives a request's method and address.
      const method = /** @type {string} */ (req.method);
      const url = new URL(/** @type {string} */ (req.url), "http://stand-in");
      const text = await readBody(req);
      /** @type {Answer} */
      const answer =
        text === null
          ? { status: 413, json: { detail: "The body is too large." } }
          : url.pathname.startsWith("/__test/")
            ? await testRoute(method, url, text)
            : await paymobRoute(method, url, req.headers, text);
      log(`${method} ${url.pathname} ${String(answer.status)}`);
      if (answer.location !== undefined) {
        res.writeHead(answer.status, { location: answer.location }).end();
      } else if (answer.html !== undefined) {
        res
          .writeHead(answer.status, { "content-type": "text/html; charset=utf-8" })
          .end(answer.html);
      } else {
        res
          .writeHead(answer.status, { "content-type": "application/json" })
          .end(JSON.stringify(answer.json));
      }
    })();
  });

  await new Promise((resolve) =>
    server.listen(port, host, () => {
      resolve(undefined);
    }),
  );
  const address = /** @type {import("node:net").AddressInfo} */ (server.address());
  return {
    url: `http://127.0.0.1:${String(address.port)}`,
    close: () =>
      new Promise((resolve) => {
        for (const timer of timers) clearTimeout(timer);
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

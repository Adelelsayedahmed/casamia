// The calls to Paymob (feature 004, contracts/paymob.md "Calls out", research R2, R7, R10): create
// an attempt (intention), refund, and ask about an attempt (the inquiry). Amounts go to Paymob in
// piasters; Casamia's are whole pounds. Paymob down, too slow or answering nonsense is
// `PaymobUnavailable` for an attempt or an inquiry; a refund answers what became of it.
import type { PaymobSettings } from "./settings";

/** Paymob can't be used just now: checkout answers `online_unavailable`. */
export class PaymobUnavailable extends Error {
  override name = "PaymobUnavailable";
}

export interface IntentionInput {
  /** Whole pounds. */
  amount: number;
  /** Adding up to `amount`, in whole pounds each. */
  items: { name: string; amount: number; quantity: number }[];
  billing: {
    /** The full name; Paymob gets its last word as the last name. */
    name: string;
    email: string;
    phone: string;
    /** The governorate's code. */
    governorate: string;
    city: string;
    street: string;
    building: string;
    floor: string;
    apartment: string;
  };
  /** The payment session's id, sent back by Paymob as `merchant_order_id`. */
  reference: string;
  notificationUrl: string;
  redirectionUrl: string;
  expiresInSeconds: number;
}

export interface Intention {
  intentionId: string;
  intentionOrderId: number;
  clientSecret: string;
}

export type RefundAnswer =
  | { status: "succeeded"; refundId: number }
  | { status: "pending"; refundId: number | null }
  | { status: "failed"; failure: string };

/** A transaction as Paymob's notices and inquiry carry it: the fields Casamia reads. */
export interface PaymobTransaction {
  id: number;
  success: boolean;
  pending: boolean;
  amount_cents: number;
  currency: string;
  integration_id: number;
  has_parent_transaction: boolean;
  is_refunded: boolean;
  parent_transaction?: number | null;
  order: { id: number; merchant_order_id: string };
  source_data: { pan: string | null; sub_type: string | null; type: string | null };
  [field: string]: unknown;
}

export interface ClientTimeouts {
  intentionMs?: number;
  refundMs?: number;
  inquiryMs?: number;
  /** How long a token is used before a new one is asked for. */
  tokenMs?: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** What fetch fails with when the request never left: Paymob can't have done anything. */
const NEVER_SENT = [
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
];

const unreadable = () => new PaymobUnavailable("Paymob's answer could not be read");
const unreached = (error: unknown) =>
  new PaymobUnavailable(`Paymob could not be reached: ${(error as Error).name}`);

/** Paymob needs every billing field: an empty one is sent as NA. */
const orNa = (value: string) => (value.trim() === "" ? "NA" : value.trim());

function names(full: string): { first_name: string; last_name: string } {
  const words = full.trim().split(/\s+/);
  if (words.length === 1) return { first_name: words[0] as string, last_name: "-" };
  return { first_name: words.slice(0, -1).join(" "), last_name: words.at(-1) as string };
}

async function bodyOf(res: Response): Promise<unknown> {
  try {
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

export class PaymobClient {
  private token: { value: string; until: number } | null = null;
  private readonly timeouts: Required<ClientTimeouts>;

  constructor(
    private readonly settings: PaymobSettings,
    timeouts: ClientTimeouts = {},
  ) {
    this.timeouts = {
      intentionMs: 10_000,
      refundMs: 15_000,
      inquiryMs: 10_000,
      tokenMs: 50 * 60_000,
      ...timeouts,
    };
  }

  private call(path: string, ms: number, init: RequestInit): Promise<Response> {
    return fetch(`${this.settings.baseUrl}${path}`, { ...init, signal: AbortSignal.timeout(ms) });
  }

  private post(path: string, ms: number, body: unknown, authorization?: string): Promise<Response> {
    return this.call(path, ms, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(authorization === undefined ? {} : { authorization }),
      },
      body: JSON.stringify(body),
    });
  }

  /** The address that opens Paymob's page for an attempt (Unified Checkout). */
  checkoutUrl(clientSecret: string): string {
    const query = new URLSearchParams({ publicKey: this.settings.publicKey, clientSecret });
    return `${this.settings.baseUrl}/unifiedcheckout/?${query.toString()}`;
  }

  /** A new attempt: `POST /v1/intention/`. */
  async createIntention(input: IntentionInput): Promise<Intention> {
    const { billing } = input;
    let res: Response;
    try {
      res = await this.post(
        "/v1/intention/",
        this.timeouts.intentionMs,
        {
          amount: input.amount * 100,
          currency: "EGP",
          payment_methods: this.settings.integrations.map((entry) => entry.id),
          items: input.items.map((item) => ({ ...item, amount: item.amount * 100 })),
          billing_data: {
            ...names(billing.name),
            email: billing.email,
            phone_number: billing.phone,
            country: "EG",
            state: orNa(billing.governorate),
            city: orNa(billing.city),
            street: orNa(billing.street),
            building: orNa(billing.building),
            floor: orNa(billing.floor),
            apartment: orNa(billing.apartment),
          },
          special_reference: input.reference,
          notification_url: input.notificationUrl,
          redirection_url: input.redirectionUrl,
          expiration: input.expiresInSeconds,
        },
        `Token ${this.settings.secretKey}`,
      );
    } catch (error) {
      throw unreached(error);
    }
    if (!res.ok) throw new PaymobUnavailable(`Paymob answered ${String(res.status)}`);
    const body = await bodyOf(res);
    if (
      !isRecord(body) ||
      typeof body.id !== "string" ||
      !Number.isSafeInteger(body.intention_order_id) ||
      typeof body.client_secret !== "string"
    ) {
      throw unreadable();
    }
    return {
      intentionId: body.id,
      intentionOrderId: body.intention_order_id as number,
      clientSecret: body.client_secret,
    };
  }

  /**
   * A refund of `amount` pounds on a paid transaction. Paymob too slow, down, cut off or still
   * working on it: pending (its notice, or the inquiry, settles it). Paymob never reached: failed,
   * as no refund can have been made.
   */
  async refund(transactionId: number, amount: number): Promise<RefundAnswer> {
    let res: Response;
    try {
      res = await this.post(
        "/api/acceptance/void_refund/refund",
        this.timeouts.refundMs,
        { transaction_id: transactionId, amount_cents: amount * 100 },
        `Token ${this.settings.secretKey}`,
      );
    } catch (error) {
      const { cause } = error as { cause?: { code?: string } };
      if (!NEVER_SENT.includes(cause?.code ?? "")) return { status: "pending", refundId: null };
      return { status: "failed", failure: "Paymob could not be reached" };
    }
    if (res.status >= 500) return { status: "pending", refundId: null };
    const body = await bodyOf(res);
    if (!res.ok) {
      const detail = isRecord(body) && typeof body.detail === "string" ? body.detail : null;
      return { status: "failed", failure: detail ?? `Paymob answered ${String(res.status)}` };
    }
    const record = isRecord(body) ? body : {};
    const refundId = Number.isSafeInteger(record.id) ? (record.id as number) : null;
    if (record.pending === true) return { status: "pending", refundId };
    if (record.success === true && refundId !== null) return { status: "succeeded", refundId };
    if (record.success === false) {
      const data = isRecord(record.data) ? record.data : {};
      const message = typeof data.message === "string" ? data.message : "Paymob refused the refund";
      return { status: "failed", failure: message };
    }
    return { status: "pending", refundId };
  }

  /** Whether Paymob takes the shop's API key. Throws when Paymob can't be reached or is down. */
  async takesKey(): Promise<boolean> {
    const { status } = await this.askToken();
    if (status >= 500) throw new PaymobUnavailable(`Paymob answered ${String(status)}`);
    return status < 400;
  }

  private async askToken(): Promise<Response> {
    try {
      return await this.post("/api/auth/tokens", this.timeouts.inquiryMs, {
        api_key: this.settings.apiKey,
      });
    } catch (error) {
      throw unreached(error);
    }
  }

  private async newToken(): Promise<string> {
    const res = await this.askToken();
    if (!res.ok) throw new PaymobUnavailable(`Paymob answered ${String(res.status)}`);
    const body = await bodyOf(res);
    if (!isRecord(body) || typeof body.token !== "string") throw unreadable();
    this.token = { value: body.token, until: Date.now() + this.timeouts.tokenMs };
    return body.token;
  }

  private async order(intentionOrderId: number, token: string): Promise<Response> {
    return this.call(`/api/ecommerce/orders/${String(intentionOrderId)}`, this.timeouts.inquiryMs, {
      headers: { authorization: `Bearer ${token}` },
    });
  }

  /**
   * The inquiry (research R7): the transactions Paymob holds for an attempt, by its
   * `intention_order_id`; none for an attempt Paymob doesn't know.
   */
  async inquire(intentionOrderId: number): Promise<PaymobTransaction[]> {
    let res: Response;
    try {
      const kept = this.token !== null && this.token.until > Date.now() ? this.token.value : null;
      res = await this.order(intentionOrderId, kept ?? (await this.newToken()));
      if (res.status === 401 && kept !== null)
        res = await this.order(intentionOrderId, await this.newToken());
    } catch (error) {
      if (error instanceof PaymobUnavailable) throw error;
      throw unreached(error);
    }
    if (res.status === 404) return [];
    if (!res.ok) throw new PaymobUnavailable(`Paymob answered ${String(res.status)}`);
    const body = await bodyOf(res);
    if (!isRecord(body) || !Array.isArray(body.transactions)) throw unreadable();
    return body.transactions as PaymobTransaction[];
  }
}

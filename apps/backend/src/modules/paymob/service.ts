// The `paymob` payment provider (feature 004, research R1): Medusa's record of an attempt to pay
// through Paymob (data-model.md D29). It never asks Paymob whether something is paid: an attempt is
// captured only once the shop's own confirmation (a verified notice, or Paymob's answer to the
// shop's own question, research R3, R7) has written Paymob's transaction on it. The attempt itself
// is made at Paymob by the hold workflow, with the session's id as its reference (research R2), so
// the shopper's details are never copied into the session.
import {
  AbstractPaymentProvider,
  MathBN,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types";
import { attemptOf, isPaid } from "./attempt";
import { PaymobClient } from "./client";
import type { PaymobSettings } from "./settings";

export interface PaymobProviderOptions {
  /** Paymob's settings, or null when paying online is off (no PAYMOB_SECRET_KEY). */
  settings: PaymobSettings | null;
}

/** The attempt's data alone (D29), or nothing. */
const kept = (data: unknown): Record<string, unknown> => ({ ...attemptOf(data) });

export default class PaymobProviderService extends AbstractPaymentProvider<PaymobProviderOptions> {
  static override identifier = "paymob";

  private readonly client: PaymobClient | null;

  constructor(cradle: Record<string, unknown>, options: PaymobProviderOptions) {
    super(cradle, options);
    this.client = options.settings === null ? null : new PaymobClient(options.settings);
  }

  private status(data: unknown) {
    const attempt = attemptOf(data);
    return {
      status: isPaid(attempt) ? PaymentSessionStatus.CAPTURED : PaymentSessionStatus.PENDING,
      data: { ...attempt },
    };
  }

  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    return Promise.resolve({
      id: String(input.data?.session_id),
      data: kept(input.data),
      status: PaymentSessionStatus.PENDING,
    });
  }

  updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return Promise.resolve({ data: kept(input.data) });
  }

  authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    return Promise.resolve(this.status(input.data));
  }

  getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return Promise.resolve(this.status(input.data));
  }

  /** Paymob takes the money at once: nothing to capture there. */
  capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return Promise.resolve({ data: input.data ?? {} });
  }

  /** An unpaid attempt simply ends at Paymob. */
  cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return Promise.resolve({ data: input.data ?? {} });
  }

  deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return Promise.resolve({ data: input.data ?? {} });
  }

  retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return Promise.resolve({ data: input.data ?? {} });
  }

  /**
   * A refund through Paymob (research R10). A refusal throws with Paymob's reason, so Medusa marks
   * the refund failed and it can be tried again; still working on it keeps the data as it is.
   */
  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    if (this.client === null) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Paying online is off: PAYMOB_SECRET_KEY is not set",
      );
    }
    const attempt = attemptOf(input.data);
    if (!isPaid(attempt)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This payment has no Paymob transaction to refund",
      );
    }
    const amount = MathBN.convert(input.amount).toNumber();
    if (!Number.isSafeInteger(amount) || amount < 1) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `A refund must be a whole number of pounds from 1 (got ${String(amount)})`,
      );
    }
    const answer = await this.client.refund(attempt.transaction_id, amount);
    if (answer.status === "failed") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Paymob refused the refund: ${answer.failure}`,
      );
    }
    return { data: { ...input.data } };
  }

  /** Paymob's notices come to the shop's own route, /hooks/paymob (research R3). */
  getWebhookActionAndData(): Promise<WebhookActionResult> {
    return Promise.resolve({ action: PaymentActions.NOT_SUPPORTED });
  }
}

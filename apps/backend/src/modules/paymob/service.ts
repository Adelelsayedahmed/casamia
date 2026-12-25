// The `paymob` payment provider (feature 004, research R1): Medusa's record of an attempt to pay
// through Paymob (data-model.md D29). It never calls Paymob: an attempt is captured only
// once the shop's own confirmation (a verified notice, or Paymob's answer to the shop's own
// question, research R3, R7) has written Paymob's transaction on it, and a refund is recorded only
// once its money went back. The attempt itself is made at Paymob by the hold workflow, with the
// session's id as its reference (research R2), so the shopper's details are never copied into the
// session.
import {
  AbstractPaymentProvider,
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
import { REFUND_KEY } from "./refund-key";

/** The attempt's data alone (D29), or nothing. */
const kept = (data: unknown): Record<string, unknown> => ({ ...attemptOf(data) });

export default class PaymobProviderService extends AbstractPaymentProvider {
  static override identifier = "paymob";

  constructor(cradle: Record<string, unknown>, options: Record<string, unknown> = {}) {
    super(cradle, options);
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
   * The money went back before Medusa hears of it: the shop's own refund flow asks Paymob, or the
   * team makes a bank transfer, and Medusa's refund is written then (workflows/refund, research
   * R10). A refund Medusa starts by itself is refused, so no money ever goes back that the team did
   * not send (FR-021).
   */
  refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    if (input.context?.idempotency_key?.startsWith(REFUND_KEY) !== true) {
      return Promise.reject(
        new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "A payment made online is refunded on the order's “Casamia order” panel",
        ),
      );
    }
    return Promise.resolve({ data: input.data ?? {} });
  }

  /** Paymob's notices come to the shop's own route, /hooks/paymob (research R3). */
  getWebhookActionAndData(): Promise<WebhookActionResult> {
    return Promise.resolve({ action: PaymentActions.NOT_SUPPORTED });
  }
}

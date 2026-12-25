// The "Casamia order" panel (feature 003 D17, D25, option A "in the main column", Adel, 22 Dec
// 2026), under Medusa's order summary: what Medusa's own page does not show. Every part of the
// address, the mobile, the checkout's language, each custom size with the rule that priced it,
// the payment and the delivery. "Mark delivered" sits at its top, and a request to cancel that
// waits shows as a strip above the rows with Decline and "Accept and cancel" (T063, T071, option
// A "all in the one panel"). Each button asks to confirm first, in Medusa's own window. A coupon
// code and a waived delivery fee show as their own rows (feature 003 PR 4, Adel, 23 Dec 2026).
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { Badge, Button, Container, Heading, Text, toast, usePrompt } from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { call, send } from "../lib/request";
import { sizeText } from "../../lib/size-text";

export interface CasamiaOrder {
  name: string;
  mobile: string;
  address: {
    governorate: string;
    governorateName: string;
    city: string;
    street: string;
    building: string;
    floor: string | null;
    apartment: string | null;
    landmark: string | null;
  };
  locale: "en" | "ar";
  customSizes: {
    title: string;
    lengthCm: number;
    widthCm: number;
    heightCm: number | null;
    rule: string;
  }[];
  status: "placed" | "delivered" | "cancelled";
  /** When it was delivered or cancelled. */
  statusAt: string | null;
  paid: boolean;
  total: number;
  toCollect: number;
  /** The payments made online, with each way and Paymob's reference (feature 004). */
  onlinePayments: {
    method: "card" | "apple_pay" | "wallet" | "valu" | "souhoola" | "seven";
    cardLast4: string | null;
    amount: number;
    reference: number;
  }[];
  /** The request to cancel that waits for the team's answer. */
  cancelRequest: { id: string; reason: string | null; at: string } | null;
  /** The coupon code, what it takes off, and its discount on this order. */
  coupon: { code: string; kind: "percent" | "amount"; value: number; discount: number } | null;
  /** The delivery fee an offer waived, and the offer's name. */
  waivedFee: { fee: number; offer: string } | null;
}

const LANGUAGES = { en: "English", ar: "Arabic" } as const;
const egp = (amount: number) => `EGP ${amount.toLocaleString("en-US")}`;
// "2 Feb 2027", in Egypt. "Africa/Cairo" is only the time zone's identifier.
const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Cairo",
});
const day = (iso: string) => DAY.format(new Date(iso));
/** Where Medusa's own order page keeps the order it shows (its query keys). */
const MEDUSA_KEYS = [["orders"]];

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[160px_1fr] gap-x-4 px-6 py-3">
    <Text size="small" className="text-ui-fg-subtle">
      {label}
    </Text>
    <Text size="small" as="div">
      {children}
    </Text>
  </div>
);

/** A way to pay online as the team reads it; Paymob's own names kept as they are. */
const WAYS: Record<CasamiaOrder["onlinePayments"][number]["method"], string> = {
  card: "card",
  apple_pay: "Apple Pay",
  wallet: "mobile wallet",
  valu: "valU",
  souhoola: "souhoola",
  seven: "seven",
};

function payment(order: CasamiaOrder): string {
  if (order.status === "cancelled") return "Cancelled: nothing to collect";
  if (order.onlinePayments.length > 0) {
    const each = order.onlinePayments.map(
      ({ method, cardLast4, amount, reference }) =>
        `${egp(amount)}, ${cardLast4 === null ? WAYS[method] : `card ending ${cardLast4}`} (Paymob ${String(reference)})`,
    );
    return `Paid online: ${each.join("; ")}`;
  }
  return order.paid
    ? `Cash on delivery: ${egp(order.total)}, paid`
    : `Cash on delivery: ${egp(order.toCollect)} to collect`;
}

function delivery(order: CasamiaOrder): string {
  if (order.status === "delivered") return `Delivered on ${day(order.statusAt as string)}`;
  if (order.status === "cancelled") {
    return `Not delivered: cancelled on ${day(order.statusAt as string)}`;
  }
  return "Not delivered yet";
}

const CasamiaOrderWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const [order, setOrder] = useState<CasamiaOrder | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = usePrompt();
  const queryClient = useQueryClient();

  // Loaded again whenever Medusa's own buttons change the order (Capture payment, Cancel order, a
  // fulfillment), so the panel never shows what was before. An older answer that comes after a
  // newer one is dropped.
  useEffect(() => {
    let current = true;
    void call<CasamiaOrder>(`/admin/orders/${data.id}/casamia`)
      .then(
        (answer) => ({ answer }),
        () => null,
      )
      .then((result) => {
        if (!current) return;
        if (result === null) setFailed(true);
        else setOrder(result.answer);
      });
    return () => {
      current = false;
    };
  }, [data.id, data.status, data.payment_status, data.fulfillment_status]);

  if (order === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The Casamia details could not be loaded. Reload the page to try again."
            : "Loading the Casamia details…"}
        </Text>
      </Container>
    );
  }

  /** Asks first; then does it, shows the answer and refreshes Medusa's own order page. */
  const act = async (
    question: { title: string; description: string; confirmText: string },
    path: string,
  ) => {
    if (!(await confirm({ ...question, cancelText: "Cancel" }))) return;
    setBusy(true);
    try {
      setOrder(await call<CasamiaOrder>(path, send({})));
      for (const queryKey of MEDUSA_KEYS) void queryClient.invalidateQueries({ queryKey });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const number = String(data.display_id);
  const request = order.cancelRequest;

  const a = order.address;
  const street = [
    a.street,
    `building ${a.building}`,
    ...(a.floor === null ? [] : [`floor ${a.floor}`]),
    ...(a.apartment === null ? [] : [`apartment ${a.apartment}`]),
  ].join(", ");
  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-3 px-6 py-4">
        <Heading level="h2">Casamia order</Heading>
        <div className="flex items-center gap-2">
          <Badge size="2xsmall">{`Language: ${LANGUAGES[order.locale]}`}</Badge>
          {order.status === "placed" && request === null && (
            <Button
              size="small"
              variant="primary"
              disabled={busy}
              onClick={() =>
                void act(
                  {
                    title: `Mark order ${number} delivered?`,
                    description:
                      "This records the delivery of every piece and emails the customer, with an invitation to review.",
                    confirmText: "Mark delivered",
                  },
                  `/admin/orders/${data.id}/mark-delivered`,
                )
              }
            >
              Mark delivered
            </Button>
          )}
        </div>
      </div>
      {request !== null && (
        <div className="bg-ui-tag-orange-bg grid gap-1.5 px-6 py-4">
          <Text size="small" weight="plus">
            {`Cancellation requested on ${day(request.at)}`}
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            {request.reason === null ? (
              "No reason given"
            ) : (
              <>
                {"Reason: “"}
                <bdi>{request.reason}</bdi>
                {"”"}
              </>
            )}
          </Text>
          <div className="mt-1 flex gap-2">
            <Button
              size="small"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void act(
                  {
                    title: "Decline the request?",
                    description:
                      "The order goes on, and the customer is emailed. They may ask again.",
                    confirmText: "Decline",
                  },
                  `/admin/cancel-requests/${request.id}/decline`,
                )
              }
            >
              Decline
            </Button>
            <Button
              size="small"
              variant="danger"
              disabled={busy}
              onClick={() =>
                void act(
                  {
                    title: `Accept and cancel order ${number}?`,
                    description:
                      "The order is cancelled, its stock comes back, and the customer is emailed.",
                    confirmText: "Accept and cancel",
                  },
                  `/admin/cancel-requests/${request.id}/accept`,
                )
              }
            >
              Accept and cancel
            </Button>
          </div>
        </div>
      )}
      <Row label="Delivery address">
        {order.name}
        <br />
        {street}
        <br />
        {`${a.city}, ${a.governorateName}`}
        {a.landmark === null ? null : (
          <>
            <br />
            {`Landmark: ${a.landmark}`}
          </>
        )}
      </Row>
      <Row label="Mobile">
        <span dir="ltr">{order.mobile}</span>
      </Row>
      <Row label="Custom sizes">
        {order.customSizes.length === 0
          ? "None"
          : order.customSizes.map((size, at) => (
              <div key={at}>
                {`${size.title}: ${sizeText(size)} cm, priced by the rule "${size.rule}"`}
              </div>
            ))}
      </Row>
      {order.coupon !== null && (
        <Row label="Coupon code">
          <span className="font-mono">{order.coupon.code}</span>
          {`, ${order.coupon.kind === "percent" ? `${String(order.coupon.value)}%` : egp(order.coupon.value)} off: − ${egp(order.coupon.discount)}`}
        </Row>
      )}
      {order.waivedFee !== null && (
        <Row label="Delivery fee">
          {`${egp(order.waivedFee.fee)}, waived by the offer “${order.waivedFee.offer}”`}
        </Row>
      )}
      <Row label="Payment">{payment(order)}</Row>
      <Row label="Delivery">{delivery(order)}</Row>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "order.details.after" });

export default CasamiaOrderWidget;

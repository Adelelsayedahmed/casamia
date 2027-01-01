// What the "Casamia order" panel and its forms share (widgets/casamia-order.tsx, order-refunds.tsx):
// the order as `GET /admin/orders/:id/casamia` answers it, the words for ways to pay, and the
// drawer's fields.
import { Button, Drawer, Input, Label, Text } from "@medusajs/ui";
import type { ReactNode } from "react";
import type { DeliveryPlan } from "../../lib/delivery-plan";
import type { PanelReturn, Returnable } from "../../lib/order-returns";
import type { AgreedTo } from "../../lib/order-terms";
import type { OnlineMethod, OnlinePaid } from "../../lib/order-money";
import { WAY_NAMES } from "../../lib/way-names";
import type { Progress } from "./order-stage";

export type RecordedWay = "cash_showroom" | "card_machine" | "cash_on_delivery" | "bank_transfer";

export interface Payment {
  id: string;
  /** What a refund through Paymob names. */
  paymentId: string;
  way: "online" | RecordedWay;
  /** How Paymob took it, with Paymob's reference; null for one the team recorded. */
  online: {
    method: OnlineMethod;
    cardLast4: string | null;
    reference: number;
  } | null;
  amount: number;
  /** A moment online, the day the team gave (YYYY-MM-DD) otherwise. */
  paidOn: string;
  note: string | null;
  recordedBy: string | null;
  removed: { by: string | null; at: string } | null;
  /** When the team asked for it, if it was paid through that link. */
  requestedOn: string | null;
  /** Recorded by mistake: it can be removed while none of its money went back. */
  removable: boolean;
}

/** Money going back, through Paymob on one payment or by bank transfer. */
export interface Refund {
  id: string;
  way: "paymob" | "bank_transfer";
  amount: number;
  status: "to_send" | "pending" | "sent" | "failed";
  /** Paymob's reason, once it failed. */
  failure: string | null;
  at: string;
  by: string | null;
  sentAt: string | null;
  sentBy: string | null;
  /** The payment it goes back on; null by bank transfer. */
  paymentId: string | null;
  canRetry: boolean;
}

/** What cancelling asks, with money paid: the most that can be kept, and what there is to share. */
export interface CancelTerms {
  most: number;
  net: number;
  /** The payments made online, newest first: money goes back on them first. */
  online: OnlinePaid[];
}

/** The payment the team asked for last. */
export interface PaymentRequest {
  id: string;
  amount: number;
  status: "waiting" | "paid" | "ended" | "replaced";
  /** The last day its link works (YYYY-MM-DD). */
  until: string;
  askedAt: string;
  askedBy: string | null;
  link: string;
  /** The team's own WhatsApp, with the message written. */
  whatsapp: string;
}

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
  /** The terms and returns policy it was placed under (feature 006); null for an older order. */
  agreedTo: AgreedTo[] | null;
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
  total: number;
  /** Where it stands and how it got there (feature 005, contracts/admin-api.md "Stages"). */
  progress: Progress;
  /** The day agreed with the customer (feature 005 phase 3); null before there is one. */
  delivery: DeliveryPlan | null;
  /** Its returns, oldest first, and what the team can still start one for (feature 005 phase 6). */
  returns: PanelReturn[];
  returnable: Returnable[];
  /** The payments and the money (contracts/admin-api.md `PanelMoney`). */
  money: {
    payments: Payment[];
    refunds: Refund[];
    /** The most one refund can send back now, on each payment made online and by bank transfer. */
    refundable: {
      online: { paymentId: string; max: number; wholeOnly: boolean }[];
      bankTransfer: number;
    };
    /** With nothing paid, or nothing left of it, cancelling asks nothing: null. */
    cancel: CancelTerms | null;
    request: PaymentRequest | null;
    /** What "Request payment" offers; null when nothing can be asked for. */
    offer: { amount: number; sharePercent: number; linkDays: number } | null;
    paid: number;
    refunded: number;
    /** What went back or is on its way: a refund says what was seen of it, and what is owed back. */
    goneBack: number;
    /** What the order costs now: its total less its returns and what was given back. */
    costs: number;
    /** The payments made online, newest first: money goes back on them first. */
    online: OnlinePaid[];
    stillToPay: number;
    owedBack: number;
    /** What a cancelled order keeps. */
    kept: number | null;
    can: {
      record: boolean;
      request: boolean;
      cancel: boolean;
      /** The Owner's alone (feature 005, FR-016). */
      refund: boolean;
      removePayment: boolean;
      cancelPaid: boolean;
      settleReturn: boolean;
    };
  };
  /** The request to cancel that waits for the team's answer. */
  cancelRequest: { id: string; reason: string | null; at: string } | null;
  /** The coupon code, what it takes off, and its discount on this order. */
  coupon: { code: string; kind: "percent" | "amount"; value: number; discount: number } | null;
  /** The delivery fee an offer waived, and the offer's name. */
  waivedFee: { fee: number; offer: string } | null;
}

export const egp = (amount: number) => `EGP ${amount.toLocaleString("en-US")}`;
// "2 Feb 2027", in Egypt. "Africa/Cairo" is only the time zone's identifier.
const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Cairo",
});
export const day = (iso: string) => DAY.format(new Date(iso));
/** The ways the team records, in the form's order. */
export const RECORDED = (
  ["cash_showroom", "card_machine", "cash_on_delivery", "bank_transfer"] as const
).map((way) => [way, WAY_NAMES[way]] as const);

/** A way to pay online as the team reads it; Paymob's own names kept as they are. */
const WAYS: Record<OnlineMethod, string> = {
  card: "card",
  apple_pay: "Apple Pay",
  wallet: "mobile wallet",
  valu: "valU",
  souhoola: "souhoola",
  seven: "seven",
};

/** "card ending 4242", or "valU". */
export const onlineName = ({ method, cardLast4 }: NonNullable<Payment["online"]>) =>
  cardLast4 === null ? WAYS[method] : `card ending ${cardLast4}`;

export function wayName({ way, online }: Payment): string {
  if (online !== null) return `Paid online, ${onlineName(online)}`;
  return WAY_NAMES[way];
}

/** In place of a button only the Owner has. */
export const OwnerDoes = ({ what }: { what: string }) => (
  <Text
    size="xsmall"
    className="text-ui-fg-subtle self-center"
  >{`${what}: the owner does this`}</Text>
);

export const Total = ({
  label,
  amount,
  bold,
}: {
  label: string;
  amount: number;
  bold?: boolean;
}) => (
  <div className="flex justify-between gap-4">
    <Text size="small" weight={bold ? "plus" : "regular"}>
      {label}
    </Text>
    <Text size="small" weight={bold ? "plus" : "regular"}>
      {egp(amount)}
    </Text>
  </div>
);

export const Field = ({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint: string;
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-y-2">
    <Label htmlFor={id} size="small" weight="plus">
      {label}
    </Label>
    {children}
    <Text id={`${id}-hint`} size="xsmall" className="text-ui-fg-subtle">
      {hint}
    </Text>
  </div>
);

export const AmountInput = ({
  id,
  min = 1,
  max,
  value,
  onChange,
}: {
  id: string;
  min?: number;
  max: number;
  value: string;
  onChange: (value: string) => void;
}) => (
  <Input
    id={id}
    type="number"
    required
    min={min}
    max={max}
    step={1}
    aria-describedby={`${id}-hint`}
    value={value}
    onChange={(event) => {
      onChange(event.target.value);
    }}
  />
);

export const FormButtons = ({
  submit,
  busy,
  ready = true,
  back = "Cancel",
  danger = false,
}: {
  submit: string;
  busy: boolean;
  /** False while what the button would do is still being worked out. */
  ready?: boolean;
  /** The button that closes the drawer and changes nothing. */
  back?: string;
  danger?: boolean;
}) => (
  <Drawer.Footer>
    <Drawer.Close asChild>
      <Button size="small" variant="secondary">
        {back}
      </Button>
    </Drawer.Close>
    <Button
      size="small"
      type="submit"
      variant={danger ? "danger" : "primary"}
      disabled={!ready}
      isLoading={busy}
    >
      {submit}
    </Button>
  </Drawer.Footer>
);

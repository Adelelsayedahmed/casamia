// The "Casamia order" panel (feature 003 D17, D25, option A "in the main column", Adel, 22 Dec
// 2026), under Medusa's order summary: what Medusa's own page does not show. Every part of the
// address, the mobile, the checkout's language, each custom size with the rule that priced it,
// and the delivery. "Mark delivered" sits at its top, and a request to cancel that
// waits shows as a strip above the rows with Decline and "Accept and cancel" (T063, T071, option
// A "all in the one panel"). Each button asks to confirm first, in Medusa's own window. A coupon
// code and a waived delivery fee show as their own rows (feature 003 PR 4, Adel, 23 Dec 2026).
// The "Payments" part (feature 004 T057, Adel's picks A, 25 Dec 2026) sits above the rows: every
// payment, then the totals like a receipt; "Record payment" slides in from the side; "Remove" asks
// first and leaves the payment struck through; "Mark delivered" names the cash it records.
// "Request payment" slides in the same way, and while the customer has not paid, a strip above the
// payments sends the link on WhatsApp, copies it, records it as paid or asks for another amount
// (T083, Adel's picks A, 25 Dec 2026).
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  RadioGroup,
  Text,
  Textarea,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, type SyntheticEvent, useEffect, useState } from "react";
import { call, send } from "../lib/request";
import { egyptDay } from "../../lib/egypt-days";
import { sizeText } from "../../lib/size-text";

type RecordedWay = "cash_showroom" | "card_machine" | "cash_on_delivery" | "bank_transfer";

interface Payment {
  id: string;
  way: "online" | RecordedWay;
  /** How Paymob took it, with Paymob's reference; null for one the team recorded. */
  online: {
    method: "card" | "apple_pay" | "wallet" | "valu" | "souhoola" | "seven";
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
}

/** The payment the team asked for last. */
interface PaymentRequest {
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
  /** The payments and the money (contracts/admin-api.md `PanelMoney`). */
  money: {
    payments: Payment[];
    request: PaymentRequest | null;
    /** What "Request payment" offers; null when nothing can be asked for. */
    offer: { amount: number; sharePercent: number; linkDays: number } | null;
    paid: number;
    stillToPay: number;
    owedBack: number;
    can: { record: boolean; request: boolean };
  };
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

/** The ways the team records, in the form's order. */
const RECORDED: [RecordedWay, string][] = [
  ["cash_showroom", "Cash at the showroom"],
  ["card_machine", "Card machine at the showroom"],
  ["cash_on_delivery", "Cash on delivery"],
  ["bank_transfer", "Bank transfer"],
];
const RECORDED_NAMES = Object.fromEntries(RECORDED) as Record<RecordedWay, string>;

/** A way to pay online as the team reads it; Paymob's own names kept as they are. */
const WAYS: Record<NonNullable<Payment["online"]>["method"], string> = {
  card: "card",
  apple_pay: "Apple Pay",
  wallet: "mobile wallet",
  valu: "valU",
  souhoola: "souhoola",
  seven: "seven",
};

function wayName({ way, online }: Payment): string {
  if (online !== null) {
    return `Paid online, ${online.cardLast4 === null ? WAYS[online.method] : `card ending ${online.cardLast4}`}`;
  }
  return RECORDED_NAMES[way as RecordedWay];
}

/** Under a payment's way: who recorded or removed it, or Paymob's reference. */
function trace({ online, recordedBy, removed, requestedOn }: Payment): string | null {
  if (removed !== null) return `Removed by ${removed.by ?? "the team"} on ${day(removed.at)}`;
  if (online !== null) {
    const asked = requestedOn === null ? "" : ` · the payment requested on ${day(requestedOn)}`;
    return `Paymob ${String(online.reference)}${asked}`;
  }
  return recordedBy === null ? null : `Recorded by ${recordedBy}`;
}

const PaymentLine = ({
  payment,
  busy,
  onRemove,
}: {
  payment: Payment;
  busy: boolean;
  onRemove: () => void;
}) => {
  const struck = payment.removed === null ? "" : "text-ui-fg-muted line-through";
  const under = trace(payment);
  return (
    <li className="flex items-start justify-between gap-4">
      <div>
        <Text size="small" className={struck}>
          {`${wayName(payment)} · ${day(payment.paidOn)}`}
        </Text>
        {under !== null && (
          <Text size="xsmall" className="text-ui-fg-subtle">
            {under}
          </Text>
        )}
        {payment.note !== null && (
          <Text size="xsmall" className="text-ui-fg-subtle">
            {"Note: "}
            <bdi>{payment.note}</bdi>
          </Text>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Text size="small" className={struck}>
          {egp(payment.amount)}
        </Text>
        {payment.removed !== null && <Badge size="2xsmall">Removed</Badge>}
        {payment.removed === null && payment.online === null && (
          <Button
            size="small"
            variant="transparent"
            disabled={busy}
            aria-label={`Remove ${egp(payment.amount)}, ${wayName(payment)}`}
            onClick={onRemove}
          >
            Remove
          </Button>
        )}
      </div>
    </li>
  );
};

const Total = ({ label, amount, bold }: { label: string; amount: number; bold?: boolean }) => (
  <div className="flex justify-between gap-4">
    <Text size="small" weight={bold ? "plus" : "regular"}>
      {label}
    </Text>
    <Text size="small" weight={bold ? "plus" : "regular"}>
      {egp(amount)}
    </Text>
  </div>
);

const Field = ({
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

const AmountInput = ({
  id,
  max,
  value,
  onChange,
}: {
  id: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
}) => (
  <Input
    id={id}
    type="number"
    required
    min={1}
    max={max}
    step={1}
    aria-describedby={`${id}-hint`}
    value={value}
    onChange={(event) => {
      onChange(event.target.value);
    }}
  />
);

const FormButtons = ({ submit, busy }: { submit: string; busy: boolean }) => (
  <Drawer.Footer>
    <Drawer.Close asChild>
      <Button size="small" variant="secondary">
        Cancel
      </Button>
    </Drawer.Close>
    <Button size="small" type="submit" isLoading={busy}>
      {submit}
    </Button>
  </Drawer.Footer>
);

/**
 * "Request payment", with the share of the settings filled in; "Change amount" with the waiting
 * one's amount, whose link the new request ends.
 */
const RequestPaymentForm = ({
  number,
  stillToPay,
  offer,
  waiting,
  busy,
  onSend,
}: {
  number: string;
  stillToPay: number;
  offer: NonNullable<CasamiaOrder["money"]["offer"]>;
  waiting: PaymentRequest | null;
  busy: boolean;
  onSend: (body: { amount: number }) => void;
}) => {
  const [amount, setAmount] = useState(String(waiting?.amount ?? offer.amount));
  // Less than the share when less is still to pay.
  const isShare = waiting === null && offer.amount < stillToPay;
  const upTo = `up to ${egp(stillToPay)}, what is still to pay`;
  const days = offer.linkDays === 1 ? "1 day" : `${String(offer.linkDays)} days`;
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        onSend({ amount: Number(amount) });
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`${waiting === null ? "Request payment" : "Change amount"} · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
        <Field
          id="request-amount"
          label="Amount (EGP)"
          hint={
            isShare
              ? `${String(offer.sharePercent)}% of the order. Change it to any amount ${upTo}`
              : `Any amount ${upTo}`
          }
        >
          <AmountInput id="request-amount" max={stillToPay} value={amount} onChange={setAmount} />
        </Field>
        <Text size="small" className="text-ui-fg-subtle">
          {`The customer is emailed a link to pay, which works for ${days}. You can then send it on WhatsApp too.`}
          {waiting !== null && " The link sent before stops working."}
        </Text>
      </Drawer.Body>
      <FormButtons submit="Send request" busy={busy} />
    </form>
  );
};

/** Copies the link; a browser that refuses says so. */
async function copyLink(link: string) {
  try {
    await navigator.clipboard.writeText(link);
    toast.success("Link copied");
  } catch {
    toast.error("The link could not be copied");
  }
}

/** The payment the customer was asked for and has not paid yet. */
const WaitingStrip = ({
  request,
  busy,
  onRecord,
  onChange,
}: {
  request: PaymentRequest;
  busy: boolean;
  onRecord: () => void;
  onChange: () => void;
}) => (
  <div className="bg-ui-tag-orange-bg grid gap-1.5 rounded-md px-4 py-3">
    <Text size="small" weight="plus">
      {`Waiting for ${egp(request.amount)}`}
    </Text>
    <Text size="small" className="text-ui-fg-subtle">
      {`Asked on ${day(request.askedAt)}${request.askedBy === null ? "" : ` by ${request.askedBy}`} · the link works until ${day(request.until)}`}
    </Text>
    <div className="mt-1 flex flex-wrap gap-2">
      <Button size="small" variant="primary" asChild>
        <a href={request.whatsapp} target="_blank" rel="noreferrer">
          Send on WhatsApp
        </a>
      </Button>
      <Button size="small" variant="secondary" onClick={() => void copyLink(request.link)}>
        Copy link
      </Button>
      <Button size="small" variant="secondary" disabled={busy} onClick={onRecord}>
        Record as paid
      </Button>
      <Button size="small" variant="secondary" disabled={busy} onClick={onChange}>
        Change amount
      </Button>
    </div>
  </div>
);

/** What the form records: an amount typed in, or the waiting request, whose amount stands. */
type Recorded = { way: RecordedWay; paidOn: string; note: string } & (
  { amount: number } | { requestId: string }
);

/** "Record payment": the browser checks each field; the backend checks them again. */
const RecordPaymentForm = ({
  number,
  stillToPay,
  asked,
  busy,
  onRecord,
}: {
  number: string;
  stillToPay: number;
  /** "Record as paid": the waiting request. */
  asked: PaymentRequest | null;
  busy: boolean;
  onRecord: (body: Recorded) => void;
}) => {
  const today = egyptDay(new Date());
  const [way, setWay] = useState<RecordedWay>("cash_showroom");
  const [amount, setAmount] = useState(String(stillToPay));
  const [paidOn, setPaidOn] = useState(today);
  const [note, setNote] = useState("");
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    onRecord({
      way,
      paidOn,
      note,
      ...(asked === null ? { amount: Number(amount) } : { requestId: asked.id }),
    });
  };
  return (
    <form className="flex flex-1 flex-col overflow-hidden" onSubmit={submit}>
      <Drawer.Header>
        <Drawer.Title>{`Record payment · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
        <div className="flex flex-col gap-y-2">
          <Text id="payment-way" size="small" weight="plus">
            How it was paid
          </Text>
          <RadioGroup
            aria-labelledby="payment-way"
            value={way}
            onValueChange={(value) => {
              setWay(value as RecordedWay);
            }}
          >
            {RECORDED.map(([value, name]) => (
              <div key={value} className="flex items-center gap-x-2">
                <RadioGroup.Item id={`payment-way-${value}`} value={value} />
                <Label htmlFor={`payment-way-${value}`} size="small">
                  {name}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
        {asked === null ? (
          <Field
            id="payment-amount"
            label="Amount (EGP)"
            hint={`Up to ${egp(stillToPay)} still to pay`}
          >
            <AmountInput id="payment-amount" max={stillToPay} value={amount} onChange={setAmount} />
          </Field>
        ) : (
          <Text size="small">
            {`${egp(asked.amount)}, the payment requested on ${day(asked.askedAt)}. Its link then stops working.`}
          </Text>
        )}
        <Field id="payment-day" label="Date paid" hint="Today or earlier">
          <Input
            id="payment-day"
            type="date"
            required
            max={today}
            aria-describedby="payment-day-hint"
            value={paidOn}
            onChange={(event) => {
              setPaidOn(event.target.value);
            }}
          />
        </Field>
        <Field id="payment-note" label="Note (optional)" hint="Up to 500 characters">
          <Textarea
            id="payment-note"
            maxLength={500}
            placeholder="For example, the receipt number"
            aria-describedby="payment-note-hint"
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
            }}
          />
        </Field>
        <Text size="small" className="text-ui-fg-subtle">
          The customer is emailed “Payment received”.
        </Text>
      </Drawer.Body>
      <FormButtons submit="Record payment" busy={busy} />
    </form>
  );
};

/** What "Mark delivered" asks: with money still to pay, one question naming the cash it records. */
function deliverQuestion(number: string, stillToPay: number) {
  // Not a warning: Medusa's dark button, as in the sample, not its red one.
  const question = {
    title: `Mark order ${number} delivered?`,
    variant: "confirmation" as const,
  };
  if (stillToPay === 0) {
    return {
      ...question,
      description:
        "This records the delivery of every piece and emails the customer, with an invitation to review.",
      confirmText: "Mark delivered",
    };
  }
  const left = egp(stillToPay);
  return {
    ...question,
    description: `${left} is still to pay. This records ${left} collected in cash on delivery today, by you. The customer is emailed that the order is delivered and paid in full.`,
    confirmText: "Collected and delivered",
  };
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
  // The form in the drawer: to ask for a payment, with what it offers, or to record one; and the
  // waiting request it is about. Kept as it was opened, also while the drawer slides away.
  const [form, setForm] = useState<{
    offer: CasamiaOrder["money"]["offer"];
    asked: PaymentRequest | null;
    open: boolean;
  }>({ offer: null, asked: null, open: false });
  const confirm = usePrompt();
  const queryClient = useQueryClient();

  // Loaded again whenever Medusa's own buttons change the order (Cancel order, a fulfillment), so the panel never shows what was before. An older answer that comes after a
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

  /** Does it, shows the answer and refreshes Medusa's own order page; whether it was done. */
  const change = async (path: string, init: RequestInit): Promise<boolean> => {
    let done = false;
    setBusy(true);
    try {
      setOrder(await call<CasamiaOrder>(path, init));
      for (const queryKey of MEDUSA_KEYS) void queryClient.invalidateQueries({ queryKey });
      done = true;
    } catch (error) {
      toast.error((error as Error).message);
    }
    setBusy(false);
    return done;
  };
  /** Asks first; then does it. */
  const act = async (
    question: {
      title: string;
      description: string;
      confirmText: string;
      variant?: "danger" | "confirmation";
    },
    path: string,
    init: RequestInit = send({}),
  ) => {
    if (await confirm({ ...question, cancelText: "Cancel" })) await change(path, init);
  };
  const { money } = order;
  const number = String(data.display_id);
  const asked = money.request?.status === "waiting" ? money.request : null;
  const openForm = (offer: CasamiaOrder["money"]["offer"], about: PaymentRequest | null) => {
    setForm({ offer, asked: about, open: true });
  };
  const closeForm = () => {
    setForm((shown) => ({ ...shown, open: false }));
  };
  /** Sends a form, and closes it once the backend took it. */
  const submit = async (path: string, body: unknown) => {
    if (await change(path, send(body))) closeForm();
  };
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
                  deliverQuestion(number, money.stillToPay),
                  `/admin/orders/${data.id}/mark-delivered`,
                  send(money.stillToPay === 0 ? {} : { collected: money.stillToPay }),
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
      <div className="flex flex-col gap-y-3 px-6 py-4">
        <div className="flex items-center justify-between gap-3">
          <Heading level="h3">Payments</Heading>
          <div className="flex gap-2">
            {money.can.request && asked === null && (
              <Button
                size="small"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  openForm(money.offer, asked);
                }}
              >
                Request payment
              </Button>
            )}
            {money.can.record && (
              <Button
                size="small"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  openForm(null, null);
                }}
              >
                Record payment
              </Button>
            )}
          </div>
        </div>
        {asked !== null && (
          <WaitingStrip
            request={asked}
            busy={busy}
            onRecord={() => {
              openForm(null, asked);
            }}
            onChange={() => {
              openForm(money.offer, asked);
            }}
          />
        )}
        {money.request?.status === "ended" && money.can.request && (
          <Text size="small" className="text-ui-fg-subtle">
            {`The link to pay ${egp(money.request.amount)}, asked for on ${day(money.request.askedAt)}, has ended unpaid`}
          </Text>
        )}
        {money.payments.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            {order.status === "cancelled"
              ? "Nothing was paid"
              : "Cash on delivery: nothing paid yet"}
          </Text>
        ) : (
          <ul className="flex flex-col gap-y-3">
            {money.payments.map((payment) => (
              <PaymentLine
                key={payment.id}
                payment={payment}
                busy={busy}
                onRemove={() =>
                  void act(
                    {
                      title: "Remove this payment?",
                      description: `${egp(payment.amount)}, ${wayName(payment)}, ${day(payment.paidOn)}. It stays on the order struck through, with who removed it and when, and stops counting as paid. The customer isn't emailed.`,
                      confirmText: "Remove",
                    },
                    `/admin/orders/${data.id}/payments/${payment.id}`,
                    { method: "DELETE" },
                  )
                }
              />
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-y-1 border-t pt-3">
          <Total label="Order total" amount={order.total} />
          <Total label="Paid" amount={money.paid} />
          {money.owedBack > 0 && <Total label="Owed back" amount={money.owedBack} />}
          <Total label="Still to pay" amount={money.stillToPay} bold />
        </div>
      </div>
      <Drawer open={form.open} onOpenChange={closeForm}>
        <Drawer.Content aria-describedby={undefined}>
          {form.offer !== null ? (
            <RequestPaymentForm
              number={number}
              stillToPay={money.stillToPay}
              offer={form.offer}
              waiting={form.asked}
              busy={busy}
              onSend={(body) => void submit(`/admin/orders/${data.id}/payment-requests`, body)}
            />
          ) : (
            <RecordPaymentForm
              number={number}
              stillToPay={money.stillToPay}
              asked={form.asked}
              busy={busy}
              onRecord={(body) => void submit(`/admin/orders/${data.id}/payments`, body)}
            />
          )}
        </Drawer.Content>
      </Drawer>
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
      <Row label="Delivery">{delivery(order)}</Row>
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "order.details.after" });

export default CasamiaOrderWidget;

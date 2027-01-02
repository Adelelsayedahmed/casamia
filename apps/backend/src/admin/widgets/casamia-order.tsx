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
// (T083, Adel's picks A, 25 Dec 2026). Refunds list under the payments with where each stands, and
// "Refund" and "Cancel order" slide in too (T106, lib/order-refunds.tsx). Where only the Owner may
// do something, others read "the owner does this" in its place (feature 005, FR-016). Its stage, the
// button to the next one and the timeline come first (feature 005, lib/order-stage.tsx), then the
// day it is delivered (lib/order-delivery.tsx), and its returns (lib/order-returns.tsx).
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
import { type ReactNode, type SyntheticEvent, useEffect, useRef, useState } from "react";
import { call, send } from "../lib/request";
import {
  AmountInput,
  type CancelTerms,
  type CasamiaOrder,
  day,
  egp,
  Field,
  FormButtons,
  OwnerDoes,
  type Payment,
  type PaymentRequest,
  RECORDED,
  type RecordedWay,
  Total,
  wayName,
} from "../lib/casamia-order";
import { CancelForm, canRefund, RefundForm, RefundLine, seen } from "../lib/order-refunds";
import { DeliveryForm, DeliveryPart } from "../lib/order-delivery";
import { AgreedTo } from "../lib/order-terms";
import {
  DeclineForm,
  ReceiveForm,
  type ReturnAction,
  ReturnsPart,
  SettleForm,
  settledOf,
  StartReturnForm,
} from "../lib/order-returns";
import { type Movable, StagePart, useMove } from "../lib/order-stage";
import { egyptDay } from "../../lib/egypt-days";
import type { PanelReturn } from "../../lib/order-returns";
import { sizeText } from "../../lib/size-text";

export type { CasamiaOrder } from "../lib/casamia-order";

const LANGUAGES = { en: "English", ar: "Arabic" } as const;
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
  allowed,
  busy,
  onRemove,
}: {
  payment: Payment;
  /** Whether whoever is looking removes payments. */
  allowed: boolean;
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
        {payment.removable && !allowed && <OwnerDoes what="Remove" />}
        {payment.removable && allowed && (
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

/**
 * The form in the drawer, with what it was opened on: a payment asked for (`offer`) or recorded,
 * perhaps the waiting request; a refund; the cancel of a paid order, at the path that does it; or a
 * return, started or taken on.
 */
type Form =
  | {
      kind: "request";
      offer: NonNullable<CasamiaOrder["money"]["offer"]>;
      asked: PaymentRequest | null;
    }
  | { kind: "record"; asked: PaymentRequest | null }
  | { kind: "delivery" }
  | { kind: "refund"; money: CasamiaOrder["money"] }
  | { kind: "cancel"; terms: CancelTerms; path: string; asked: boolean }
  | { kind: "start-return" }
  | { kind: "decline-return" | "receive-return"; request: PanelReturn }
  | { kind: "settle-return"; request: PanelReturn; money: CasamiaOrder["money"] };

/** Where one of the team's buttons on a return is answered. */
const returnPath = ({ id }: PanelReturn, action: ReturnAction) =>
  `/admin/return-requests/${id}/${action}`;

const CasamiaOrderWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const [order, setOrder] = useState<CasamiaOrder | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  /** How often the backend refused something. */
  const [refusals, setRefusals] = useState(0);
  // Kept as it was opened, also while the drawer slides away. Each opening has a drawer of its own: one
  // still sliding away would take a press on the next button as its own closing.
  const [form, setForm] = useState<{ shown: Form | null; open: boolean; opening: number }>({
    ...{ shown: null, open: false },
    opening: 0,
  });
  const opener = useRef<HTMLElement>(null);
  /** What the opener is in, for the keyboard when the opener is gone once it is done. */
  const around = useRef<HTMLElement>(null);
  const confirm = usePrompt();
  const { sure, move } = useMove<CasamiaOrder>();
  const queryClient = useQueryClient();

  // Loaded again whenever Medusa's own buttons change the order (a fulfillment), and when the backend
  // refuses something, as the order may have changed meanwhile: the panel never shows what was
  // before. An older answer that comes after a newer one is dropped.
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
  }, [data.id, data.status, data.payment_status, data.fulfillment_status, refusals]);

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

  /**
   * Does it, shows the answer and refreshes Medusa's own order page; whether it was done. Null when
   * whoever was asked thought better of it.
   */
  const doing = async (what: () => Promise<CasamiaOrder | null>): Promise<boolean> => {
    let done = false;
    setBusy(true);
    try {
      const answer = await what();
      if (answer !== null) {
        setOrder(answer);
        for (const queryKey of MEDUSA_KEYS) void queryClient.invalidateQueries({ queryKey });
        done = true;
      }
    } catch (error) {
      toast.error((error as Error).message);
      setRefusals((count) => count + 1);
    }
    setBusy(false);
    return done;
  };
  const change = (path: string, init: RequestInit) => doing(() => call<CasamiaOrder>(path, init));
  /** Asks first; then does it. */
  const act = async (
    question: {
      title: string;
      description: string;
      confirmText: string;
      variant?: "danger" | "confirmation";
      cancelText?: string;
    },
    path: string,
    init: RequestInit = send({}),
  ) => {
    if (await confirm({ cancelText: "Cancel", ...question })) await change(path, init);
  };
  const { money } = order;
  const number = String(data.display_id);
  // Set whenever a payment can be asked for: the button that opens the form shows only then.
  const offered = money.offer as NonNullable<typeof money.offer>;
  const asked = money.request?.status === "waiting" ? money.request : null;
  const openForm = (shown: Form) => {
    opener.current = document.activeElement as HTMLElement;
    around.current = opener.current.closest<HTMLElement>("[tabindex='-1']");
    setForm(({ opening }) => ({ shown, open: true, opening: opening + 1 }));
  };
  const closeForm = () => {
    setForm((now) => ({ ...now, open: false }));
  };
  /** Sends a form, and closes it once the backend took it. */
  const submit = async (path: string, body: unknown) => {
    if (await change(path, send(body))) closeForm();
  };
  const request = order.cancelRequest;
  const { progress } = order;
  const starting = progress.next === "in_production";
  const movable: Movable = {
    ...{ id: data.id, number, stage: progress.stage, back: progress.back },
    // The customer's request to cancel, above it, is answered first (FR-004).
    next: starting && request !== null ? null : progress.next,
  };
  // With money paid on it, cancelling sends money back.
  const ownerCancels = money.cancel !== null && !money.can.cancelPaid;
  /** Cancels at `path`: asking what is kept with money paid on it, and only to confirm without. */
  const cancel = (path: string, asked: boolean) => {
    if (money.cancel !== null) {
      openForm({ kind: "cancel", terms: money.cancel, path, asked });
      return;
    }
    void act(
      {
        title: `${asked ? "Accept and cancel" : "Cancel"} order ${number}?`,
        description: "The order is cancelled, its stock comes back, and the customer is emailed.",
        confirmText: asked ? "Accept and cancel" : "Cancel order",
        cancelText: asked ? "Cancel" : "Go back",
      },
      path,
    );
  };
  const actOnReturn = (request: PanelReturn, action: ReturnAction) => {
    switch (action) {
      case "accept":
        void act(
          {
            title: `Accept the return on order ${number}?`,
            description: `The customer is emailed that they get ${egp(request.offered)} back, and how the pieces come back. Nothing is refunded until the pieces are here.`,
            confirmText: "Accept the return",
            variant: "confirmation",
          },
          returnPath(request, action),
        );
        return;
      case "decline":
        openForm({ kind: "decline-return", request });
        return;
      case "receive":
        openForm({ kind: "receive-return", request });
        return;
      case "settle":
        openForm({ kind: "settle-return", request, money });
        return;
    }
  };
  const drawer = (shown: Form) => {
    const on = `/admin/orders/${data.id}`;
    switch (shown.kind) {
      case "request":
        return (
          <RequestPaymentForm
            number={number}
            stillToPay={money.stillToPay}
            offer={shown.offer}
            waiting={shown.asked}
            busy={busy}
            onSend={(body) => void submit(`${on}/payment-requests`, body)}
          />
        );
      case "record":
        return (
          <RecordPaymentForm
            number={number}
            stillToPay={money.stillToPay}
            asked={shown.asked}
            busy={busy}
            onRecord={(body) => void submit(`${on}/payments`, body)}
          />
        );
      case "delivery":
        return (
          <DeliveryForm
            // Filled in again when someone else changed it meanwhile (the save is then refused).
            key={JSON.stringify(order.delivery)}
            number={number}
            plan={order.delivery}
            busy={busy}
            onSave={(plan) => void submit(`${on}/delivery`, { ...plan, seen: order.delivery })}
          />
        );
      case "refund":
        return (
          <RefundForm
            number={number}
            money={shown.money}
            busy={busy}
            onRefund={(body) => void submit(`${on}/refunds`, body)}
          />
        );
      case "cancel":
        return (
          <CancelForm
            number={number}
            terms={shown.terms}
            payments={money.payments}
            asked={shown.asked}
            busy={busy}
            onCancel={(body) => void submit(shown.path, body)}
          />
        );
      case "start-return":
        return (
          <StartReturnForm
            // Filled in again when what can be returned changed meanwhile (the start is then refused).
            key={JSON.stringify(order.returnable)}
            id={data.id}
            number={number}
            lines={order.returnable}
            busy={busy}
            onStart={(body) => void submit(`${on}/returns`, body)}
          />
        );
      case "decline-return":
        return (
          <DeclineForm
            number={number}
            locale={order.locale}
            busy={busy}
            onDecline={(body) => void submit(returnPath(shown.request, "decline"), body)}
          />
        );
      case "receive-return":
        return (
          <ReceiveForm
            number={number}
            request={shown.request}
            busy={busy}
            onReceive={(body) => void submit(returnPath(shown.request, "receive"), body)}
          />
        );
      case "settle-return":
        return (
          <SettleForm
            number={number}
            request={shown.request}
            money={shown.money}
            busy={busy}
            onSettle={(body) => void submit(returnPath(shown.request, "settle"), body)}
          />
        );
    }
  };

  const a = order.address;
  // Once the customer was erased (feature 006), only the governorate is left.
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
          {money.can.cancel && request === null && ownerCancels && (
            <OwnerDoes what="Cancel order" />
          )}
          {money.can.cancel && request === null && !ownerCancels && (
            <Button
              size="small"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                cancel(`/admin/orders/${data.id}/cancel-paid`, false);
              }}
            >
              Cancel order
            </Button>
          )}
          {order.status === "placed" && request === null && (
            <Button
              size="small"
              // The main button is the next thing to do: until it is ready, that is its next stage.
              variant={progress.stage === "ready" ? "primary" : "secondary"}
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
            {ownerCancels ? (
              <OwnerDoes what="Accept and cancel" />
            ) : (
              <Button
                size="small"
                variant="danger"
                disabled={busy}
                onClick={() => {
                  cancel(`/admin/cancel-requests/${request.id}/accept`, true);
                }}
              >
                Accept and cancel
              </Button>
            )}
          </div>
        </div>
      )}
      <StagePart
        progress={{ ...progress, next: movable.next }}
        busy={busy}
        onMove={(to) =>
          void sure(movable, to).then((yes) => (yes ? doing(() => move(movable, to)) : false))
        }
      />
      {order.status === "placed" && (
        <DeliveryPart
          plan={order.delivery}
          busy={busy}
          onSet={() => {
            openForm({ kind: "delivery" });
          }}
          onRemove={() =>
            void act(
              {
                title: "Remove the delivery day?",
                description:
                  "The customer's page no longer shows it. They aren't emailed: call them if they expect you.",
                confirmText: "Remove the day",
              },
              `/admin/orders/${data.id}/delivery`,
              send({ day: null, seen: order.delivery }),
            )
          }
        />
      )}
      <ReturnsPart
        order={order}
        busy={busy}
        onStart={() => {
          openForm({ kind: "start-return" });
        }}
        onAct={actOnReturn}
      />
      <div className="flex flex-col gap-y-3 px-6 py-4">
        <div className="flex items-center justify-between gap-3">
          <Heading level="h3">Payments</Heading>
          <div className="flex gap-2">
            {canRefund(money) && !money.can.refund && <OwnerDoes what="Refund" />}
            {canRefund(money) && money.can.refund && (
              <Button
                size="small"
                variant={money.owedBack > 0 ? "primary" : "secondary"}
                disabled={busy}
                onClick={() => {
                  openForm({ kind: "refund", money });
                }}
              >
                Refund
              </Button>
            )}
            {money.can.request && asked === null && (
              <Button
                size="small"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  openForm({ kind: "request", offer: offered, asked: null });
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
                  openForm({ kind: "record", asked: null });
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
              openForm({ kind: "record", asked });
            }}
            onChange={() => {
              openForm({ kind: "request", offer: offered, asked });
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
          <ul aria-label="Payments" className="flex flex-col gap-y-3">
            {money.payments.map((payment) => (
              <PaymentLine
                key={payment.id}
                payment={payment}
                allowed={money.can.removePayment}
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
        {money.refunds.length > 0 && (
          <ul aria-label="Refunds" className="flex flex-col gap-y-3 border-t pt-3">
            {money.refunds.map((refund) => (
              <RefundLine
                key={refund.id}
                refund={refund}
                payments={money.payments}
                allowed={money.can.refund}
                busy={busy}
                onRetry={() =>
                  void act(
                    {
                      title: "Try the refund again?",
                      description: `Paymob is asked again to send ${egp(refund.amount)} back. Once it is sent, the customer is emailed, and it can't be undone.`,
                      confirmText: "Try again",
                      variant: "confirmation",
                    },
                    `/admin/orders/${data.id}/refunds/${refund.id}/retry`,
                    send({ seen: seen(money) }),
                  )
                }
                onSent={() =>
                  void act(
                    {
                      title: "Record the transfer as sent?",
                      description: `${egp(refund.amount)} by bank transfer. Record it once your bank has sent it: the customer is emailed, and it can't be undone.`,
                      confirmText: "Record as sent",
                      variant: "confirmation",
                    },
                    `/admin/orders/${data.id}/refunds/${refund.id}/sent`,
                  )
                }
              />
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-y-1 border-t pt-3">
          <Total label="Order total" amount={order.total} />
          {settledOf(order.returns) > 0 && (
            <Total label="Less returns" amount={settledOf(order.returns)} />
          )}
          <Total label="Paid" amount={money.paid} />
          {money.refunded > 0 && <Total label="Refunded" amount={money.refunded} />}
          {money.kept !== null && money.kept > 0 && (
            <Total label="Kept by Casamia" amount={money.kept} />
          )}
          {money.owedBack > 0 && <Total label="Owed back" amount={money.owedBack} />}
          <Total label="Still to pay" amount={money.stillToPay} bold />
        </div>
      </div>
      <Drawer key={form.opening} open={form.open} onOpenChange={closeForm}>
        <Drawer.Content
          aria-describedby={undefined}
          // Back to the button that opened it, for the keyboard: Medusa's drawer knows only its own.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (opener.current?.isConnected === true ? opener : around).current?.focus();
          }}
        >
          {form.shown !== null && drawer(form.shown)}
        </Drawer.Content>
      </Drawer>
      <Row label="Delivery address">
        {order.name}
        <br />
        {a.street !== "" && (
          <>
            {street}
            <br />
          </>
        )}
        {[a.city, a.governorateName].filter((part) => part !== "").join(", ")}
        {a.landmark === null ? null : (
          <>
            <br />
            {`Landmark: ${a.landmark}`}
          </>
        )}
      </Row>
      {order.mobile !== "" && (
        <Row label="Mobile">
          <span dir="ltr">{order.mobile}</span>
        </Row>
      )}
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
      {order.agreedTo !== null && (
        <Row label="Agreed to">
          <AgreedTo pages={order.agreedTo} locale={order.locale} />
        </Row>
      )}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "order.details.after" });

export default CasamiaOrderWidget;

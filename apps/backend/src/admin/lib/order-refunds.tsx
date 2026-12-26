// Refunds on the "Casamia order" panel (feature 004 phase 4, T106; picks taken while Adel was away,
// docs/decisions.md): "Refund" slides in and asks where the money goes back and how much; each
// refund then shows where it stands; "Cancel order" and "Accept and cancel" ask what Casamia keeps
// and say what goes back and how before anything moves.
import { Badge, Button, Drawer, Label, RadioGroup, Text } from "@medusajs/ui";
import { type ReactNode, useState } from "react";
import { refundOnCancelling } from "../../lib/order-money";
import {
  AmountInput,
  type CancelTerms,
  type CasamiaOrder,
  day,
  egp,
  Field,
  FormButtons,
  onlineName,
  OwnerDoes,
  type Payment,
  type Refund,
} from "./casamia-order";

/**
 * "card ending 4242", of the payment a refund goes back on; with Paymob's number too when another
 * payment on the order was made with the same card or wallet, so the two can be told apart.
 */
function goesTo(payments: Payment[], paymentId: string): string {
  const online = payments.flatMap((payment) =>
    payment.online === null ? [] : [{ ...payment.online, paymentId: payment.paymentId }],
  );
  // A refund through Paymob is always on a payment made online, which is never removed.
  const its = online.find((payment) => payment.paymentId === paymentId) as (typeof online)[number];
  const name = onlineName(its);
  return online.filter((payment) => onlineName(payment) === name).length > 1
    ? `${name} (Paymob ${String(its.reference)})`
    : name;
}

const STATUS = {
  to_send: ["orange", "To send"],
  pending: ["orange", "On its way"],
  sent: ["green", "Sent"],
  failed: ["red", "Failed"],
} as const;

/** Under a refund: who sent it back, and when it went. */
function trace({ way, status, at, by, sentAt, sentBy }: Refund): string {
  const made = `Refunded${by === null ? "" : ` by ${by}`} on ${day(at)}`;
  if (status !== "sent" || way === "paymob") return made;
  return `${made} · sent on ${day(sentAt as string)}${sentBy === null ? "" : `, recorded by ${sentBy}`}`;
}

export const RefundLine = ({
  refund,
  payments,
  allowed,
  busy,
  onRetry,
  onSent,
}: {
  refund: Refund;
  payments: Payment[];
  /** Whether whoever is looking refunds. */
  allowed: boolean;
  busy: boolean;
  onRetry: () => void;
  onSent: () => void;
}) => {
  const [color, status] = STATUS[refund.status];
  const amount = egp(refund.amount);
  return (
    <li className="flex items-start justify-between gap-4">
      <div>
        <Text size="small">
          {refund.paymentId === null
            ? "Refund by bank transfer"
            : `Refund to ${goesTo(payments, refund.paymentId)}`}
        </Text>
        <Text size="xsmall" className="text-ui-fg-subtle">
          {trace(refund)}
        </Text>
        {refund.failure !== null && (
          <Text size="xsmall" className="text-ui-fg-error">
            {"Paymob did not make it: "}
            <bdi>{refund.failure}</bdi>
          </Text>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Text size="small">{`− ${amount}`}</Text>
        <Badge size="2xsmall" color={color}>
          {status}
        </Badge>
        {!allowed && refund.canRetry && <OwnerDoes what="Try again" />}
        {!allowed && refund.status === "to_send" && <OwnerDoes what="Record as sent" />}
        {allowed && refund.canRetry && (
          <Button
            size="small"
            variant="secondary"
            disabled={busy}
            aria-label={`Try the refund of ${amount} again`}
            onClick={onRetry}
          >
            Try again
          </Button>
        )}
        {allowed && refund.status === "to_send" && (
          <Button
            size="small"
            variant="secondary"
            disabled={busy}
            aria-label={`Record the refund of ${amount} as sent`}
            onClick={onSent}
          >
            Record as sent
          </Button>
        )}
      </div>
    </li>
  );
};

/** The money a refund was decided on: refused when it moved since, so none goes back twice. */
export const seen = ({ goneBack, owedBack }: CasamiaOrder["money"]) => ({ goneBack, owedBack });

/** What "Refund" sends: on one payment through Paymob, or by bank transfer. */
export type RefundBody = (
  { way: "paymob"; paymentId: string; amount: number } | { way: "bank_transfer"; amount: number }
) & { seen: ReturnType<typeof seen> };

const BANK_TRANSFER = "bank_transfer";

/** Whether anything can go back now. */
export const canRefund = ({ refundable }: CasamiaOrder["money"]) =>
  refundable.online.length > 0 || refundable.bankTransfer > 0;

/**
 * "Refund": with money owed back, that amount is filled in; with none, it is money given back, and
 * the amount is left for the team to type.
 */
export const RefundForm = ({
  number,
  money,
  busy,
  onRefund,
}: {
  number: string;
  /** As it was when the form was opened. */
  money: CasamiaOrder["money"];
  busy: boolean;
  onRefund: (body: RefundBody) => void;
}) => {
  const { payments, refundable, owedBack } = money;
  const ways = [
    ...refundable.online.map(({ paymentId, max, wholeOnly }) => ({
      value: paymentId,
      name: `Through Paymob, to ${goesTo(payments, paymentId)}`,
      max,
      wholeOnly,
    })),
    ...(refundable.bankTransfer === 0
      ? []
      : [
          {
            value: BANK_TRANSFER,
            name: "By bank transfer, which you send",
            max: refundable.bankTransfer,
            wholeOnly: false,
          },
        ]),
  ];
  const first = ways[0] as (typeof ways)[number];
  const suggested = ({ max }: typeof first) => (owedBack === 0 ? "" : String(max));
  const [way, setWay] = useState(first);
  const [amount, setAmount] = useState(suggested(first));
  const transfer = way.value === BANK_TRANSFER;
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        const back = way.wholeOnly ? way.max : Number(amount);
        onRefund(
          transfer
            ? { way: "bank_transfer", amount: back, seen: seen(money) }
            : { way: "paymob", paymentId: way.value, amount: back, seen: seen(money) },
        );
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`Refund · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
        <Text size="small">
          {owedBack === 0
            ? "Nothing is owed back on this order. What you refund here is given back to the customer, and the order costs that much less."
            : `${egp(owedBack)} is owed back to the customer.`}
        </Text>
        <div className="flex flex-col gap-y-2">
          <Text id="refund-way" size="small" weight="plus">
            How it goes back
          </Text>
          <RadioGroup
            aria-labelledby="refund-way"
            value={way.value}
            onValueChange={(value) => {
              const chosen = ways.find((other) => other.value === value) as typeof first;
              setWay(chosen);
              setAmount(suggested(chosen));
            }}
          >
            {ways.map(({ value, name }) => (
              <div key={value} className="flex items-center gap-x-2">
                <RadioGroup.Item id={`refund-way-${value}`} value={value} />
                <Label htmlFor={`refund-way-${value}`} size="small">
                  {name}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
        {way.wholeOnly ? (
          <Text size="small">{`${egp(way.max)}: seven only sends back the whole payment.`}</Text>
        ) : (
          <Field id="refund-amount" label="Amount (EGP)" hint={`Up to ${egp(way.max)}`}>
            <AmountInput id="refund-amount" max={way.max} value={amount} onChange={setAmount} />
          </Field>
        )}
        <Text size="small" className="text-ui-fg-subtle">
          {transfer
            ? "Send the transfer from your bank, then press “Record as sent” on the panel. The customer is emailed then."
            : "Paymob sends it back straight away, and the customer is emailed. A refund can't be undone."}
        </Text>
      </Drawer.Body>
      <FormButtons submit="Refund" busy={busy} />
    </form>
  );
};

/** What goes back, a line for each way. */
export const backLines = (
  { paymob, bankTransfer }: ReturnType<typeof refundOnCancelling>,
  payments: Payment[],
): string[] => [
  ...paymob.map((back) => `${egp(back.amount)} through Paymob, to ${goesTo(payments, back.id)}`),
  ...(bankTransfer === 0
    ? []
    : [`${egp(bankTransfer)} by bank transfer, which you send and then record as sent`]),
];

/** What goes back for this much kept; null while the amount is not one. */
function goesBack(terms: CancelTerms, payments: Payment[], amount: string): string[] | null {
  const kept = Number(amount);
  if (amount === "" || !Number.isInteger(kept) || kept < 0 || kept > terms.most) return null;
  return backLines(refundOnCancelling({ ...terms, kept }), payments);
}

/** What goes back to the customer, said again to a screen reader as the amount changes. */
export const GoesBack = ({ lines, children }: { lines: string[] | null; children?: ReactNode }) => (
  <div aria-live="polite" className="flex flex-col gap-y-1">
    {lines !== null && (
      <>
        <Text size="small" weight="plus">
          {lines.length === 0 ? "Nothing goes back to the customer" : "Goes back to the customer"}
        </Text>
        {lines.map((line) => (
          <Text key={line} size="small">
            {line}
          </Text>
        ))}
        {children}
      </>
    )}
  </div>
);

/** Cancelling with money paid on the order: what Casamia keeps, and what goes back and how. */
export const CancelForm = ({
  number,
  terms,
  payments,
  asked,
  busy,
  onCancel,
}: {
  number: string;
  terms: CancelTerms;
  payments: Payment[];
  /** Whether it answers the customer's own request. */
  asked: boolean;
  busy: boolean;
  onCancel: (body: { kept: number }) => void;
}) => {
  const [kept, setKept] = useState("0");
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        onCancel({ kept: Number(kept) });
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`${asked ? "Accept and cancel" : "Cancel"} order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
        {terms.most === 0 ? (
          <Text size="small">
            Everything paid goes back. Part of it, up to 30% of the order, can be kept only once
            production has started.
          </Text>
        ) : (
          <Field
            id="cancel-kept"
            label="Casamia keeps (EGP)"
            hint={`From 0 up to ${egp(terms.most)}. Never more than 30% of the order, or than what was paid`}
          >
            <AmountInput
              id="cancel-kept"
              min={0}
              max={terms.most}
              value={kept}
              onChange={setKept}
            />
          </Field>
        )}
        <GoesBack lines={goesBack(terms, payments, kept)} />
        <Text size="small" className="text-ui-fg-subtle">
          The order is cancelled, its stock comes back, and the customer is emailed what was kept
          and what comes back. This can't be undone.
        </Text>
      </Drawer.Body>
      <FormButtons
        submit={asked ? "Accept and cancel" : "Cancel order"}
        busy={busy}
        back="Go back"
        danger
      />
    </form>
  );
};

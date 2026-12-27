// Returns on the "Casamia order" panel (feature 005 phase 6, FR-036 to FR-040, contracts/admin-api.md
// "Returns"; picks taken while Adel was away, docs/decisions.md): each return with its pieces, why, how
// they come back and what the customer was told they get back, and the one or two buttons of where it
// stands: accept or decline with a reason; the pieces are back, each with its condition and whether it
// can be sold again; and the Owner's refund, which says what goes back and how before anything moves.
// "Start a return" does the asking for a customer who called.
import {
  Button,
  Checkbox,
  Drawer,
  Heading,
  Input,
  Label,
  RadioGroup,
  StatusBadge,
  Text,
  Textarea,
} from "@medusajs/ui";
import { useEffect, useState } from "react";
import { refundOnReturning } from "../../lib/order-money";
import type { PanelReturn, Returnable } from "../../lib/order-returns";
import type { Offer } from "../../lib/return-rules";
import {
  BACK_BY,
  type BackBy,
  type Condition,
  CONDITIONS,
  MOST,
  type Reason,
} from "../../modules/return-request/values";
import {
  AmountInput,
  type CasamiaOrder,
  day,
  egp,
  Field,
  FormButtons,
  OwnerDoes,
} from "./casamia-order";
import { backLines, GoesBack, seen } from "./order-refunds";
import { Now } from "./order-stage";
import { call, send } from "./request";
import { BACK_BY_NAMES, REASON_NAMES, RefundDue, returnStatus } from "./returns";
import { pieceLine } from "./stop-words";

/** Something to choose one of, as round buttons. */
function Choice<T extends string>({
  id,
  label,
  options,
  names,
  value,
  onChange,
}: {
  id: string;
  label: string;
  options: readonly T[];
  names: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-col gap-y-2">
      <Text id={id} size="small" weight="plus">
        {label}
      </Text>
      <RadioGroup
        aria-labelledby={id}
        value={value}
        onValueChange={(chosen) => {
          onChange(chosen as T);
        }}
      >
        {options.map((option) => (
          <div key={option} className="flex items-center gap-x-2">
            <RadioGroup.Item id={`${id}-${option}`} value={option} />
            <Label htmlFor={`${id}-${option}`} size="small">
              {names[option]}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}

/** Under a piece: why it comes back; then how it did, and whether it is sold again. */
const pieceTrace = ({ reason, condition, sellAgain }: PanelReturn["items"][number]) =>
  [
    REASON_NAMES[reason],
    ...(condition === null ? [] : [`came back ${condition}`]),
    ...(sellAgain === true ? ["back in stock"] : []),
    ...(sellAgain === false ? ["not sold again"] : []),
  ].join(" · ");

/** The money of a return where it stands: what they were told, or what went back. */
function moneyLine({ offered, amount, sentBack, tripFee }: PanelReturn): string {
  if (amount !== null) {
    // What was still to pay on the order was taken off first.
    const less = amount - (sentBack as number);
    if (amount === 0) return "Nothing to refund";
    return less === 0
      ? `Refund: ${egp(amount)}`
      : `Refund: ${egp(amount)}, ${egp(less)} of it taken off what was still to pay`;
  }
  const trip = tripFee === 0 ? "" : `, after ${egp(tripFee)} for the trip`;
  return `They get back ${egp(offered)}${trip}`;
}

export type ReturnAction = "accept" | "decline" | "receive" | "settle";

const Return = ({
  request,
  owner,
  busy,
  onAct,
}: {
  request: PanelReturn;
  /** Whether whoever is looking sends the money back. */
  owner: boolean;
  busy: boolean;
  onAct: (action: ReturnAction) => void;
}) => {
  const { status, items, explanation, answer, refundDue } = request;
  const { name, color } = returnStatus(request);
  const act = (action: ReturnAction, label: string, main = false) => (
    <Button
      size="small"
      variant={main ? "primary" : "secondary"}
      disabled={busy}
      onClick={() => {
        onAct(action);
      }}
    >
      {label}
    </Button>
  );
  return (
    <li tabIndex={-1} className="flex flex-col gap-y-2 py-3 outline-none first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Text size="small" weight="plus">
          {request.askedBy === "customer"
            ? `Asked for by the customer on ${day(request.askedAt)}`
            : `Started by the team on ${day(request.askedAt)}`}
        </Text>
        <Now value={name}>
          <StatusBadge color={color}>{name}</StatusBadge>
        </Now>
      </div>
      <ul className="flex flex-col gap-y-1">
        {items.map((item) => (
          <li key={item.lineId}>
            <Text size="small">{pieceLine(item)}</Text>
            <Text size="xsmall" className="text-ui-fg-subtle">
              {pieceTrace(item)}
            </Text>
          </li>
        ))}
      </ul>
      {explanation !== null && (
        <Text size="small" className="text-ui-fg-subtle whitespace-pre-line">
          {"They say: “"}
          <bdi>{explanation}</bdi>
          {"”"}
        </Text>
      )}
      {answer !== null ? (
        <Text size="small" className="text-ui-fg-subtle whitespace-pre-line">
          {"Your answer: “"}
          <bdi>{answer}</bdi>
          {"”"}
        </Text>
      ) : (
        <Text size="small">{`${BACK_BY_NAMES[request.backBy]} · ${moneyLine(request)}`}</Text>
      )}
      {refundDue !== null && <RefundDue refundDue={refundDue} />}
      {status === "sent" && (
        <div className="flex gap-2">
          {act("accept", "Accept", true)}
          {act("decline", "Decline")}
        </div>
      )}
      {status === "accepted" && (
        <div className="flex gap-2">
          {act("receive", "The pieces are back", true)}
          {act("decline", "Decline")}
        </div>
      )}
      {status === "received" && (
        <div className="flex">
          {owner ? (
            act("settle", "Refund the return", true)
          ) : (
            <OwnerDoes what="Refund the return" />
          )}
        </div>
      )}
    </li>
  );
};

/** What the order costs less for its returns. */
export const settledOf = (returns: PanelReturn[]) =>
  returns.reduce((sum, { amount }) => sum + (amount ?? 0), 0);

/** The returns' part of the "Casamia order" panel; an order that was never delivered has none. */
export const ReturnsPart = ({
  order: { returns, returnable, money },
  busy,
  onStart,
  onAct,
}: {
  order: Pick<CasamiaOrder, "returns" | "returnable" | "money">;
  busy: boolean;
  onStart: () => void;
  onAct: (request: PanelReturn, action: ReturnAction) => void;
}) =>
  returns.length + returnable.length === 0 ? null : (
    <div tabIndex={-1} className="flex flex-col gap-y-3 px-6 py-4 outline-none">
      <div className="flex items-center justify-between gap-3">
        <Heading level="h3">Returns</Heading>
        {returnable.length > 0 && (
          <Button size="small" variant="secondary" disabled={busy} onClick={onStart}>
            Start a return
          </Button>
        )}
      </div>
      {returns.length === 0 ? (
        <Text size="small" className="text-ui-fg-subtle">
          None asked for
        </Text>
      ) : (
        <ul aria-label="Returns" className="flex flex-col divide-y">
          {/* The latest first, as the one to act on. */}
          {returns.toReversed().map((request) => (
            <Return
              key={request.id}
              request={request}
              owner={money.can.settleReturn}
              busy={busy}
              onAct={(action) => {
                onAct(request, action);
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );

/** "Decline": the reason, which the customer reads. */
export const DeclineForm = ({
  number,
  locale,
  busy,
  onDecline,
}: {
  number: string;
  /** The language the customer checked out in. */
  locale: CasamiaOrder["locale"];
  busy: boolean;
  onDecline: (body: { answer: string }) => void;
}) => {
  const [answer, setAnswer] = useState("");
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        onDecline({ answer });
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`Decline the return · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
        <Field
          id="return-answer"
          label="Why"
          hint={`The customer is emailed this as you write it: write it in ${locale === "ar" ? "Arabic" : "English"}, the language they ordered in`}
        >
          <Textarea
            id="return-answer"
            required
            maxLength={MOST}
            dir="auto"
            aria-describedby="return-answer-hint"
            value={answer}
            onChange={(event) => {
              setAnswer(event.target.value);
            }}
          />
        </Field>
        <Text size="small" className="text-ui-fg-subtle">
          They can ask again for the same pieces while their days last.
        </Text>
      </Drawer.Body>
      <FormButtons submit="Decline the return" busy={busy} />
    </form>
  );
};

const CONDITION_NAMES: Record<Condition, string> = { good: "Good", damaged: "Damaged" };

export interface CameBack {
  lineId: string;
  condition: Condition;
  sellAgain: boolean;
}

/** "The pieces are back": how each one came back, and whether it goes back into the stock. */
export const ReceiveForm = ({
  number,
  request,
  busy,
  onReceive,
}: {
  number: string;
  request: PanelReturn;
  busy: boolean;
  onReceive: (body: { items: CameBack[] }) => void;
}) => {
  const [items, setItems] = useState<CameBack[]>(
    request.items.map(({ lineId, madeToOrder }) => ({
      ...{ lineId, sellAgain: !madeToOrder },
      condition: "good",
    })),
  );
  const set = (lineId: string, change: Partial<CameBack>) => {
    setItems((now) => now.map((one) => (one.lineId === lineId ? { ...one, ...change } : one)));
  };
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        onReceive({ items });
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`The pieces are back · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-6 overflow-y-auto">
        {request.items.map((item, at) => {
          const back = items[at] as CameBack;
          const id = `return-back-${String(at)}`;
          return (
            <div key={item.lineId} className="flex flex-col gap-y-3">
              <Choice
                id={id}
                label={pieceLine(item)}
                options={CONDITIONS}
                names={CONDITION_NAMES}
                value={back.condition}
                onChange={(condition) => {
                  // A damaged piece isn't sold as new, unless the team says so.
                  set(item.lineId, {
                    condition,
                    sellAgain: condition === "good" && !item.madeToOrder,
                  });
                }}
              />
              {item.madeToOrder ? (
                <Text size="small" className="text-ui-fg-subtle">
                  Made for this customer, so it isn't put back in stock.
                </Text>
              ) : (
                <div className="flex items-center gap-x-2">
                  <Checkbox
                    id={`${id}-again`}
                    checked={back.sellAgain}
                    onCheckedChange={(on) => {
                      set(item.lineId, { sellAgain: on === true });
                    }}
                  />
                  <Label htmlFor={`${id}-again`} size="small">
                    {`Sell again: ${String(item.quantity)} back in stock`}
                  </Label>
                </div>
              )}
            </div>
          );
        })}
        <Text size="small" className="text-ui-fg-subtle">
          {request.offered === 0
            ? "The owner then closes it. Nothing is to be refunded."
            : "The owner then sends the refund, due 7 days from today, and is emailed about it now."}
        </Text>
      </Drawer.Body>
      <FormButtons submit="Record as back" busy={busy} />
    </form>
  );
};

/** What the Owner settles a return at, and the money as it was when they looked. */
export interface SettleBody {
  amount: number;
  seen: ReturnType<typeof seen> & { stillToPay: number };
}

/** What goes back for this amount, and how much of it only lowers what was still to pay. */
function settled(money: CasamiaOrder["money"], amount: string) {
  const value = Number(amount);
  if (amount === "" || !Number.isInteger(value) || value < 0 || value > money.costs) return null;
  const { paid, goneBack, costs, owedBack, online } = money;
  const back = refundOnReturning({
    // What is on its way back is counted in `goneBack`.
    money: { ...{ costs, owedBack }, net: paid - goneBack, held: 0 },
    amount: value,
    online,
  });
  const sent = back.paymob.reduce((sum, one) => sum + one.amount, back.bankTransfer);
  return { lines: backLines(back, money.payments), notSent: value - sent };
}

/** Why it comes to more or less than they were told: the first delivery goes with the whole order. */
const deliveryNote = (difference: number) =>
  difference > 0
    ? `This makes the whole order, so ${egp(difference)} for the delivery is added.`
    : `${egp(-difference)} for the delivery is left out, as the rest of the order is not back.`;

/** "Refund the return" (FR-039): what it comes to is filled in; the Owner may change it. */
export const SettleForm = ({
  number,
  request,
  money,
  busy,
  onSettle,
}: {
  number: string;
  request: PanelReturn;
  /** As it was when the form was opened. */
  money: CasamiaOrder["money"];
  busy: boolean;
  onSettle: (body: SettleBody) => void;
}) => {
  const { offered } = request;
  // It opens only for one whose pieces are back.
  const comesTo = request.comesTo as number;
  const [amount, setAmount] = useState(String(Math.min(comesTo, money.costs)));
  const back = settled(money, amount);
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        onSettle({
          amount: Number(amount),
          seen: { ...seen(money), stillToPay: money.stillToPay },
        });
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`Refund the return · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
        <ul className="flex flex-col gap-y-1">
          {request.items.map((item) => (
            <li key={item.lineId}>
              <Text size="small">{pieceLine(item)}</Text>
              <Text size="xsmall" className="text-ui-fg-subtle">
                {pieceTrace(item)}
              </Text>
            </li>
          ))}
        </ul>
        <Field
          id="return-amount"
          label="Refund (EGP)"
          hint={`The customer was told ${egp(offered)}. From 0 up to ${egp(money.costs)}, what the order costs`}
        >
          <AmountInput
            id="return-amount"
            min={0}
            max={money.costs}
            value={amount}
            onChange={setAmount}
          />
        </Field>
        {comesTo !== offered && <Text size="small">{deliveryNote(comesTo - offered)}</Text>}
        <GoesBack lines={back === null ? null : back.lines}>
          {back !== null && back.notSent > 0 && (
            <Text size="small">{`${egp(back.notSent)} is taken off what was still to pay`}</Text>
          )}
        </GoesBack>
        <Text size="small" className="text-ui-fg-subtle">
          The order costs that much less from now on. Paymob sends its part straight away, and the
          customer is emailed as each part is sent. This can't be undone.
        </Text>
      </Drawer.Body>
      <FormButtons submit={Number(amount) === 0 ? "Close the return" : "Refund"} busy={busy} />
    </form>
  );
};

/** What "Start a return" sends. */
export interface StartBody {
  items: { lineId: string; quantity: number; reason: Reason }[];
  backBy: BackBy;
  explanation: string;
}

/** What would come back for these, worked out by the backend as they are chosen. */
function useQuote(orderId: string, asked: Pick<StartBody, "items" | "backBy">, whole: boolean) {
  const [answer, setAnswer] = useState<{ to: string; offer: Offer | null }>();
  const to = JSON.stringify(asked);
  const ask = whole && asked.items.length > 0;
  useEffect(() => {
    if (!ask) return;
    let current = true;
    const set = (offer: Offer | null) => {
      if (current) setAnswer({ to, offer });
    };
    // A moment after the last change, not for each number typed.
    const soon = setTimeout(() => {
      call<Offer>(`/admin/orders/${orderId}/returns/quote`, send(JSON.parse(to))).then(set, () => {
        set(null);
      });
    }, 250);
    return () => {
      current = false;
      clearTimeout(soon);
    };
  }, [orderId, to, ask]);
  return ask && answer?.to === to ? answer.offer : undefined;
}

/** "Start a return", for a customer who called or wrote: accepted at once. */
export const StartReturnForm = ({
  id,
  number,
  lines,
  busy,
  onStart,
}: {
  id: string;
  number: string;
  lines: Returnable[];
  busy: boolean;
  onStart: (body: StartBody) => void;
}) => {
  const [chosen, setChosen] = useState(
    lines.map(({ lineId, reasons }) => ({ lineId, quantity: "0", reason: reasons[0] as Reason })),
  );
  const [backBy, setBackBy] = useState<BackBy>("collected");
  const [explanation, setExplanation] = useState("");
  const [none, setNone] = useState(false);
  const set = (at: number, change: Partial<(typeof chosen)[number]>) => {
    setChosen((now) => now.map((one, index) => (index === at ? { ...one, ...change } : one)));
    setNone(false);
  };
  const items = chosen
    .map((one) => ({ ...one, quantity: Number(one.quantity) }))
    .filter(({ quantity }) => quantity !== 0);
  const whole = items.every(
    ({ lineId, quantity }) =>
      Number.isInteger(quantity) &&
      quantity > 0 &&
      quantity <= (lines.find((line) => line.lineId === lineId) as Returnable).quantityLeft,
  );
  const offer = useQuote(id, { items, backBy }, whole);
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        if (items.length === 0) setNone(true);
        else onStart({ items, backBy, explanation });
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`Start a return · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-6 overflow-y-auto">
        {lines.map((line, at) => {
          const field = `return-line-${String(at)}`;
          const { quantity, reason } = chosen[at] as (typeof chosen)[number];
          return (
            <div key={line.lineId} className="flex flex-col gap-y-3">
              <Field
                id={field}
                label={pieceLine({ ...line, quantity: line.quantityLeft })}
                hint={`How many come back, up to ${String(line.quantityLeft)}`}
              >
                <Input
                  id={field}
                  type="number"
                  required
                  min={0}
                  max={line.quantityLeft}
                  step={1}
                  aria-describedby={`${field}-hint`}
                  value={quantity}
                  onChange={(event) => {
                    set(at, { quantity: event.target.value });
                  }}
                />
              </Field>
              {Number(quantity) > 0 && (
                <Choice
                  id={`${field}-reason`}
                  label="Why"
                  options={line.reasons}
                  names={REASON_NAMES}
                  value={reason}
                  onChange={(value) => {
                    set(at, { reason: value });
                  }}
                />
              )}
            </div>
          );
        })}
        {none && (
          <Text size="small" role="alert" className="text-ui-fg-error">
            Say how many of at least one piece come back
          </Text>
        )}
        <Choice
          id="return-back-by"
          label="How they come back"
          options={BACK_BY}
          names={BACK_BY_NAMES}
          value={backBy}
          onChange={setBackBy}
        />
        <Field
          id="return-explanation"
          label="What the customer said (optional)"
          hint="Only the team sees it"
        >
          <Textarea
            id="return-explanation"
            maxLength={MOST}
            dir="auto"
            aria-describedby="return-explanation-hint"
            value={explanation}
            onChange={(event) => {
              setExplanation(event.target.value);
            }}
          />
        </Field>
        <div aria-live="polite">
          {offer === null && (
            <Text size="small" className="text-ui-fg-error">
              What they get back could not be worked out. Reload the page to try again
            </Text>
          )}
          {offer && (
            <Text size="small" weight="plus">
              {[
                `They get back ${egp(offer.offered)}`,
                ...(offer.delivery === 0 ? [] : [`with ${egp(offer.delivery)} for the delivery`]),
                ...(offer.tripFee === 0 ? [] : [`after ${egp(offer.tripFee)} for the trip`]),
              ].join(", ")}
            </Text>
          )}
        </div>
        <Text size="small" className="text-ui-fg-subtle">
          It is accepted at once, and the customer is emailed what they get back.
        </Text>
      </Drawer.Body>
      {/* The customer is emailed the amount, so it is seen first; the fields say what is wrong. */}
      <FormButtons
        submit="Start the return"
        busy={busy}
        ready={items.length === 0 || !whole || Boolean(offer)}
      />
    </form>
  );
};

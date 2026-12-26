// The day an order is delivered, in the back office (feature 005, FR-008, contracts/admin-api.md
// "Deliveries"; picks taken while Adel was away, docs/decisions.md): how the day, the hours and who
// brings it are written, their part of the "Casamia order" panel, and the form that slides in to set
// them. Shared with the Deliveries page.
import { Button, Drawer, Heading, Input, Label, RadioGroup, Text, Textarea } from "@medusajs/ui";
import { useEffect, useRef, useState } from "react";
import {
  CARRIERS,
  type Carrier,
  type DeliveryPlan,
  lastDay,
  MOST,
  type Slot,
} from "../../lib/delivery-plan";
import { egyptDay } from "../../lib/egypt-days";
import { Field, FormButtons } from "./casamia-order";

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
/** "Wednesday 6 January 2027": of a day such as "2027-01-06". */
export const longDay = (day: string) => {
  const date = new Date(day);
  return `${WEEKDAY.format(date)} ${DATE.format(date)}`;
};

/** "10:00 to 14:00"; null without hours. */
export const hours = ({ from, to }: Pick<Slot, "from" | "to">) =>
  from === null || to === null ? null : `${from} to ${to}`;

/** "Wednesday 6 January 2027, 10:00 to 14:00". */
export const slotName = (slot: Slot) =>
  [longDay(slot.day), hours(slot)].filter((part) => part !== null).join(", ");

export const CARRIER_NAMES: Record<Carrier, string> = {
  casamia: "Casamia's team",
  freight: "A freight partner",
  courier: "A courier",
};

/** Who brings it: the courier by name when it has one. */
export const broughtBy = ({
  carrier,
  courierName,
}: Pick<DeliveryPlan, "carrier" | "courierName">): string | null =>
  courierName ?? (carrier === null ? null : CARRIER_NAMES[carrier]);

/** The delivery's part of the panel, while the order is open. */
export const DeliveryPart = ({
  plan,
  busy,
  onSet,
  onRemove,
}: {
  plan: DeliveryPlan | null;
  busy: boolean;
  onSet: () => void;
  onRemove: () => void;
}) => {
  const passed = plan !== null && plan.day < egyptDay(new Date());
  const by = plan === null ? null : broughtBy(plan);
  // "Remove the day" goes with the day: whoever pressed it with the keyboard goes on from the other.
  const set = useRef<HTMLButtonElement>(null);
  const had = useRef(plan !== null);
  useEffect(() => {
    if (had.current && plan === null && document.activeElement === document.body) {
      set.current?.focus();
    }
    had.current = plan !== null;
  }, [plan]);
  return (
    <div className="flex flex-col gap-y-2 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading level="h3">Delivery day</Heading>
        <div className="flex gap-2">
          {plan !== null && (
            <Button size="small" variant="transparent" disabled={busy} onClick={onRemove}>
              Remove the day
            </Button>
          )}
          <Button ref={set} size="small" variant="secondary" disabled={busy} onClick={onSet}>
            {plan === null ? "Set the day" : "Change"}
          </Button>
        </div>
      </div>
      <div aria-live="polite">
        {plan === null ? (
          <Text size="small" className="text-ui-fg-subtle">
            No day agreed yet
          </Text>
        ) : (
          <Text size="small" weight="plus" className={passed ? "text-ui-fg-error" : ""}>
            {`${passed ? "Passed: " : ""}${slotName(plan)}`}
          </Text>
        )}
      </div>
      {plan !== null && (
        <>
          {by !== null && <Text size="small">{by}</Text>}
          {plan.courierLink !== null && (
            <a
              href={plan.courierLink}
              target="_blank"
              rel="noreferrer"
              className="txt-small self-start underline"
            >
              Follow the parcel
            </a>
          )}
          {plan.note !== null && (
            <Text size="small" className="text-ui-fg-subtle whitespace-pre-line">
              {"Note for the driver: "}
              <bdi>{plan.note}</bdi>
            </Text>
          )}
        </>
      )}
    </div>
  );
};

/** A page to open: https, with no name or password before the site's name. */
const LINK = String.raw`https://[^\/?#@]+([\/?#].*)?`;

/** What the form sends: a text left empty is taken as none. */
export type PlanForm = { [K in keyof DeliveryPlan]: string };

/** "Set the day": the browser checks each field; the backend checks them again. */
export const DeliveryForm = ({
  number,
  plan,
  busy,
  onSave,
}: {
  number: string;
  plan: DeliveryPlan | null;
  busy: boolean;
  onSave: (plan: PlanForm) => void;
}) => {
  const today = egyptDay(new Date());
  const [form, setForm] = useState<PlanForm>({
    day: plan?.day ?? "",
    from: plan?.from ?? "",
    to: plan?.to ?? "",
    carrier: plan === null ? "casamia" : (plan.carrier ?? ""),
    note: plan?.note ?? "",
    courierName: plan?.courierName ?? "",
    courierLink: plan?.courierLink ?? "",
  });
  const [backwards, setBackwards] = useState(false);
  const set = (change: Partial<PlanForm>) => {
    setForm((now) => ({ ...now, ...change }));
    setBackwards(false);
  };
  const byCourier = form.carrier === "courier";
  return (
    <form
      className="flex flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        if (form.from !== "" && form.from >= form.to) {
          setBackwards(true);
          return;
        }
        onSave(byCourier ? form : { ...form, courierName: "", courierLink: "" });
      }}
    >
      <Drawer.Header>
        <Drawer.Title>{`Delivery day · order ${number}`}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-1 flex-col gap-y-5 overflow-y-auto">
        <Field id="delivery-day" label="Day" hint="As agreed with the customer; today or later">
          <Input
            id="delivery-day"
            type="date"
            required
            // A day that has passed can stay, to note why.
            min={plan !== null && plan.day < today ? plan.day : today}
            max={lastDay(new Date())}
            aria-describedby="delivery-day-hint"
            value={form.day}
            onChange={(event) => {
              set({ day: event.target.value });
            }}
          />
        </Field>
        <div className="flex flex-col gap-y-2">
          <div className="grid grid-cols-2 gap-x-4">
            {(["from", "to"] as const).map((side) => (
              <div key={side} className="flex flex-col gap-y-2">
                <Label htmlFor={`delivery-${side}`} size="small" weight="plus">
                  {side === "from" ? "From (optional)" : "To (optional)"}
                </Label>
                <Input
                  id={`delivery-${side}`}
                  type="time"
                  // Both or neither.
                  required={form.from !== "" || form.to !== ""}
                  aria-describedby="delivery-hours-hint"
                  aria-invalid={backwards}
                  value={form[side]}
                  onChange={(event) => {
                    set({ [side]: event.target.value });
                  }}
                />
              </div>
            ))}
          </div>
          <Text
            id="delivery-hours-hint"
            size="xsmall"
            role={backwards ? "alert" : undefined}
            className={backwards ? "text-ui-fg-error" : "text-ui-fg-subtle"}
          >
            {backwards ? "The hours must end after they start" : "Both, or leave both empty"}
          </Text>
        </div>
        <div className="flex flex-col gap-y-2">
          <Text id="delivery-carrier" size="small" weight="plus">
            Who delivers
          </Text>
          <RadioGroup
            aria-labelledby="delivery-carrier"
            value={form.carrier}
            onValueChange={(carrier) => {
              set({ carrier });
            }}
          >
            {CARRIERS.map((carrier) => (
              <div key={carrier} className="flex items-center gap-x-2">
                <RadioGroup.Item id={`delivery-by-${carrier}`} value={carrier} />
                <Label htmlFor={`delivery-by-${carrier}`} size="small">
                  {CARRIER_NAMES[carrier]}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>
        {byCourier && (
          <>
            <Field
              id="delivery-courier"
              label="Courier's name (optional)"
              hint="The customer sees it"
            >
              <Input
                id="delivery-courier"
                maxLength={MOST.courierName}
                aria-describedby="delivery-courier-hint"
                value={form.courierName}
                onChange={(event) => {
                  set({ courierName: event.target.value });
                }}
              />
            </Field>
            <Field
              id="delivery-link"
              label="Link to follow the parcel (optional)"
              hint="The customer sees it. It starts with https://"
            >
              <Input
                id="delivery-link"
                type="url"
                pattern={LINK}
                title="It starts with https://, with no name or password in it"
                maxLength={MOST.courierLink}
                aria-describedby="delivery-link-hint"
                value={form.courierLink}
                onChange={(event) => {
                  set({ courierLink: event.target.value });
                }}
              />
            </Field>
          </>
        )}
        <Field
          id="delivery-note"
          label="Note for the driver (optional)"
          hint="Only the team sees it. Up to 500 characters"
        >
          <Textarea
            id="delivery-note"
            maxLength={MOST.note}
            placeholder="For example, third floor, no lift"
            aria-describedby="delivery-note-hint"
            value={form.note}
            onChange={(event) => {
              set({ note: event.target.value });
            }}
          />
        </Field>
        <Text size="small" className="text-ui-fg-subtle">
          The customer is emailed when the day or the hours are new.
        </Text>
      </Drawer.Body>
      <FormButtons submit="Save" busy={busy} />
    </form>
  );
};

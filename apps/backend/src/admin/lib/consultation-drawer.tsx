// One consultation, opened from the Consultations page's list or calendar (feature 005, FR-024,
// FR-025): what the visitor asked for, and what the team does with it: changed, confirmed, moved,
// cancelled, marked as done, and WhatsApp's ready message once it is confirmed. The same panel adds
// one by hand, for someone who called or wrote. The backend decides; what it refuses is said in its
// words, and everything typed stays.
import {
  Button,
  Drawer,
  Input,
  Label,
  RadioGroup,
  Select,
  StatusBadge,
  Text,
  Textarea,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { type ReactNode, useState } from "react";
import {
  MOST,
  type Place,
  PLACES,
  type Plan,
  PLANS,
  TIMES,
} from "../../modules/consultation/values";
import {
  addDays,
  type Consultation,
  CONSULTATIONS_PATH,
  hour,
  listPath,
  longDay,
  PLACE,
  PLAN,
  slotText,
  standing,
  useAnswer,
} from "./consultations";
import { call, send } from "./request";

/** What the team sets on any of them. */
interface Fields {
  place: Place;
  plan: Plan;
  day: string;
  time: string;
  where: string;
  teamNote: string;
}

/** What `where` is, for each place. */
const WHERE: Record<Place, string> = {
  showroom: "The showroom's address (optional)",
  home: "Their address",
  video: "The video call's link",
};
const LANGUAGE = { ar: "Arabic", en: "English" };

/** "26 Dec 2026, 14:05", in Egypt. "Africa/Cairo" is only the time zone's identifier. */
const moment = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}
const Field = ({ id, label, hint, children }: FieldProps) => (
  <div className="flex flex-col gap-y-2">
    <Label htmlFor={id} size="small" weight="plus">
      {label}
    </Label>
    {children}
    {hint !== undefined && (
      <Text id={`${id}-hint`} size="xsmall" className="text-ui-fg-subtle">
        {hint}
      </Text>
    )}
  </div>
);

interface ListProps<Value extends string> {
  id: string;
  label: string;
  hint?: string;
  value: Value;
  options: { value: Value; label: string; disabled?: boolean }[];
  onChange: (value: Value) => void;
}
const List = <Value extends string>({ options, onChange, ...field }: ListProps<Value>) => (
  <Field {...field}>
    <Select
      value={field.value}
      onValueChange={(value) => {
        onChange(value as Value);
      }}
    >
      <Select.Trigger
        id={field.id}
        aria-describedby={field.hint === undefined ? undefined : `${field.id}-hint`}
      >
        <Select.Value />
      </Select.Trigger>
      <Select.Content>
        {options.map(({ value, label, disabled }) => (
          <Select.Item key={value} value={value} disabled={disabled}>
            {label}
          </Select.Item>
        ))}
      </Select.Content>
    </Select>
  </Field>
);
const LANGUAGES = (["ar", "en"] as const).map((value) => ({ value, label: LANGUAGE[value] }));
const optionsOf = <Value extends string>(values: readonly Value[], names: Record<Value, string>) =>
  values.map((value) => ({ value, label: names[value] }));

interface FieldsFormProps {
  fields: Fields;
  onChange: (fields: Fields) => void;
  today: string;
  turn: number;
  /** The place a confirmed one holds already. */
  own: { day: string; time: string } | null;
}

/** The day, the time with the places left, the place and the rest. */
function FieldsForm({ fields, onChange, today, turn, own }: FieldsFormProps) {
  const { day } = fields;
  const answer = useAnswer(day === "" ? null : listPath([], day, day), turn);
  const known = answer === null || answer === "failed" ? [] : answer.left;
  const change = (some: Partial<Fields>) => {
    onChange({ ...fields, ...some });
  };
  const times = TIMES.map((time) => {
    const left = known.find((one) => one.time === time)?.left;
    if (own?.day === day && own.time === time)
      return { value: time, label: `${hour(time)} · theirs` };
    if (left === undefined) return { value: time, label: hour(time) };
    return left === 0
      ? { value: time, label: `${hour(time)} · full`, disabled: true }
      : { value: time, label: `${hour(time)} · ${String(left)} left` };
  });
  const full = times.find(({ value }) => value === fields.time)?.disabled === true;
  return (
    <>
      <div className="grid grid-cols-2 items-start gap-x-3">
        <Field id="consultation-day" label="Day" hint={day === "" ? "Pick a day" : longDay(day)}>
          <Input
            id="consultation-day"
            type="date"
            min={today}
            aria-describedby="consultation-day-hint"
            value={day}
            onChange={(event) => {
              change({ day: event.target.value });
            }}
          />
        </Field>
        <List
          id="consultation-time"
          label="Time"
          hint={full ? "No place is left at this time" : "In Egypt"}
          value={fields.time}
          options={times}
          onChange={(time) => {
            change({ time });
          }}
        />
      </div>
      <div className="grid grid-cols-2 items-start gap-x-3">
        <List
          id="consultation-place"
          label="Where"
          value={fields.place}
          options={optionsOf(PLACES, PLACE)}
          onChange={(place) => {
            change({ place });
          }}
        />
        <List
          id="consultation-plan"
          label="Planning"
          value={fields.plan}
          options={optionsOf(PLANS, PLAN)}
          onChange={(plan) => {
            change({ plan });
          }}
        />
      </div>
      <Field id="consultation-where" label={WHERE[fields.place]} hint="Sent with the confirmation">
        <Input
          id="consultation-where"
          dir="auto"
          maxLength={MOST.where}
          aria-describedby="consultation-where-hint"
          value={fields.where}
          onChange={(event) => {
            change({ where: event.target.value });
          }}
        />
      </Field>
      <Field id="consultation-team-note" label="Note for the team" hint="The visitor never sees it">
        <Textarea
          id="consultation-team-note"
          dir="auto"
          rows={2}
          maxLength={MOST.team_note}
          aria-describedby="consultation-team-note-hint"
          value={fields.teamNote}
          onChange={(event) => {
            change({ teamNote: event.target.value });
          }}
        />
      </Field>
    </>
  );
}

/** Lines of a name and what is known. */
const Lines = ({ lines }: { lines: [string, ReactNode][] }) => (
  <dl className="flex flex-col gap-y-2">
    {lines.map(([name, value]) => (
      <div key={name} className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3">
        <dt className="txt-small text-ui-fg-subtle">{name}</dt>
        <dd className="txt-small break-words whitespace-pre-line">
          <bdi>{value}</bdi>
        </dd>
      </div>
    ))}
  </dl>
);
const link = "underline";

interface Common {
  today: string;
  /** Another one asks for the places left again. */
  turn: number;
  onClose: () => void;
  /** After each try: the consultation as it is now, or null when it was refused. */
  onTried: (now: Consultation | null) => void;
}

/** Sends one change at a time, and says how it went. */
function useTry(onTried: Common["onTried"]) {
  const [busy, setBusy] = useState(false);
  const attempt = async (path: string, body: object, done: string) => {
    setBusy(true);
    let now: Consultation | null = null;
    try {
      const answer = await call<{ consultation: Consultation }>(
        `${CONSULTATIONS_PATH}${path}`,
        send(body),
      );
      now = answer.consultation;
      toast.success(done);
    } catch (error) {
      toast.error((error as Error).message);
    }
    setBusy(false);
    onTried(now);
  };
  return { busy, attempt };
}

const form = "flex flex-1 flex-col overflow-hidden";
const body = "flex flex-1 flex-col gap-y-5 overflow-y-auto";

function One({ one, today, turn, onClose, onTried }: Common & { one: Consultation }) {
  const { id, status, name, email, mobile, day } = one;
  const [fields, setFields] = useState<Fields>({
    place: one.place,
    plan: one.plan,
    day,
    time: one.time,
    where: one.where ?? "",
    teamNote: one.teamNote ?? "",
  });
  const { busy, attempt } = useTry(onTried);
  const confirm = usePrompt();
  const [color, words] = standing(one, today);
  const open = status === "waiting" || status === "confirmed";
  const off = busy || fields.day === "";

  const cancel = async () => {
    const told =
      email === null ? "They gave no email: tell them yourself." : "They get an email about it.";
    const sure = await confirm({
      title: `Cancel ${name}'s consultation?`,
      description: `${longDay(day)}, ${hour(one.time)}. ${day < today ? "Its day has passed, so nobody is emailed." : told}`,
      confirmText: "Cancel consultation",
      cancelText: "Keep it",
    });
    if (sure) await attempt(`/${id}/cancel`, {}, "Consultation cancelled");
  };

  return (
    <form
      className={form}
      onSubmit={(event) => {
        event.preventDefault();
        void attempt(`/${id}`, fields, "Saved");
      }}
    >
      <Drawer.Header>
        <Drawer.Title>
          <bdi>{name}</bdi>
        </Drawer.Title>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusBadge color={color}>{words}</StatusBadge>
          <Text size="small" className="text-ui-fg-subtle">
            {slotText(one)}
          </Text>
        </div>
      </Drawer.Header>
      <Drawer.Body className={body}>
        <Lines
          lines={[
            [
              "Mobile",
              <a key="mobile" href={`tel:${mobile}`} className={link}>
                {mobile}
              </a>,
            ],
            [
              "Email",
              email === null ? (
                "None given"
              ) : (
                <a key="email" href={`mailto:${email}`} className={link}>
                  {email}
                </a>
              ),
            ],
            ["Language", LANGUAGE[one.locale]],
            [
              one.source === "site" ? "Sent" : "Added",
              `${moment.format(new Date(one.sentAt))}, ${one.source === "site" ? "from the site" : "by the team"}`,
            ],
            ...(one.note === null ? [] : [["Their note", one.note] as [string, string]]),
            ...(open
              ? []
              : ([
                  ["Where", PLACE[one.place]],
                  ["Planning", PLAN[one.plan]],
                  ...(one.where === null ? [] : [[WHERE[one.place], one.where]]),
                  ...(one.teamNote === null ? [] : [["Team's note", one.teamNote]]),
                ] as [string, string][])),
          ]}
        />
        {one.whatsapp !== null && (
          <Button size="small" variant="secondary" className="shrink-0" asChild>
            <a href={one.whatsapp} target="_blank" rel="noopener noreferrer">
              Send the confirmation on WhatsApp
            </a>
          </Button>
        )}
        {open && (
          <>
            <FieldsForm
              fields={fields}
              onChange={setFields}
              today={today}
              turn={turn}
              own={status === "confirmed" ? one : null}
            />
            <Text size="xsmall" className="text-ui-fg-subtle">
              {email === null
                ? "They gave no email, so nothing is emailed: tell them by phone or on WhatsApp."
                : "They get an email when it is confirmed, moved or cancelled."}
            </Text>
          </>
        )}
      </Drawer.Body>
      <Drawer.Footer className="flex-wrap gap-y-2">
        {open ? (
          <>
            <Button
              size="small"
              variant="transparent"
              className="text-ui-fg-error me-auto"
              disabled={busy}
              onClick={() => void cancel()}
              type="button"
            >
              Cancel consultation
            </Button>
            {status === "confirmed" && day <= today && (
              <Button
                size="small"
                variant="secondary"
                type="button"
                disabled={busy}
                onClick={() => void attempt(`/${id}/done`, {}, "Marked as done")}
              >
                Mark as done
              </Button>
            )}
            <Button
              size="small"
              type="submit"
              variant={status === "waiting" ? "secondary" : "primary"}
              disabled={off}
            >
              Save
            </Button>
            {status === "waiting" && (
              <Button
                size="small"
                type="button"
                disabled={off}
                onClick={() => void attempt(`/${id}/confirm`, fields, "Consultation confirmed")}
              >
                Confirm
              </Button>
            )}
          </>
        ) : (
          <Button size="small" variant="secondary" type="button" onClick={onClose}>
            Close
          </Button>
        )}
      </Drawer.Footer>
    </form>
  );
}

const STANDS = [
  ["confirmed", "Confirmed", "It takes a place at this time, and they get the confirmation"],
  ["waiting", "Waiting", "To confirm later. Nothing is sent yet"],
] as const;

function ByHand({ today, turn, onClose, onTried }: Common) {
  const [who, setWho] = useState({
    name: "",
    mobile: "",
    email: "",
    locale: "ar" as Consultation["locale"],
    status: "confirmed",
  });
  const [fields, setFields] = useState<Fields>({
    place: "showroom",
    plan: "piece",
    day: addDays(today, 1),
    time: "15:00",
    where: "",
    teamNote: "",
  });
  const { busy, attempt } = useTry(onTried);
  const set = (some: Partial<typeof who>) => {
    setWho({ ...who, ...some });
  };
  return (
    <form
      className={form}
      onSubmit={(event) => {
        event.preventDefault();
        void attempt("", { ...who, ...fields }, "Consultation added");
      }}
    >
      <Drawer.Header>
        <Drawer.Title>Add a consultation</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className={body}>
        <Field id="consultation-name" label="Name">
          <Input
            id="consultation-name"
            dir="auto"
            autoComplete="off"
            maxLength={MOST.name}
            value={who.name}
            onChange={(event) => {
              set({ name: event.target.value });
            }}
          />
        </Field>
        <div className="grid grid-cols-2 items-start gap-x-3">
          <Field
            id="consultation-mobile"
            label="Mobile"
            hint="From abroad: with + and the country code"
          >
            <Input
              id="consultation-mobile"
              type="tel"
              autoComplete="off"
              maxLength={30}
              aria-describedby="consultation-mobile-hint"
              value={who.mobile}
              onChange={(event) => {
                set({ mobile: event.target.value });
              }}
            />
          </Field>
          <Field id="consultation-email" label="Email (optional)">
            <Input
              id="consultation-email"
              type="email"
              autoComplete="off"
              maxLength={254}
              value={who.email}
              onChange={(event) => {
                set({ email: event.target.value });
              }}
            />
          </Field>
        </div>
        <FieldsForm fields={fields} onChange={setFields} today={today} turn={turn} own={null} />
        <List
          id="consultation-language"
          label="Their language"
          hint="Of the email and the WhatsApp message"
          value={who.locale}
          options={LANGUAGES}
          onChange={(locale) => {
            set({ locale });
          }}
        />
        <div className="flex flex-col gap-y-2">
          <Text id="consultation-stands" size="small" weight="plus">
            Where it stands
          </Text>
          <RadioGroup
            aria-labelledby="consultation-stands"
            value={who.status}
            onValueChange={(status) => {
              set({ status });
            }}
          >
            {STANDS.map(([value, name, means]) => (
              <div key={value} className="flex items-start gap-x-2">
                <RadioGroup.Item
                  id={`stands-${value}`}
                  value={value}
                  aria-describedby={`stands-${value}-means`}
                />
                <div>
                  <Label htmlFor={`stands-${value}`} size="small">
                    {name}
                  </Label>
                  <Text id={`stands-${value}-means`} size="xsmall" className="text-ui-fg-subtle">
                    {means}
                  </Text>
                </div>
              </div>
            ))}
          </RadioGroup>
        </div>
      </Drawer.Body>
      <Drawer.Footer>
        <Button size="small" variant="secondary" type="button" onClick={onClose}>
          Cancel
        </Button>
        <Button
          size="small"
          type="submit"
          disabled={busy || fields.day === "" || who.name.trim() === "" || who.mobile.trim() === ""}
        >
          Add
        </Button>
      </Drawer.Footer>
    </form>
  );
}

/** The panel at the side: one consultation, a new one by hand, or closed. */
export function ConsultationDrawer({
  shown,
  ...common
}: Common & { shown: Consultation | "new" | null }) {
  return (
    <Drawer open={shown !== null} onOpenChange={common.onClose}>
      <Drawer.Content aria-describedby={undefined}>
        {shown === "new" && <ByHand {...common} />}
        {shown !== null && shown !== "new" && (
          // Another one, or the same standing elsewhere, starts from what is kept.
          <One key={`${shown.id} ${shown.status}`} one={shown} {...common} />
        )}
      </Drawer.Content>
    </Drawer>
  );
}

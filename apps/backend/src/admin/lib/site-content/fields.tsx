// The fields of a part's form (parts.ts): texts in both languages, links, a day, photos, lists whose
// entries are added, removed and moved, and a switch for what may be off. What the backend found
// missing shows beside its field.
import { type Localized, type Part, type PaymentBadge, paymentBadges } from "@casamia/site-content";
import { Button, Heading, Hint, IconButton, Input, Label, Switch, Textarea } from "@medusajs/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { egyptDay } from "../../../lib/egypt-days";
import { at, type Field, place } from "./parts";
import { PhotoField } from "./photo";

export interface Form {
  part: Part;
  /** The shop's own address, where the photos the site started with are. */
  site: string;
  value: unknown;
  /** What is wrong, by the place of its field. */
  wrong: ReadonlyMap<string, string>;
  change: (path: string, next: unknown) => void;
  /** Says what is wrong with one field, before the part is saved. */
  refuse: (path: string, message: string) => void;
  /** A photo is on its way: nothing is saved or moved meanwhile. */
  sending: boolean;
  setSending: (sending: boolean) => void;
}

interface Props {
  form: Form;
  fields: Field[];
  /** The place these fields' places start from. */
  base: string;
}

/** A field's own id in the page. */
export const idOf = (path: string) => `content-${path.replaceAll(".", "-")}`;

/** The attributes that tie an input to what is wrong with it, and to its hint's id. */
export function described(form: Form, path: string, hintId?: string) {
  const wrong = form.wrong.has(path);
  const by = [hintId, wrong ? `${idOf(path)}-wrong` : undefined].filter(Boolean).join(" ");
  return { "aria-invalid": wrong, "aria-describedby": by === "" ? undefined : by };
}

export function Wrong({ form, path }: { form: Form; path: string }) {
  const message = form.wrong.get(path);
  return message === undefined ? null : (
    <Hint id={`${idOf(path)}-wrong`} variant="error">
      {message}
    </Hint>
  );
}

export function Fields({ form, fields, base }: Props) {
  return fields.map((field) => {
    const path = place(base, field.at);
    switch (field.kind) {
      case "words":
        return <WordsField key={path} form={form} path={path} {...field} />;
      case "photo":
        return <PhotoField key={path} form={form} path={path} />;
      case "list":
        return <ListField key={path} form={form} path={path} {...field} />;
      case "switch":
        return <SwitchField key={path} form={form} path={path} {...field} />;
      case "badges":
        return <BadgesField key={path} form={form} path={path} />;
      default:
        return <LineField key={path} form={form} path={path} {...field} />;
    }
  });
}

type Of<K extends Field["kind"]> = Extract<Field, { kind: K }> & { form: Form; path: string };

export function WordsField(props: Omit<Of<"words">, "kind" | "at">) {
  const { form, path, label, hint, long = false, optional = false } = props;
  const words = at(form.value, path) as Localized | null;
  const id = idOf(path);
  const type = (language: keyof Localized, text: string) => {
    const typed = { ...(words ?? { en: "", ar: "" }), [language]: text };
    // Empty in both languages is not shown; in one only, the other is still missing.
    const none = optional && typed.en.trim() === "" && typed.ar.trim() === "";
    form.change(path, none ? null : typed);
  };
  const box = (language: keyof Localized) => ({
    id: `${id}-${language}`,
    ...(language === "ar" && { dir: "rtl", lang: "ar" }),
    ...described(form, place(path, language), hint && `${id}-hint`),
    value: words?.[language] ?? "",
    onChange: (event: { target: { value: string } }) => {
      type(language, event.target.value);
    },
  });
  return (
    <div className="flex flex-col gap-y-2">
      <div className="grid gap-3 sm:grid-cols-2">
        {(["en", "ar"] as const).map((language) => (
          <div key={language} className="flex flex-col gap-y-2">
            <Label htmlFor={`${id}-${language}`} size="small" weight="plus">
              {`${label}, ${language === "en" ? "English" : "Arabic"}`}
            </Label>
            {long === false ? (
              <Input {...box(language)} />
            ) : (
              <Textarea {...box(language)} {...(typeof long === "number" && { rows: long })} />
            )}
            <Wrong form={form} path={place(path, language)} />
          </div>
        ))}
      </div>
      {hint !== undefined && <Hint id={`${id}-hint`}>{hint}</Hint>}
    </div>
  );
}

/** One line for both languages: a link, a number, a name or a day. */
function LineField({ form, path, kind, label, hint, past }: Of<"text" | "link" | "day">) {
  const id = idOf(path);
  const value = (at(form.value, path) as string | null) ?? "";
  const over = past !== undefined && value !== "" && value < egyptDay(new Date());
  return (
    <div className="flex flex-col gap-y-2">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      <Input
        id={id}
        dir="ltr"
        type={kind === "day" ? "date" : "text"}
        {...described(form, path, `${id}-hint`)}
        value={value}
        onChange={({ target }) => {
          form.change(path, kind === "day" && target.value === "" ? null : target.value);
        }}
      />
      <Wrong form={form} path={path} />
      <Hint id={`${id}-hint`}>{over ? past : hint}</Hint>
    </div>
  );
}

function ListField({ form, path, one, fields, blank, needed = false }: Of<"list">) {
  const entries = at(form.value, path) as unknown[];
  const box = useRef<HTMLDivElement>(null);
  /** What to put the keyboard on once the list is drawn again: it follows the entry that moved. */
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => {
    if (next === null) return;
    box.current?.querySelector<HTMLElement>(next)?.focus();
    setNext(null);
  }, [next]);

  const move = (from: number, to: number) => {
    form.change(path, entries.with(from, entries[to]).with(to, entries[from]));
    // On the button that was pressed, or the other one at an end of the list, where it is off.
    const up = to < from ? to > 0 : to === entries.length - 1;
    setNext(`[data-entry="${String(to)}"] [data-move="${up ? "up" : "down"}"]`);
  };
  return (
    <div ref={box} className="flex flex-col gap-y-3">
      {entries.map((_, index) => {
        const name = `${one} ${String(index + 1)}`;
        const mover = (way: "up" | "down", to: number, arrow: string) => (
          <IconButton
            type="button"
            size="small"
            variant="transparent"
            data-move={way}
            aria-label={`Move ${name.toLowerCase()} ${way}`}
            disabled={form.sending || to < 0 || to >= entries.length}
            onClick={() => {
              move(index, to);
            }}
          >
            {arrow}
          </IconButton>
        );
        return (
          <div
            key={index}
            role="group"
            aria-label={name}
            data-entry={index}
            className="shadow-elevation-card-rest bg-ui-bg-base flex flex-col gap-y-4 rounded-lg p-4"
          >
            <div className="flex items-center justify-between gap-x-2">
              <Heading level="h3">{name}</Heading>
              <div className="flex items-center gap-x-1">
                {mover("up", index - 1, "↑")}
                {mover("down", index + 1, "↓")}
                <Button
                  type="button"
                  size="small"
                  variant="transparent"
                  aria-label={`Remove ${name.toLowerCase()}`}
                  disabled={form.sending || (needed && entries.length === 1)}
                  onClick={() => {
                    form.change(path, entries.toSpliced(index, 1));
                    setNext("[data-add]");
                  }}
                >
                  Remove
                </Button>
              </div>
            </div>
            <Fields form={form} fields={fields} base={place(path, String(index))} />
          </div>
        );
      })}
      <div>
        <Button
          type="button"
          size="small"
          variant="secondary"
          data-add
          disabled={form.sending}
          onClick={() => {
            form.change(path, [...entries, blank]);
            setNext(`[data-entry="${String(entries.length)}"] :is(input, textarea)`);
          }}
        >
          {`Add a ${one.toLowerCase()}`}
        </Button>
      </div>
    </div>
  );
}

/** A label beside its switch. */
function OnOff(props: {
  id: string;
  on: boolean;
  turn: (on: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
}) {
  const { id, on, turn, label, disabled = false } = props;
  return (
    <div className="flex items-center gap-x-2">
      <Switch id={id} checked={on} onCheckedChange={turn} disabled={disabled} />
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
    </div>
  );
}

function SwitchField({ form, path, label, hint, fields, blank }: Of<"switch">) {
  const value = at(form.value, path);
  /** What was typed before it was switched off: switched on again, it is back. */
  const [typed, setTyped] = useState(value ?? blank);
  return (
    <>
      <div className="flex flex-col gap-y-2">
        <OnOff
          id={`${idOf(path)}-on`}
          label={label}
          on={value !== null}
          // A photo on its way needs its place to arrive at.
          disabled={form.sending}
          turn={(on) => {
            if (!on) setTyped(value);
            form.change(path, on ? typed : null);
          }}
        />
        <Hint>{hint}</Hint>
      </div>
      {value !== null && <Fields form={form} fields={fields} base={path} />}
    </>
  );
}

const BADGES: Record<PaymentBadge, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  meeza: "meeza",
  applepay: "Apple Pay",
  valu: "valU",
  souhoola: "souhoola",
  seven: "seven",
};

function BadgesField({ form, path }: { form: Form; path: string }) {
  const shown = at(form.value, path) as PaymentBadge[];
  return paymentBadges.map((badge) => (
    <OnOff
      key={badge}
      id={idOf(badge)}
      label={BADGES[badge]}
      on={shown.includes(badge)}
      turn={(on) => {
        // Always in the same order, whichever was switched on last.
        form.change(
          path,
          paymentBadges.filter((one) => (one === badge ? on : shown.includes(one))),
        );
      }}
    />
  ));
}

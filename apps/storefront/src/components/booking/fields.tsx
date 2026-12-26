// The booking drawer's form pieces (homepage-design.md "Booking drawer", as in the mockup): a
// question whose answers are radio buttons drawn as chips or photos, and a text field with the
// message that explains a missing or wrong answer.
import type { InputHTMLAttributes, ReactNode, Ref } from "react";

/** The outlined button of the mockup (`.btn`): "Book a free consultation", Close on the thanks. */
export const outlinedButton =
  "inline-block border border-ink px-[30px] py-[15px] text-[12.5px] tracking-[.12em] uppercase transition-colors duration-500 ease-casamia hover:bg-ink hover:text-paper large:px-[34px] large:py-[17px] large:text-[13.5px]";

/** A bordered chip that turns ink when its radio button is picked (mockup `.bk-chips`). */
export const chip =
  "block border border-line transition-colors duration-400 ease-casamia group-has-checked:border-ink group-has-checked:bg-ink group-has-checked:text-paper group-has-focus-visible:outline group-has-focus-visible:outline-offset-3 group-has-focus-visible:outline-ink";

/** A question above its answers (mockup `.bk-q`). The legend floats so it lays out like a block. */
export const question =
  "float-start mt-[30px] mb-3 w-full text-[12px] tracking-[.1em] text-mute uppercase desktop:mt-[38px] desktop:mb-3.5";

export interface Choice<T extends string> {
  value: T;
  /** How the answer looks; its text is the radio button's name unless `name` is given. */
  label: ReactNode;
  name?: string;
  /** An answer that can't be picked, such as a full day. */
  disabled?: boolean;
}

interface AnswersProps<T extends string> {
  /** The radio buttons' shared name. */
  group: string;
  choices: Choice<T>[];
  /** The answer picked; null for none. */
  value: T | null;
  onChange: (value: T) => void;
  /** The answers' layout, e.g. "flex flex-wrap gap-2". */
  className: string;
}

interface ChoicesProps<T extends string> extends AnswersProps<T> {
  legend: string;
  /** Keep the question for screen readers only (the times sit under the days' question). */
  hideLegend?: boolean;
  /** The id of a hint about all the answers. */
  describedBy?: string;
}

/** One question with its answers as radio buttons; the arrow keys move between them. */
export function Choices<T extends string>({
  legend,
  hideLegend = false,
  describedBy,
  ...answers
}: ChoicesProps<T>) {
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className={hideLegend ? "sr-only" : question}>{legend}</legend>
      <Answers {...answers} />
    </fieldset>
  );
}

/** A question's answers alone, for one whose fieldset says more than its legend. */
export function Answers<T extends string>({
  group,
  choices,
  value,
  onChange,
  className,
}: AnswersProps<T>) {
  return (
    <div className={`clear-both ${className}`}>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="group relative block cursor-pointer has-disabled:cursor-not-allowed"
        >
          <input
            type="radio"
            name={group}
            value={choice.value}
            checked={choice.value === value}
            disabled={choice.disabled}
            aria-label={choice.name}
            onChange={() => {
              onChange(choice.value);
            }}
            className="peer sr-only"
          />
          {choice.label}
        </label>
      ))}
    </div>
  );
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  id: string;
  name: string;
  label: string;
  /** The message under the field, or undefined when the answer is fine. */
  error: string | undefined;
  /** Shown before the field, left to right in both languages (the mobile's country code). */
  prefix?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** The underlined field of the mockup (`.bk-f`); a wrong answer turns its line red-brown. */
export const fieldLine =
  "w-full border-b border-line bg-transparent py-2 text-base text-ink transition-colors duration-400 ease-casamia placeholder:text-mute focus:border-ink aria-invalid:border-[#9a3b2b]";

export function TextField({
  id,
  label,
  error,
  prefix,
  "aria-describedby": describedBy,
  ...input
}: FieldProps) {
  const errorId = `${id}-error`;
  // A hint the field gives keeps its place before the message.
  const described = [describedBy, error === undefined ? undefined : errorId].filter(Boolean);
  return (
    <div className="mb-[22px]">
      <label htmlFor={id} className="mb-1 block text-[12.5px] text-mute">
        {label}
      </label>
      <div className="flex items-baseline gap-2.5" dir={prefix === undefined ? undefined : "ltr"}>
        {prefix !== undefined && <span className="text-mute">{prefix}</span>}
        <input
          id={id}
          aria-invalid={error !== undefined}
          aria-describedby={described.length === 0 ? undefined : described.join(" ")}
          className={fieldLine}
          {...input}
        />
      </div>
      {error !== undefined && (
        <p id={errorId} className="mt-1.5 text-[13px] text-ink">
          {error}
        </p>
      )}
    </div>
  );
}

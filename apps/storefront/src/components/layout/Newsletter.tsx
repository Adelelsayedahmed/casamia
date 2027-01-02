"use client";
// The footer's newsletter sign-up (FR-024, feature 003 FR-038; Adel's pick A, 24 Dec 2026): the
// address is checked here, then saved by the shop, which welcomes a new one by email. A new or a
// known address gets the same thank-you; the button reads "Subscribing…" while it is sent; the
// shop out of reach or too many sign-ups from here each say so, and the address stays to try again.
import { useLocale, useTranslations } from "next-intl";
import { type SyntheticEvent, useId, useState } from "react";
import { isEmail } from "@/lib/email";
import { tell } from "@/lib/measure";
import { subscribe } from "@/lib/newsletter/client";

type State = "idle" | "busy" | "empty" | "invalid" | "failed" | "tooMany" | "thanks";

/** The message under the field for each problem. */
const PROBLEMS: Partial<Record<State, "empty" | "invalid" | "failed" | "tooMany">> = {
  empty: "empty",
  invalid: "invalid",
  failed: "failed",
  tooMany: "tooMany",
};

export function Newsletter({ line }: { line: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const id = useId();
  const [state, setState] = useState<State>("idle");

  async function submit(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    if (state === "busy") return;
    const input = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const email = input.value.trim();
    if (email === "" || !isEmail(email)) {
      setState(email === "" ? "empty" : "invalid");
      return;
    }
    setState("busy");
    const answer = await subscribe(locale, email);
    if (answer === "done") void tell({ kind: "newsletter" });
    setState(
      answer === "done"
        ? "thanks"
        : answer === "too_many"
          ? "tooMany"
          : answer === "email"
            ? "invalid"
            : "failed",
    );
  }

  const problem = PROBLEMS[state];
  const wrongAddress = state === "empty" || state === "invalid";

  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="text-[12.5px] tracking-[.06em] text-mute">{t("footer.newsletter")}</h2>
      <p>{line}</p>
      {state === "thanks" ? (
        <p role="status">{t("newsletter.thanks")}</p>
      ) : (
        <form
          noValidate
          onSubmit={(event) => void submit(event)}
          className="flex max-w-[360px] border-b border-ink"
        >
          <label htmlFor={`${id}-email`} className="sr-only">
            {t("newsletter.email")}
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("newsletter.email")}
            aria-invalid={wrongAddress}
            aria-describedby={problem === undefined ? undefined : `${id}-error`}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink placeholder:text-mute"
          />
          <button type="submit" aria-disabled={state === "busy"} className="text-sm">
            {t(state === "busy" ? "newsletter.busy" : "newsletter.subscribe")}
          </button>
        </form>
      )}
      {problem !== undefined && (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-ink">
          {t(`newsletter.${problem}`)}
        </p>
      )}
    </div>
  );
}

"use client";
// The footer's newsletter sign-up (FR-024). In feature 001 it checks the address and says thank
// you; nothing is sent or saved until the first feature that sends email.
import { useTranslations } from "next-intl";
import { type SyntheticEvent, useId, useState } from "react";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type State = "idle" | "empty" | "invalid" | "thanks";

export function Newsletter({ line }: { line: string }) {
  const t = useTranslations();
  const id = useId();
  const [state, setState] = useState<State>("idle");

  function submit(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const email = input.value.trim();
    setState(email === "" ? "empty" : EMAIL.test(email) ? "thanks" : "invalid");
  }

  const error = state === "empty" || state === "invalid";

  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="text-[12.5px] tracking-[.06em] text-mute">{t("footer.newsletter")}</h2>
      <p>{line}</p>
      {state === "thanks" ? (
        <p role="status">{t("newsletter.thanks")}</p>
      ) : (
        <form noValidate onSubmit={submit} className="flex max-w-[360px] border-b border-ink">
          <label htmlFor={`${id}-email`} className="sr-only">
            {t("newsletter.email")}
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("newsletter.email")}
            aria-invalid={error}
            aria-describedby={error ? `${id}-error` : undefined}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink placeholder:text-mute"
          />
          <button type="submit" className="text-sm">
            {t("newsletter.subscribe")}
          </button>
        </form>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-ink">
          {t(`newsletter.${state}`)}
        </p>
      )}
    </div>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useId, useRef, useState } from "react";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Newsletter sign-up (data-model.md `Newsletter sign-up.email`, FR-012): checks the email, then
 * shows a short thank-you line in place of the field. Nothing is sent in this feature.
 */
export function NewsletterForm() {
  const t = useTranslations("newsletter");
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "invalid" | "done">("idle");

  if (state === "done") {
    return (
      <p className="nl-msg" role="status">
        {t("thanks")}
      </p>
    );
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (EMAIL.test(email.trim())) {
      setState("done");
    } else {
      setState("invalid");
      input.current?.focus();
    }
  };

  return (
    <>
      <form noValidate onSubmit={onSubmit}>
        <label htmlFor={`${id}-email`} className="vh">
          {t("label")}
        </label>
        <input
          ref={input}
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          placeholder={t("label")}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state === "invalid") setState("idle");
          }}
          aria-invalid={state === "invalid" ? true : undefined}
          aria-describedby={state === "invalid" ? `${id}-err` : undefined}
        />
        <button type="submit">{t("subscribe")}</button>
      </form>
      {state === "invalid" && (
        <p className="nl-msg err" id={`${id}-err`}>
          {t("invalid")}
        </p>
      )}
    </>
  );
}

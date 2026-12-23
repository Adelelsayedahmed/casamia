"use client";
// Signing in (feature 003, FR-033; docs/homepage-design.md "Accounts and the wishlist", question 1
// A): one quiet column. The email asks for a link; then "Check your email", with "send it again"
// and "use another email". A link that has expired or was used offers a new one, the email filled
// in. A note above says why the shopper is here: a piece to save once signed in, or signed out.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { TextField } from "@/components/booking/fields";
import { askLink } from "@/lib/account/client";
import { isOrderEmail } from "@/lib/checkout/details";
import { BUTTON, ltr, NOTE, PROBLEM, TEXT_LINK, TITLE } from "./styles";

interface Props {
  /** Where to go once signed in (a path on this site). */
  next?: string | undefined;
  /** A piece to save to the wishlist once signed in. */
  save?: string | undefined;
  /** Said above the form. */
  note?: string | undefined;
  /** The email of a link that can no longer be used: the page offers a new one. */
  expired?: string | undefined;
}

export function SignIn({ next, save, note, expired }: Props) {
  const t = useTranslations("account.signIn");
  const errors = useTranslations("checkout.errors");
  const locale = useLocale();
  const [email, setEmail] = useState(expired ?? "");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const shown = useRef(false);

  // After the first view, the next one's title (or the field again) takes the focus.
  useEffect(() => {
    if (!shown.current) {
      shown.current = true;
      return;
    }
    (sentTo === null ? field.current : heading.current)?.focus();
  }, [sentTo]);

  async function send(to: string) {
    setProblem(null);
    const typed = to.trim();
    if (!isOrderEmail(typed)) {
      setWrong(true);
      field.current?.focus();
      return;
    }
    setWrong(false);
    setSending(true);
    const answer = await askLink(locale, {
      email: typed,
      ...(next === undefined ? {} : { next }),
      ...(save === undefined ? {} : { save }),
    });
    setSending(false);
    if (answer === "sent") setSentTo(typed);
    else if (answer === "email") setWrong(true);
    else setProblem(answer === "too_many" ? t("tooMany") : t("failed"));
  }

  const message = (
    <p role="alert" className={PROBLEM}>
      {problem}
    </p>
  );

  if (sentTo !== null) {
    return (
      <>
        <h1 ref={heading} tabIndex={-1} className={`${TITLE} outline-none`}>
          {t("sentTitle")}
        </h1>
        <p className="mt-5 text-[15.5px] break-words">{t("sent", { email: ltr(sentTo) })}</p>
        <p className="mt-3.5 text-[13.5px] text-mute">
          {t.rich("notThere", {
            again: (words) => (
              <button
                type="button"
                className={TEXT_LINK}
                disabled={sending}
                onClick={() => {
                  void send(sentTo);
                }}
              >
                {words}
              </button>
            ),
            other: (words) => (
              <button
                type="button"
                className={TEXT_LINK}
                onClick={() => {
                  setProblem(null);
                  setEmail("");
                  setSentTo(null);
                }}
              >
                {words}
              </button>
            ),
          })}
        </p>
        {message}
      </>
    );
  }

  return (
    <>
      {note !== undefined && expired === undefined && <p className={NOTE}>{note}</p>}
      <h1 ref={heading} tabIndex={-1} className={`${TITLE} outline-none`}>
        {expired === undefined ? t("title") : t("expiredTitle")}
      </h1>
      <p className="mt-5 mb-[26px] text-[15.5px]">
        {expired === undefined ? t("lead") : t("expired")}
      </p>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send(email);
        }}
      >
        <TextField
          ref={field}
          id="sign-in-email"
          name="email"
          label={t("email")}
          type="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
          error={wrong ? errors("email") : undefined}
        />
        <button type="submit" disabled={sending} className={BUTTON}>
          {sending ? t("sending") : expired === undefined ? t("send") : t("newLink")}
        </button>
        {message}
      </form>
      {expired === undefined && <p className="mt-3.5 text-[13.5px] text-mute">{t("fresh")}</p>}
    </>
  );
}

"use client";
// The welcome email's unsubscribe link (feature 003, FR-039; Adel's pick A, 24 Dec 2026): the page
// takes the address off the list from the browser as it opens, so a mail scanner opening the link
// unsubscribes nobody, then confirms. A wrong or cut link says so; a shop that could not answer
// offers to try again. Opening it again confirms again.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { BUTTON, GHOST, ltr, PROBLEM, TITLE } from "@/components/account/styles";
import { Link } from "@/components/ui/Link";
import { unsubscribeWith } from "@/lib/newsletter/client";
import { paths } from "@/lib/routes";

interface Props {
  email: string;
  linkKey: string;
}

type State = "working" | "done" | "bad" | "failed";

export function Unsubscribe({ email, linkKey }: Props) {
  const t = useTranslations("newsletter.unsubscribe");
  const locale = useLocale();
  const [state, setState] = useState<State>(email === "" || linkKey === "" ? "bad" : "working");
  // Sent once per view, and again only when "Try again" is pressed.
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current || state !== "working") return;
    sent.current = true;
    void unsubscribeWith(locale, email, linkKey).then((answer) => {
      setState(
        answer === "done"
          ? "done"
          : answer === "not_found" || answer === "invalid"
            ? "bad"
            : "failed",
      );
    });
  });

  const back = (
    <Link href={paths.home} className={`mt-7 ${GHOST}`}>
      {t("back")}
    </Link>
  );

  if (state === "done") {
    return (
      <>
        <h1 className={TITLE}>{t("doneTitle")}</h1>
        <p role="status" className="mt-5 text-[15.5px]">
          {t("done", { email: ltr(email) })}
        </p>
        {back}
      </>
    );
  }
  if (state === "bad") {
    return (
      <>
        <h1 className={TITLE}>{t("badTitle")}</h1>
        <p className="mt-5 text-[15.5px]">{t("bad")}</p>
        {back}
      </>
    );
  }
  return (
    <>
      <h1 className={TITLE}>{t("title")}</h1>
      {state === "working" ? (
        <p role="status" className="mt-5 text-[15.5px]">
          <span
            aria-hidden="true"
            className="me-2.5 inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-line border-t-ink align-[-2px] motion-reduce:animate-none"
          />
          {t("working")}
        </p>
      ) : (
        <>
          <p role="alert" className={PROBLEM}>
            {t("failed")}
          </p>
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              sent.current = false;
              setState("working");
            }}
          >
            {t("tryAgain")}
          </button>
        </>
      )}
    </>
  );
}

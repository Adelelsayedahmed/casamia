"use client";
// "Cookie choices" (feature 006, FR-017): opens the notice on its switches, as easily as it was
// answered. In the footer beside Privacy, and on the Privacy page; nowhere while nothing is measured.
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useConsent } from "./ConsentProvider";

interface Props {
  className: string;
  /** What comes before it where it shows, such as a dot. */
  before?: ReactNode;
}

export function CookieChoices({ className, before }: Props) {
  const t = useTranslations("cookies");
  const consent = useConsent();
  if (consent === null) return null;
  return (
    <>
      {before !== undefined && <span className="needs-script">{before}</span>}
      <button
        type="button"
        className={`needs-script ${className}`}
        onClick={(event) => {
          consent.open(event.currentTarget);
        }}
      >
        {t("choices")}
      </button>
    </>
  );
}

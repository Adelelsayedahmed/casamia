"use client";
// Shown in place of a page that fails to draw (Adel, 12 Dec 2026, option A of the review
// choices): like the 404, inside the header and footer, so the visitor can carry on shopping.
// "Try again" asks for the page again. Its text is in the message files, not the admin: it must
// show when the backend is what failed.
import { useTranslations } from "next-intl";
import { Message } from "@/components/layout/Message";
import { TryAgain } from "@/components/layout/TryAgain";

export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("error");
  return (
    <Message
      title={t("title")}
      text={t("text")}
      home={t("home")}
      action={<TryAgain label={t("again")} onClick={retry} />}
    />
  );
}

"use client";
// The emailed link's page (feature 003, FR-033, contracts/routes.md): the browser sends the link's
// email and key, so a mail scanner opening the link uses nothing, and goes where the answer says.
// A link that has expired or was used offers a new one; a shop that could not answer, a try again.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { signIn } from "@/lib/account/client";
import { SignIn } from "./SignIn";
import { BUTTON, PROBLEM, TITLE } from "./styles";

interface Props {
  email: string;
  linkKey: string;
  next?: string | undefined;
  save?: string | undefined;
}

export function SignInLink({ email, linkKey, next, save }: Props) {
  const t = useTranslations("account.signIn");
  const locale = useLocale();
  const router = useRouter();
  const [state, setState] = useState<"signing" | "expired" | "failed">(
    email === "" || linkKey === "" ? "expired" : "signing",
  );
  // A key works once: it is sent once per press, never twice for one view.
  const sent = useRef(false);

  async function go() {
    const answer = await signIn(locale, {
      email,
      key: linkKey,
      ...(next === undefined ? {} : { next }),
      ...(save === undefined ? {} : { save }),
    });
    if ("address" in answer) {
      router.replace(answer.address);
      return;
    }
    setState(answer.error === "link" || answer.error === "invalid" ? "expired" : "failed");
  }

  useEffect(() => {
    if (sent.current || state !== "signing") return;
    sent.current = true;
    void go();
  });

  if (state === "expired") return <SignIn expired={email} next={next} save={save} />;
  return (
    <>
      <h1 className={TITLE}>{t("title")}</h1>
      {state === "signing" ? (
        <p role="status" className="mt-5 text-[15.5px]">
          <span
            aria-hidden="true"
            className="me-2.5 inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-line border-t-ink align-[-2px] motion-reduce:animate-none"
          />
          {t("signing")}
        </p>
      ) : (
        <>
          <p role="alert" className={PROBLEM}>
            {t("notSignedIn")}
          </p>
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              sent.current = false;
              setState("signing");
            }}
          >
            {t("tryAgain")}
          </button>
        </>
      )}
    </>
  );
}

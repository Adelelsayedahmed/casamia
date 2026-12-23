"use client";
// "Ask to cancel" (feature 003, FR-024; docs/homepage-design.md "Following an order", question 2
// B): a quiet link opens a native <dialog> over the dimmed page, the reason optional (up to 1,000
// characters), with "Send request" and "Keep my order". Sent, the window closes and the page is
// read again, with the note that the request waits; refused (asked already, delivered,
// cancelled), the page read again says why; either way focus goes to the order's note. Only a
// shop that can't be reached keeps the window open, with a message. Escape closes it and focus
// goes back, as the browser's dialog does.
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type SyntheticEvent, useId, useRef, useState } from "react";
import { askToCancel } from "@/lib/checkout/client";
import { ORDER_NOTE } from "./OrderStatus";

interface Props {
  /** The storefront's route for this order's request (contracts/routes.md). */
  path: string;
}

export function AskToCancel({ path }: Props) {
  const t = useTranslations("order");
  const locale = useLocale();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function send(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    setSending(true);
    setFailed(false);
    const reason = new FormData(event.currentTarget).get("reason") as string;
    const answer = await askToCancel(path, locale, reason);
    setSending(false);
    if (answer === "try_again") {
      setFailed(true);
      return;
    }
    dialog.current?.close();
    // "Ask to cancel" goes with the refresh: focus waits on the order's note, which then says the
    // request waits (or why it was refused), rather than falling to the page.
    document.getElementById(ORDER_NOTE)?.focus();
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFailed(false);
          dialog.current?.showModal();
        }}
        className="mt-[26px] border-b border-current pb-px text-[14px]"
      >
        {t("ask")}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        className="m-auto w-[calc(100%-36px)] max-w-[520px] bg-paper p-0 text-ink shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop:bg-[rgba(29,27,24,0.45)]"
      >
        <form
          onSubmit={(event) => {
            void send(event);
          }}
          className="px-6 py-[26px]"
        >
          <h2 id={`${id}-title`} className="font-serif text-[22px] leading-[1.2] font-normal">
            {t("askTitle")}
          </h2>
          <p className="mt-1.5 mb-3 text-[14.5px]">{t("askText")}</p>
          <label htmlFor={`${id}-reason`} className="mb-1 block text-[12.5px] text-mute">
            {t("reason")}
          </label>
          <textarea
            id={`${id}-reason`}
            name="reason"
            maxLength={1_000}
            rows={4}
            className="block min-h-24 w-full resize-y border border-line bg-paper px-3 py-2.5 text-base"
          />
          {failed && (
            <p role="alert" className="mt-3.5 border border-ink px-4 py-3 text-[14.5px]">
              {t("askFailed")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-[22px] gap-y-3">
            <button
              type="submit"
              disabled={sending}
              className="bg-ink px-6 py-3.5 text-[13px] tracking-[.12em] text-paper uppercase disabled:opacity-70 rtl:text-[15px] rtl:tracking-normal"
            >
              {t("send")}
            </button>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="border-b border-current pb-px text-[14px]"
            >
              {t("keepOrder")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

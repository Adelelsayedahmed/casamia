"use client";
// "Write a review" on a delivered order's page (feature 003, FR-041; docs/homepage-design.md
// "Newsletter and reviews", question 5 A, Adel, 24 Dec 2026): a link under the piece opens a native
// <dialog> like "Ask to cancel": the review (10 to 2,000 characters), the name to show (filled in
// as the first name and the last name's initial, up to 60), the note that the team reads each
// review first, "Send review" and "Cancel". Sent, the window closes and the piece thanks, with
// focus on the thanks; later visits say "Reviewed". Opened from the "Order delivered" email
// (`?review={productId}`), the window is open as the page opens.
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type SyntheticEvent, useEffect, useId, useRef, useState } from "react";
import { writeReview } from "@/lib/checkout/client";

interface Props {
  /** The storefront's route for this order's reviews (contracts/routes.md). */
  path: string;
  productId: string;
  /** The piece's name, for the window's title. */
  piece: string;
  /** The name to show to start with. */
  name: string;
  /** Already reviewed from this order. */
  written: boolean;
  /** Opened from the email's link for this piece. */
  open: boolean;
}

type Problem = "short" | "noName" | "already" | "failed";

const BODY_LEAST = 10;

export function ReviewForm({ path, productId, piece, name, written, open }: Props) {
  const t = useTranslations("order.review");
  const locale = useLocale();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sent, setSent] = useState(false);
  // Reviewed elsewhere meanwhile: the page is read again once the window closes.
  const stale = useRef(false);

  useEffect(() => {
    if (open && dialog.current !== null && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  useEffect(() => {
    if (sent) thanks.current?.focus();
  }, [sent]);

  async function send(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = (form.get("body") as string).trim();
    const displayName = (form.get("displayName") as string).trim();
    if (body.length < BODY_LEAST) {
      setProblem("short");
      return;
    }
    if (displayName === "") {
      setProblem("noName");
      return;
    }
    setSending(true);
    setProblem(null);
    const answer = await writeReview(path, locale, { productId, displayName, body });
    setSending(false);
    if (answer === "done") {
      dialog.current?.close();
      setSent(true);
      router.refresh();
      return;
    }
    if (answer === "already_reviewed") stale.current = true;
    setProblem(
      answer === "already_reviewed"
        ? "already"
        : answer === "body"
          ? "short"
          : answer === "display_name"
            ? "noName"
            : "failed",
    );
  }

  if (sent) {
    return (
      <p ref={thanks} tabIndex={-1} role="status" className="mt-2 text-[13.5px]">
        <span aria-hidden="true">✓ </span>
        {t("thanks")}
      </p>
    );
  }
  if (written) return <p className="mt-2 text-[13.5px]">{t("done")}</p>;

  const field = "block w-full border border-line bg-paper px-3 py-2.5 text-base";
  const hint = "mt-1 text-[12.5px] text-mute";
  const fieldProblem = (which: Problem) =>
    problem === which ? (
      <p id={`${id}-problem`} className="mt-1 text-[13px]">
        {t(which)}
      </p>
    ) : null;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setProblem(null);
          dialog.current?.showModal();
        }}
        className="mt-2 border-b border-current pb-px text-[13.5px]"
      >
        {t("write")}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        onClose={() => {
          if (stale.current) router.refresh();
        }}
        className="m-auto w-[calc(100%-36px)] max-w-[520px] bg-paper p-0 text-ink shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop:bg-[rgba(29,27,24,0.45)]"
      >
        <form
          noValidate
          onSubmit={(event) => {
            void send(event);
          }}
          className="px-6 py-[26px] text-[14.5px]"
        >
          <h2 id={`${id}-title`} className="font-serif text-[22px] leading-[1.2] font-normal">
            {t("title", { piece })}
          </h2>
          <label htmlFor={`${id}-body`} className="mt-4 mb-1 block text-[12.5px] text-mute">
            {t("body")}
          </label>
          <textarea
            id={`${id}-body`}
            name="body"
            maxLength={2_000}
            rows={5}
            aria-invalid={problem === "short"}
            aria-describedby={`${id}-body-hint${problem === "short" ? ` ${id}-problem` : ""}`}
            className={`${field} min-h-28 resize-y`}
          />
          <p id={`${id}-body-hint`} className={hint}>
            {t("bodyHint")}
          </p>
          {fieldProblem("short")}
          <label htmlFor={`${id}-name`} className="mt-4 mb-1 block text-[12.5px] text-mute">
            {t("name")}
          </label>
          <input
            id={`${id}-name`}
            name="displayName"
            defaultValue={name}
            maxLength={60}
            autoComplete="off"
            aria-invalid={problem === "noName"}
            aria-describedby={`${id}-name-hint${problem === "noName" ? ` ${id}-problem` : ""}`}
            className={field}
          />
          <p id={`${id}-name-hint`} className={hint}>
            {t("nameHint")}
          </p>
          {fieldProblem("noName")}
          <p className="mt-4">{t("note")}</p>
          {(problem === "already" || problem === "failed") && (
            <p role="alert" className="mt-3.5 border border-ink px-4 py-3">
              {t(problem)}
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
              {t("cancel")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

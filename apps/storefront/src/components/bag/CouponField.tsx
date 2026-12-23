"use client";
// The shopper's one code (feature 003, US5, FR-029–FR-031, FR-048; docs/homepage-design.md "Codes
// and offers", option B): a field always open at the top of the bag's summary and of checkout's
// "Your order". Once applied it shows "SHOWROOM10 applied" with Remove. A refused code says why
// under the field, the bag left as it was; a code a later check took off says so once. An offer's
// code stays applied until the offer's conditions hold (pick A, data-model.md D27), with a calm
// note until then. The page sends the changes, after its earlier ones, and shows the bag they
// answer. Focus follows a change the shopper made: to "applied", read out, or back to the field.
import { useLocale, useTranslations } from "next-intl";
import { type SyntheticEvent, useEffect, useId, useRef, useState } from "react";
import { fieldLine } from "@/components/booking/fields";
import type { BagAnswer } from "@/lib/bag/client";
import type { BagView } from "@/lib/bag/schema";
import { formatPrice } from "@/lib/format/price";

interface Props {
  bag: Pick<BagView, "code" | "codeRemoved" | "coupon" | "delivery">;
  onApply: (code: string) => Promise<BagAnswer>;
  onRemove: () => Promise<BagAnswer>;
}

/** Why a code was refused, as the backend says it, or "empty" before anything is sent. */
interface Refusal {
  error: string;
  minOrder?: number | undefined;
}

const REFUSALS = [
  "empty",
  "unknown",
  "ended",
  "used_up",
  "below_minimum",
  "too_many_tries",
] as const;
const isRefusal = (error: string): error is (typeof REFUSALS)[number] =>
  (REFUSALS as readonly string[]).includes(error);
/** Refusals that say nothing is wrong with the code typed. */
const NOT_THE_CODE = ["try_again", "too_many_tries"];

export function CouponField({ bag, onApply, onRemove }: Props) {
  const t = useTranslations("bag");
  const locale = useLocale();
  const id = useId();
  const [typed, setTyped] = useState("");
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const appliedLine = useRef<HTMLSpanElement>(null);
  // Where focus goes once the bag shows the shopper's change.
  const focusNext = useRef<"applied" | "field" | null>(null);
  const amount = (pounds: number | null | undefined) => formatPrice(pounds ?? 0, locale);

  useEffect(() => {
    const target = bag.code === null ? "field" : "applied";
    if (focusNext.current !== target) return;
    focusNext.current = null;
    (target === "field" ? input : appliedLine).current?.focus();
  }, [bag.code]);

  const refusalText = ({ error, minOrder }: Refusal) =>
    isRefusal(error)
      ? t(`codes.${error}`, { amount: amount(minOrder) })
      : error === "try_again"
        ? t("errors.tryAgain")
        : t("codes.unknown");

  const apply = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (typed.trim() === "") {
      setRefusal({ error: "empty" });
      return;
    }
    setBusy(true);
    focusNext.current = "applied";
    const answer = await onApply(typed);
    setBusy(false);
    if ("bag" in answer) {
      setTyped("");
      setRefusal(null);
    } else {
      focusNext.current = null;
      setRefusal(answer);
    }
  };

  const remove = async () => {
    setBusy(true);
    focusNext.current = "field";
    const answer = await onRemove();
    setBusy(false);
    if ("bag" in answer) {
      setRefusal(null);
    } else {
      focusNext.current = null;
      setRefusal(answer);
    }
  };

  const removed = bag.codeRemoved;
  // A code that is not a coupon is an offer's; while it waives nothing and delivery is not free
  // anyway, it waits.
  const free = (bag.delivery?.waivedBy ?? null) !== null || bag.delivery?.fee === 0;
  const waiting = bag.coupon === null && !free ? bag.code : null;
  const message =
    refusal !== null
      ? refusalText(refusal)
      : removed !== null
        ? t(`codeRemoved.${removed.reason}`, {
            code: removed.code,
            amount: amount(removed.minOrder),
          })
        : waiting !== null
          ? t("codeWaiting", { code: waiting })
          : null;
  const messageId = `${id}-message`;

  return (
    <div className="mb-[18px]">
      {bag.code === null ? (
        <form onSubmit={(event) => void apply(event)} noValidate>
          <label htmlFor={`${id}-code`} className="mb-1 block text-[12.5px]">
            {t("code")}
          </label>
          <div className="flex items-end gap-3">
            <input
              ref={input}
              id={`${id}-code`}
              name="code"
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
              placeholder={t("codePlaceholder")}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={100}
              dir="ltr"
              aria-invalid={refusal !== null && !NOT_THE_CODE.includes(refusal.error)}
              aria-describedby={message === null ? undefined : messageId}
              className={`${fieldLine} min-w-0 flex-1 tracking-[.04em] placeholder:tracking-normal rtl:text-end`}
            />
            <button
              type="submit"
              disabled={busy}
              aria-busy={busy}
              className="shrink-0 border border-ink px-[18px] py-2.5 text-[13px] tracking-[.1em] uppercase disabled:opacity-70 rtl:text-[14px] rtl:tracking-normal"
            >
              {busy ? t("applying") : t("apply")}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 text-[14px]">
          <span ref={appliedLine} tabIndex={-1} className="outline-none">
            {t.rich("applied", {
              code: bag.code,
              c: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
            })}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void remove()}
            aria-label={t("removeCode", { code: bag.code })}
            className="border-b border-current pb-px disabled:opacity-70"
          >
            {t("remove")}
          </button>
        </div>
      )}
      <p id={messageId} role="status" className="mt-2 text-[13.5px] empty:hidden">
        {message !== null && refusal !== null && (
          <span
            aria-hidden="true"
            className="me-2 inline-block size-[7px] rounded-full bg-[#9a3b2b] align-[1px]"
          />
        )}
        {message}
      </p>
    </div>
  );
}

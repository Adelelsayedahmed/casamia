"use client";
// "Ask to return" (feature 005, FR-034 to FR-036; docs/decisions.md "Phase 6 of feature 005"): the
// pieces that can still go back, each ticked with how many and why, how they come back, and beside them
// what the customer gets back, which the shop works out again with every change. Only what the page
// showed can be sent: a refund that changed since comes back with its new amount, to be sent again.
// Sent, the order's page opens at its returns.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type SyntheticEvent, useEffect, useId, useRef, useState } from "react";
import { choiceText } from "@/components/bag/lineText";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import { askReturn, quoteReturn } from "@/lib/checkout/client";
import {
  BACK_BY,
  type BackBy,
  MOST_EXPLAINED,
  type ReturnReason,
} from "@/lib/checkout/return-choices";
import type { OrderLine, QuoteBody, ReturnOffer, ReturnQuote } from "@/lib/checkout/schema";
import { formatPrice } from "@/lib/format/price";
import { localHref } from "@/lib/routes";
import { readableNote } from "@/lib/typed";
import { AmountRow } from "./OrderReturns";

interface Props {
  offer: ReturnOffer;
  /** The order's pieces. */
  lines: OrderLine[];
  /** Something is still to pay on the order: a refund comes off it first. */
  owes: boolean;
  /** The storefront's route for this order's returns; its quote is under it. */
  path: string;
  /** The order's page. */
  back: string;
}

interface Picked {
  quantity: number;
  reason: ReturnReason | "";
}

type Problem = "wait" | "changed" | "gone" | "failed";

const heading = "font-serif text-[27px] leading-[1.15] font-normal";
const field = "block border border-line bg-paper px-3 py-2.5 text-base";
const label = "mb-1 block text-[12.5px] text-mute";

export function ReturnForm({ offer, lines, owes, path, back }: Props) {
  const t = useTranslations("order.return");
  const returns = useTranslations("order.returns");
  const bag = useTranslations("bag");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [picked, setPicked] = useState<Record<string, Picked | null>>({});
  const [backBy, setBackBy] = useState<BackBy>("collected");
  /** The shop's answer to these pieces; its quote is null when it couldn't say. */
  const [answer, setAnswer] = useState<{ to: string; quote: ReturnQuote | null } | null>(null);
  const [tries, setTries] = useState(0);
  /** Sent with something missing: what is missing is said until it is filled. */
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sending, setSending] = useState(false);

  // Read again after a refusal, the page may offer less than was picked before.
  const pieces = offer.lines.flatMap(({ lineId, quantityLeft, reasons }) => {
    const line = lines.find((one) => one.id === lineId) as OrderLine;
    const was = picked[lineId] ?? null;
    const now: Picked | null =
      was === null
        ? null
        : {
            quantity: Math.min(was.quantity, quantityLeft),
            reason: was.reason !== "" && reasons.includes(was.reason) ? was.reason : "",
          };
    return { line, quantityLeft, reasons, picked: now };
  });
  const items = pieces.flatMap(({ line, picked: now }) =>
    now === null ? [] : { lineId: line.id, ...now },
  );
  const ready = items.length > 0 && items.every(({ reason }) => reason !== "");
  const asked = JSON.stringify({ items, backBy });
  const quote = ready && answer?.to === asked ? answer.quote : undefined;

  useEffect(() => {
    if (!ready) return;
    let stale = false;
    void quoteReturn(path, locale, JSON.parse(asked) as QuoteBody).then((said) => {
      if (!stale) setAnswer({ to: asked, quote: "error" in said ? null : said });
    });
    return () => {
      stale = true;
    };
  }, [ready, asked, path, locale, tries]);

  const pick = (lineId: string, next: Picked | null) => {
    setProblem(null);
    setPicked((before) => ({ ...before, [lineId]: next }));
  };

  async function send(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    if (sending) return;
    const explanation = new FormData(event.currentTarget).get("explanation") as string;
    if (!ready) {
      setChecked(true);
      const missing =
        items.length === 0 ? "input[type=checkbox]" : "select[data-reason][data-empty]";
      form.current?.querySelector<HTMLElement>(missing)?.focus();
      return;
    }
    if (quote === undefined || quote === null) {
      setProblem("wait");
      return;
    }
    setSending(true);
    setProblem(null);
    const said = await askReturn(path, locale, {
      ...(JSON.parse(asked) as QuoteBody),
      explanation: readableNote(explanation),
      expectedRefund: quote.offered,
    });
    if (said === "done") {
      router.push(`${localHref(back, locale)}#returns`);
      return;
    }
    setSending(false);
    if (said === "try_again") setProblem("failed");
    else if (said === "gone") {
      setProblem("gone");
      router.refresh();
    } else {
      setAnswer({ to: asked, quote: said });
      setProblem("changed");
    }
  }

  const price = (amount: number) => formatPrice(amount, locale);
  const wrong = items.some(({ reason }) => reason === "faulty" || reason === "wrong_piece");
  const collectedNote = wrong
    ? t("tripOnUs")
    : offer.tripFee === 0
      ? t("free")
      : t("tripCosts", { fee: price(offer.tripFee) });
  const noPieces = checked && items.length === 0;

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        void send(event);
      }}
      className="mt-[34px] grid items-start gap-9 desktop:grid-cols-[minmax(0,1fr)_420px] desktop:gap-20"
    >
      <div>
        <fieldset
          aria-describedby={noPieces ? `${id}-pieces` : undefined}
          className="m-0 min-w-0 border-0 p-0"
        >
          <legend className="p-0">
            <h2 className={heading}>{t("pieces")}</h2>
          </legend>
          {noPieces && (
            <p id={`${id}-pieces`} className="mt-2 text-[13px]">
              {t("noPieces")}
            </p>
          )}
          <ul>
            {pieces.map(({ line, quantityLeft, reasons, picked: now }) => {
              const choice = choiceText(line, (size) =>
                bag("customSize", { size: bag("cm", { size }) }),
              );
              const note = reasons.includes("changed_mind")
                ? now?.reason === "changed_mind"
                  ? t("unused")
                  : null
                : line.madeToOrder
                  ? t("madeForYou")
                  : t("late");
              const noReason = checked && now?.reason === "";
              return (
                <li key={line.id} className="border-b border-line py-[18px]">
                  <label className="grid cursor-pointer grid-cols-[18px_72px_minmax(0,1fr)] items-start gap-3.5">
                    <input
                      type="checkbox"
                      checked={now !== null}
                      onChange={(event) => {
                        pick(line.id, event.target.checked ? { quantity: 1, reason: "" } : null);
                      }}
                      className="mt-[3px] size-[18px] accent-ink"
                    />
                    <PieceTile src={line.thumbnail} alt="" sizes="72px" className="aspect-square" />
                    <span className="text-[13px] [overflow-wrap:anywhere]">
                      <span className="block font-serif text-[19px] leading-[1.15]">
                        {line.title}
                      </span>
                      {choice !== "" && <span className="mt-0.5 block">{choice}</span>}
                    </span>
                  </label>
                  <div className="ms-8 text-[13px]">
                    {note !== null && <p className="mt-2">{note}</p>}
                    {now !== null && (
                      <div className="mt-3 flex flex-wrap items-start gap-x-4 gap-y-3">
                        {quantityLeft > 1 && (
                          <div>
                            <label htmlFor={`${id}-${line.id}-count`} className={label}>
                              {t("quantity")}
                            </label>
                            <select
                              id={`${id}-${line.id}-count`}
                              value={now.quantity}
                              onChange={(event) => {
                                pick(line.id, { ...now, quantity: Number(event.target.value) });
                              }}
                              className={field}
                            >
                              {Array.from({ length: quantityLeft }, (_, at) => (
                                <option key={at}>{at + 1}</option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className="min-w-0">
                          <label htmlFor={`${id}-${line.id}-why`} className={label}>
                            {t("reason")}
                          </label>
                          <select
                            id={`${id}-${line.id}-why`}
                            data-reason
                            data-empty={now.reason === "" ? "" : undefined}
                            value={now.reason}
                            aria-invalid={noReason}
                            aria-describedby={noReason ? `${id}-${line.id}-missing` : undefined}
                            onChange={(event) => {
                              pick(line.id, {
                                ...now,
                                reason: event.target.value as Picked["reason"],
                              });
                            }}
                            className={`${field} max-w-full`}
                          >
                            <option value="" disabled>
                              {t("pickReason")}
                            </option>
                            {reasons.map((reason) => (
                              <option key={reason} value={reason}>
                                {returns(`reasons.${reason}`)}
                              </option>
                            ))}
                          </select>
                          {noReason && (
                            <p id={`${id}-${line.id}-missing`} className="mt-1">
                              {t("noReason")}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </fieldset>
        <fieldset className="m-0 mt-[34px] min-w-0 border-0 p-0">
          <legend className="p-0">
            <h2 className={heading}>{t("backBy")}</h2>
          </legend>
          {BACK_BY.map((way) => (
            <label
              key={way}
              className={`mt-3.5 flex cursor-pointer items-start gap-3.5 border p-[18px] ${backBy === way ? "border-ink" : "border-line"}`}
            >
              <input
                type="radio"
                name="backBy"
                value={way}
                checked={backBy === way}
                onChange={() => {
                  setProblem(null);
                  setBackBy(way);
                }}
                className="mt-[3px] size-[18px] flex-none accent-ink"
              />
              <span>
                <span className="block font-medium">{t(way)}</span>
                <span className="mt-1 block text-[14px]">
                  {way === "collected" ? collectedNote : t("free")}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <label htmlFor={`${id}-explanation`} className="mt-[34px] mb-1 block text-[14.5px]">
          {t("explanation")}
        </label>
        <textarea
          id={`${id}-explanation`}
          name="explanation"
          maxLength={MOST_EXPLAINED}
          rows={4}
          aria-describedby={`${id}-explanation-hint`}
          className={`${field} min-h-24 w-full resize-y`}
        />
        <p id={`${id}-explanation-hint`} className="mt-1 text-[12.5px] text-mute">
          {t("explanationHint")}
        </p>
      </div>
      <aside className="bg-paper2 px-5 py-[26px] text-[14.5px] desktop:sticky desktop:top-[150px] desktop:px-[34px] desktop:pt-[34px] desktop:pb-[30px]">
        <h2 className={`${heading} mb-3`}>{t("summary")}</h2>
        <div aria-live="polite">
          {!ready ? (
            <p>{t("empty")}</p>
          ) : quote === undefined ? (
            <p>{t("working")}</p>
          ) : quote === null ? (
            <p>
              {t("noAmount")}{" "}
              <button
                type="button"
                onClick={() => {
                  setAnswer(null);
                  setTries((n) => n + 1);
                }}
                className="border-b border-current pb-px"
              >
                {t("tryAgain")}
              </button>
            </p>
          ) : (
            <>
              <dl>
                <AmountRow label={t("paidFor")}>{price(quote.pieces)}</AmountRow>
                {quote.tripFee > 0 && (
                  <AmountRow label={returns("trip")}>
                    <bdi>− {price(quote.tripFee)}</bdi>
                  </AmountRow>
                )}
                {quote.delivery > 0 && (
                  <AmountRow label={t("delivery")}>{price(quote.delivery)}</AmountRow>
                )}
                <AmountRow label={returns("getBack")} total>
                  {price(quote.offered)}
                </AmountRow>
              </dl>
              {(quote.offered > 0 || quote.tripFee > 0) && (
                <p className="mt-2 text-[13.5px]">
                  {quote.offered === 0 ? t("nothing") : returns("when")}
                  {quote.offered > 0 && owes && ` ${t("owed")}`}
                </p>
              )}
            </>
          )}
        </div>
        {problem !== null && (
          <p role="alert" className="mt-4 border border-ink px-4 py-3">
            {t(problem)}
          </p>
        )}
        <button
          type="submit"
          aria-disabled={sending}
          className="mt-5 w-full bg-ink px-6 py-4 text-[13px] tracking-[.12em] text-paper uppercase aria-disabled:opacity-70 rtl:text-[15px] rtl:tracking-normal"
        >
          {t("send")}
        </button>
        <p className="mt-4">
          <Link href={back} className="border-b border-current pb-px text-[14px]">
            {t("back")}
          </Link>
        </p>
      </aside>
    </form>
  );
}

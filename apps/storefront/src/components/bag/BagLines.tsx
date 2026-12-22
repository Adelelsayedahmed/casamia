"use client";
// The bag's pieces (feature 003, FR-002 to FR-008; docs/homepage-design.md "The bag"): each on the
// shop's tile with its name, choice or custom measurements, when it will be ready, − n + and Remove,
// and the line total. A changed price is said under the piece. A piece that can no longer be ordered
// stays, faded, its price struck through, with what happened and Remove; a custom size no longer
// allowed offers WhatsApp, as the product page does. The number counts every press at once and can
// be typed; until the shop has answered, a thin line runs along the − n + box (Adel, 20 Dec 2026,
// option C, then the usual way of shops: quick presses, a number to type). A typed 0 removes the
// piece (FR-004); 100 or more is refused with the page's message and the number stays as it was,
// never cut to fewer digits. A typed 0 removes the
// piece (FR-004); 100 or more is refused with the page's message and the number stays as it was,
// never cut to fewer digits.
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import type { BagLine } from "@/lib/bag/schema";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { western } from "@casamia/phone";
import { whatsAppHref } from "@/lib/whatsapp";
import { choiceText } from "./lineText";
import { useQuantity } from "./useQuantity";

interface Props {
  lines: BagLine[];
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
  /** Saves a line's quantity, 0 removing it; resolves once the shop has answered. */
  onQuantity: (lineId: string, quantity: number) => Promise<void>;
  /** A typed number above 99: the page says so ("quantity"). */
  onProblem: (code: string) => void;
}

const NOTE = "mt-2.5 text-[13.5px] leading-normal font-medium";
const STEP = "h-10 w-[38px] text-[17px] disabled:text-mute";

function Line({ line, whatsApp, onQuantity, onProblem }: Omit<Props, "lines"> & { line: BagLine }) {
  const t = useTranslations("bag");
  const locale = useLocale();
  const choice = choiceText(line, (size) => t("customSize", { size: t("cm", { size }) }));
  const out = line.unavailable !== null;
  const { shown, waiting, step, saveNow } = useQuantity(line.quantity, (quantity) =>
    onQuantity(line.id, quantity),
  );
  // What is being typed, until Enter or leaving the box: digits only, Arabic ones as Western. An
  // empty box goes back to the number.
  const [typing, setTyping] = useState<string | null>(null);
  const typed = () => {
    if (typing === null) return;
    setTyping(null);
    if (typing === "") return;
    const quantity = Number(typing);
    if (quantity > 99) onProblem("quantity");
    else if (quantity !== shown) saveNow(quantity);
  };
  const name = { name: line.title };
  const total = formatPrice(line.lineTotal, locale);

  return (
    <li
      aria-busy={waiting}
      className="grid grid-cols-[104px_minmax(0,1fr)] gap-4 border-b border-line py-[22px] desktop:grid-cols-[160px_minmax(0,1fr)] desktop:gap-[30px] desktop:py-[30px]"
    >
      <PieceTile
        src={line.thumbnail}
        alt=""
        sizes="(min-width: 1001px) 160px, 104px"
        className={`aspect-square ${out ? "opacity-45" : ""}`}
      />
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-[21px] leading-[1.15] desktop:text-[26px] desktop:leading-[1.1]">
            {line.unavailable === "hidden" ? (
              line.title
            ) : (
              <Link href={paths.product(line.handle)}>{line.title}</Link>
            )}
          </h2>
          <p className="text-end text-[14px] whitespace-nowrap desktop:text-[15px]">
            {out ? (
              <s className="text-mute">{total}</s>
            ) : (
              <span className="font-medium">{total}</span>
            )}
            {!out && line.quantity > 1 && (
              <span className="mt-1 block text-[13px] text-mute">
                {t("each", { price: formatPrice(line.unitPrice, locale) })}
              </span>
            )}
          </p>
        </div>
        {choice !== "" && <p className="mt-1 text-[13.5px] text-mute desktop:mt-1.5">{choice}</p>}
        {line.unavailable === null ? (
          <>
            <p className="mt-1.5 text-[13.5px] text-mute">
              {line.leadTimeWeeks === null ? t("ready") : t("made", { weeks: line.leadTimeWeeks })}
            </p>
            {line.priceChanged !== null && (
              <p className={NOTE}>
                {t("changed", { price: formatPrice(line.priceChanged.from, locale) })}
              </p>
            )}
          </>
        ) : line.unavailable === "size_not_allowed" ? (
          <p className={NOTE}>
            {t("sizeNotAllowed")}{" "}
            {whatsApp !== "" && (
              <a
                href={whatsAppHref(whatsApp, t("whatsAppText", { name: line.title, size: choice }))}
                target="_blank"
                rel="noopener"
                className="border-b border-current font-normal"
              >
                {t("ask")}
              </a>
            )}
          </p>
        ) : (
          <p className={NOTE}>{t(line.unavailable === "sold_out" ? "soldOut" : "hidden")}</p>
        )}
        <div className="mt-4 flex items-center gap-[18px] desktop:gap-[22px]">
          {!out && (
            <div
              role="group"
              aria-label={t("quantity", name)}
              className="relative inline-flex h-10 items-center overflow-hidden border border-line"
            >
              <button
                type="button"
                aria-label={t("less", name)}
                disabled={shown <= 1}
                onClick={() => {
                  step(-1);
                }}
                className={STEP}
              >
                −
              </button>
              <input
                inputMode="numeric"
                autoComplete="off"
                aria-label={t("quantity", name)}
                value={typing ?? String(shown)}
                onChange={(event) => {
                  setTyping(western(event.target.value).replace(/\D/g, ""));
                }}
                onBlur={typed}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                className="h-full w-[34px] bg-transparent text-center text-[16px] desktop:text-[14px]"
              />
              <span aria-live="polite" className="sr-only">
                {shown}
              </span>
              <button
                type="button"
                aria-label={t("more", name)}
                disabled={shown >= 99}
                onClick={() => {
                  step(1);
                }}
                className={STEP}
              >
                +
              </button>
              {waiting && (
                <span aria-hidden="true" className="bag-wait absolute inset-x-0 bottom-0 h-0.5" />
              )}
            </div>
          )}
          <button
            type="button"
            aria-label={t("removeOne", name)}
            onClick={() => {
              saveNow(0);
            }}
            className="border-b border-current pb-0.5 text-[13.5px]"
          >
            {t("remove")}
          </button>
        </div>
      </div>
    </li>
  );
}

export function BagLines({ lines, ...rest }: Props) {
  return (
    <ul className="border-t border-line">
      {lines.map((line) => (
        <Line key={line.id} line={line} {...rest} />
      ))}
    </ul>
  );
}

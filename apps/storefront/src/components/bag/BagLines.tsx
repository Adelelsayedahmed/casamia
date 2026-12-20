"use client";
// The bag's pieces (feature 003, FR-002 to FR-008; docs/homepage-design.md "The bag"): each on the
// shop's tile with its name, choice or custom measurements, when it will be ready, − n + and Remove,
// and the line total. A changed price is said under the piece. A piece that can no longer be ordered
// stays, faded, its price struck through, with what happened and Remove; a custom size no longer
// allowed offers WhatsApp, as the product page does. While the shop answers a change, its controls
// wait and a thin line runs along the − n + box (Adel, 20 Dec 2026, option C).
import { useLocale, useTranslations } from "next-intl";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import type { BagLine } from "@/lib/bag/schema";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import { whatsAppHref } from "@/lib/whatsapp";
import { choiceText } from "./lineText";

interface Props {
  lines: BagLine[];
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
  /** The line being changed, whose controls wait for the answer. */
  busy: string | null;
  onQuantity: (lineId: string, quantity: number) => void;
}

const NOTE = "mt-2.5 text-[13.5px] leading-normal font-medium";
const STEP = "h-10 w-[38px] text-[17px] disabled:text-mute";

function Line({ line, whatsApp, busy, onQuantity }: Omit<Props, "lines"> & { line: BagLine }) {
  const t = useTranslations("bag");
  const locale = useLocale();
  const choice = choiceText(line, (size) => t("customSize", { size: t("cm", { size }) }));
  const out = line.unavailable !== null;
  const waiting = busy === line.id;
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
                disabled={waiting || line.quantity <= 1}
                onClick={() => {
                  onQuantity(line.id, line.quantity - 1);
                }}
                className={STEP}
              >
                −
              </button>
              <output aria-live="polite" className="w-[30px] text-center text-[14px]">
                {line.quantity}
              </output>
              <button
                type="button"
                aria-label={t("more", name)}
                disabled={waiting || line.quantity >= 99}
                onClick={() => {
                  onQuantity(line.id, line.quantity + 1);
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
            disabled={waiting}
            onClick={() => {
              onQuantity(line.id, 0);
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

// The sliders of a custom size (Adel, 15 and 17 Dec 2026; FR-020, FR-022): one per side, in 1 cm
// steps between the rule's limits, with no typed box. Each is a native range input, so the arrow
// keys, touch and right to left work as the browser does them, with its size read out as "160 cm".
// At its smallest or biggest size a line offers WhatsApp for other sizes.
import { useTranslations } from "next-intl";
import type { CustomSize, Limits, Side, SizeRule } from "@/lib/catalog/custom-size";
import { sidesOf } from "@/lib/catalog/custom-size";

interface Props {
  rule: SizeRule;
  size: CustomSize;
  onChange: (size: CustomSize) => void;
  /** The side the customer is on. */
  onSide: (side: Side) => void;
  /** WhatsApp with this product and size written; null hides the line. */
  whatsApp: string | null;
}

/** A sofa's width is its depth: named so, nobody takes it for the length. */
const nameOf = (rule: SizeRule, side: Side) =>
  side === "lengthCm"
    ? "length"
    : side === "heightCm"
      ? "height"
      : rule.heightCm === null
        ? "width"
        : "depth";

export function Sliders({ rule, size, onChange, onSide, whatsApp }: Props) {
  const t = useTranslations("product");
  return sidesOf(rule).map((side) => {
    const { min, max } = rule[side] as Limits;
    const value = size[side] as number;
    const name = t(nameOf(rule, side));
    const shown = t("cm", { size: String(value) });
    const filled = (Math.min(max, Math.max(min, value)) - min) / (max - min || 1);
    return (
      <div key={side} className="pt-2.5 pb-1 text-sm">
        <div className="flex items-baseline justify-between">
          <span aria-hidden="true">{name}</span>
          <span aria-hidden="true" className="text-base">
            {shown}
          </span>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-label={name}
          aria-valuetext={shown}
          onFocus={() => {
            onSide(side);
          }}
          onChange={(event) => {
            onSide(side);
            onChange({ ...size, [side]: Number(event.target.value) });
          }}
          className="size-slider"
          style={{ "--filled": `${String(filled * 100)}%` } as React.CSSProperties}
        />
        <div aria-hidden="true" className="flex justify-between text-xs text-mute">
          <span>{min}</span>
          <span>{max}</span>
        </div>
        {whatsApp !== null && (value <= min || value >= max) && (
          <p className="mt-2.5 text-[13.5px]">
            {t("needAnother")}{" "}
            <a
              href={whatsApp}
              target="_blank"
              rel="noopener"
              className="border-b border-current pb-px whitespace-nowrap"
            >
              {t("askUs")}
            </a>
          </p>
        )}
      </div>
    );
  });
}

// What a bag line says about its piece (feature 003, docs/homepage-design.md "The bag"): its choice,
// or a custom size's measurements with the choice's other options, and how sizes are written.
import type { BagLine } from "@/lib/bag/schema";
import { sizeText } from "@/components/product/Dimensions";

/**
 * The measurements as the product page writes them: a sofa length × depth × height, a mattress
 * (no height) width × length.
 */
export const customSizeText = (size: NonNullable<BagLine["customSize"]>): string =>
  sizeText(
    size.heightCm === null
      ? [size.widthCm, size.lengthCm]
      : [size.lengthCm, size.widthCm, size.heightCm],
  );

/** When a piece is ready: now from stock; else made to order, in about how many weeks when known. */
export function readyText(
  { madeToOrder, leadTimeWeeks }: Pick<BagLine, "madeToOrder" | "leadTimeWeeks">,
  t: (key: "ready" | "made" | "madeToOrder", values?: { weeks: number }) => string,
): string {
  if (!madeToOrder) return t("ready");
  return leadTimeWeeks === null ? t("madeToOrder") : t("made", { weeks: leadTimeWeeks });
}

/** "220 cm · Linen", or "Custom size 242 × 100 × 85 cm · Velvet"; `custom` words the size. */
export function choiceText(
  line: Pick<BagLine, "customSize" | "options">,
  custom: (size: string) => string,
): string {
  const size = line.customSize === null ? [] : [custom(customSizeText(line.customSize))];
  return [...size, ...line.options.map((option) => option.value)].join(" · ");
}

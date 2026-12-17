// A choice's size (FR-034): length × width × height in cm, as the owner typed them (220.5 stays
// 220.5), with Western digits in both languages. In Arabic the numbers read right to left, length
// first, as the size names the owner types do ("120 × 200 سم").
import { useTranslations } from "next-intl";

/** The numbers alone: "220.5 × 95 × 80". */
export const sizeText = (sides: number[]) => sides.join(" × ");

export function Dimensions({ size }: { size: number[] }) {
  const t = useTranslations("product");
  return t("cm", { size: sizeText(size) });
}

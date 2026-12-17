// A choice's size (FR-034): length × width × height in cm, as the owner typed them (220.5 stays
// 220.5), with Western digits in both languages. The numbers are isolated as left to right, so
// Arabic keeps them in the same order as English (length first), not reversed.
import { useTranslations } from "next-intl";

export function Dimensions({ size }: { size: [number, number, number] }) {
  const t = useTranslations("product");
  return t("cm", { size: `\u2066${size.join(" × ")}\u2069` });
}

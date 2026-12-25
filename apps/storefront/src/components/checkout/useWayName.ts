// The name of a way to pay online (feature 004): "Card" and "Mobile wallet" in the page's language;
// the others are names of their own, written the same in both languages (docs/homepage-design.md
// "Paying online", question 1 A).
import { useTranslations } from "next-intl";
import type { OnlineWay } from "@/lib/bag/schema";

const OWN_NAMES: Partial<Record<OnlineWay, string>> = {
  apple_pay: "Apple Pay",
  valu: "valU",
  souhoola: "souhoola",
  seven: "seven",
};

/** A way's name, as the page shows it. */
export function useWayName(): (way: OnlineWay) => string {
  const t = useTranslations("payWays");
  return (way) => OWN_NAMES[way] ?? t(way === "card" ? "card" : "wallet");
}

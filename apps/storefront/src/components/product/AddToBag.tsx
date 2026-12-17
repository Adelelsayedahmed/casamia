// The place for "Add to bag" (FR-036): a dark full-width button that leads to the coming-soon page
// until feature 003 makes the bag work.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";

const BUTTON =
  "mt-[30px] block bg-ink py-[18px] text-center text-[13px] tracking-[.14em] text-paper uppercase";

export function AddToBag() {
  const t = useTranslations("product");
  return (
    <Link href={paths.bag} className={BUTTON}>
      {t("bag")}
    </Link>
  );
}

/** In its place for a size beyond the limits (FR-019): WhatsApp, with the product and size written. */
export function AskOnWhatsApp({ href }: { href: string }) {
  const t = useTranslations("product");
  return (
    <a href={href} target="_blank" rel="noopener" className={BUTTON}>
      {t("askOnWhatsApp")}
    </a>
  );
}

// The place for "Add to bag" (FR-036): a dark full-width button that leads to the coming-soon page
// until feature 003 makes the bag work.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";

export function AddToBag() {
  const t = useTranslations("product");
  return (
    <Link
      href={paths.bag}
      className="mt-[30px] block bg-ink py-[18px] text-center text-[13px] tracking-[.14em] text-paper uppercase"
    >
      {t("bag")}
    </Link>
  );
}

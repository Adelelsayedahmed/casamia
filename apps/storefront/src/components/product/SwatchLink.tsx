// "Order fabric samples" (FR-007, D16): under the fabrics, to the fabric swatches product, while it
// is published.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";

/** The fabric swatches product's address (data-model D16). */
export const SWATCHES = "fabric-swatches";

export function SwatchLink() {
  const t = useTranslations("product");
  return (
    <Link
      href={paths.product(SWATCHES)}
      className="mt-3.5 inline-block border-b border-current pb-0.5 text-[13.5px]"
    >
      {t("samples")}
    </Link>
  );
}

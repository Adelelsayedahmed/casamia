// How a piece is delivered (FR-034, data-model D7): by Casamia's team, who install it, or by
// courier.
import { useTranslations } from "next-intl";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";

export function Delivery({ deliveryClass }: { deliveryClass: CatalogueProduct["deliveryClass"] }) {
  const t = useTranslations("product");
  return t(deliveryClass);
}

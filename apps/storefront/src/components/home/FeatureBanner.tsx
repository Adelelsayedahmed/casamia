// The Mattresses banner (FR-030; Adel kept it after Rooms, full width, 6 Dec 2026), all from the
// category the admin marks for it (content-model.md): its photo, its caption as the line (or its
// name), and "Shop {name}", with the name as the admin wrote it (Adel, 11 Dec 2026).
import { useTranslations } from "next-intl";
import type { NavCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";
import { PhotoBanner } from "./PhotoBanner";

interface Props {
  category: NavCategory;
}

export function FeatureBanner({ category }: Props) {
  const t = useTranslations("home");
  const { handle, name, caption, imageUrl, imageAlt } = category;
  return (
    <PhotoBanner
      section="mattress_banner"
      id={`banner-${handle}`}
      line={caption ?? name}
      photo={{ url: imageUrl, alt: imageAlt }}
      link={{ label: t("shopCategory", { name }), href: paths.category(handle) }}
    />
  );
}

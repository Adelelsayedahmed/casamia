// The looks a product is in, on its page under the details (FR-042; Adel, 17 Dec 2026): "Shop the
// look" with the first look's name and the way to all of them, then each look's photo with its pins;
// a further look has its name above it. A product in none has no section.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import type { Look as ShopLook } from "@/lib/catalog/looks";
import { paths } from "@/lib/routes";
import { Look } from "./Look";
import { toLookView } from "./view";

export function ProductLooks({ looks }: { looks: ShopLook[] }) {
  const t = useTranslations("looks");
  const [first, ...others] = looks;
  if (first === undefined) return null;
  const name = "text-[13.5px] text-mute large:text-[15px]";
  const row =
    "mx-auto max-w-content px-gutter-mobile pb-[18px] desktop:px-gutter desktop:pb-[26px]";
  return (
    <section aria-labelledby="looks-title" className="pt-16 desktop:pt-[110px]">
      <div className={`flex flex-wrap items-baseline justify-between gap-x-5 gap-y-2 ${row}`}>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
          <h2
            id="looks-title"
            className="font-serif text-[30px] leading-none font-light desktop:text-[38px] large:text-[44px]"
          >
            {t("title")}
          </h2>
          <span className={name}>{first.name}</span>
        </div>
        <Link
          href={paths.looks}
          className="border-b border-current pb-0.5 text-[13.5px] large:text-[15px]"
        >
          {t("all")}
        </Link>
      </div>
      <Look look={toLookView(first)} />
      {others.map((look) => (
        <div key={look.id} className="pt-12 desktop:pt-[72px]">
          <h3 className={`${row} ${name}`}>{look.name}</h3>
          <Look look={toLookView(look)} />
        </div>
      ))}
    </section>
  );
}

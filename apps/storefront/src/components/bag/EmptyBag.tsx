// The empty bag (feature 003, US1 scenario 8): the title, a line and a link to the shop. When the
// shop cannot be reached, the same place says so, with a link that tries again.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";

export function EmptyBag({ unavailable = false }: { unavailable?: boolean }) {
  const t = useTranslations("bag");
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-16 pb-[120px] text-center desktop:px-gutter desktop:pt-[120px] desktop:pb-[200px]">
      <h1 className="font-serif text-[40px] leading-none font-light desktop:text-[56px]">
        {t("title")}
      </h1>
      <p className="mt-[22px] text-base text-mute">{t(unavailable ? "unavailable" : "empty")}</p>
      <p className="mt-[26px]">
        <Link
          href={unavailable ? paths.bag : paths.shop}
          className="border-b border-current pb-0.5 text-[15px]"
        >
          {t(unavailable ? "tryAgain" : "shop")}
        </Link>
      </p>
    </div>
  );
}

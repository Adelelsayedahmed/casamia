// The CASAMIA wordmark, linking home.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";

export function Wordmark({ className = "" }: { className?: string }) {
  const t = useTranslations("header");
  return (
    <Link
      href={paths.home}
      aria-label={t("home")}
      className={`font-serif leading-none font-medium tracking-[.34em] ps-[.34em] text-[19px] desktop:text-[25px] desktop:tracking-[.42em] desktop:ps-[.42em] ${className}`}
    >
      CASAMIA
    </Link>
  );
}

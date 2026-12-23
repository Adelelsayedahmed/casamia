// The account when the shop cannot answer (feature 003): a line to try again in a moment.
import { useTranslations } from "next-intl";

export function Unavailable() {
  const t = useTranslations("account");
  return (
    <p className="mx-auto max-w-content px-gutter-mobile pt-16 pb-[120px] text-center text-base desktop:px-gutter desktop:pt-[120px]">
      {t("unavailable")}
    </p>
  );
}

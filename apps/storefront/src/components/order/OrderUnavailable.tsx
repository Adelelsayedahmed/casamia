// An order's page, or its "Ask to return", when the shop cannot answer: a line to try again in a
// moment.
import { useTranslations } from "next-intl";

export function OrderUnavailable() {
  const t = useTranslations("order");
  return (
    <p className="mx-auto max-w-content px-gutter-mobile pt-16 pb-[120px] text-center text-base desktop:px-gutter desktop:pt-[120px]">
      {t("unavailable")}
    </p>
  );
}

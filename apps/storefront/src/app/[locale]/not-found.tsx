// The branded 404 in the page's language (contracts/routes.md).
import { useTranslations } from "next-intl";
import { Message } from "@/components/layout/Message";

export default function NotFound() {
  const t = useTranslations("notFound");
  return <Message title={t("title")} text={t("text")} home={t("home")} />;
}

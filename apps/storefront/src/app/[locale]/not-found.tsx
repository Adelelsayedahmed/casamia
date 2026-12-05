import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/** The not-found page in the visitor's language, with links to both homepages (status 404). */
export default async function NotFound() {
  const t = await getTranslations("notFound");
  const locale = await getLocale();
  const other = locale === "ar" ? "en" : "ar";
  return (
    <main id="main" className="pmsg" data-section="not-found">
      <h1>{t("title")}</h1>
      <p>{t("text")}</p>
      <div className="links">
        <Link href="/" className="u">
          {t("home")}
        </Link>
        <Link href="/" locale={other} lang={other} hrefLang={other} className={`u lang-${other}`}>
          {t("other")}
        </Link>
      </div>
    </main>
  );
}

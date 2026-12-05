import { getTranslations } from "next-intl/server";
import { UnderlineLink } from "@/components/ui/UnderlineLink";
import { links } from "@/lib/planned-routes";

/** A quiet "coming soon" page in the homepage's grammar for pages later features build (FR-007). */
export async function ComingSoon() {
  const t = await getTranslations("comingSoon");
  return (
    <main id="main" className="pmsg" data-section="coming-soon">
      <h1>{t("title")}</h1>
      <p>{t("text")}</p>
      <div className="links">
        <UnderlineLink href={links.home}>{t("home")}</UnderlineLink>
      </div>
    </main>
  );
}

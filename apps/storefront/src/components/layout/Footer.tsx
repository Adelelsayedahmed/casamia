import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { links } from "@/lib/planned-routes";
import type { SiteSettings } from "@/lib/site-settings";
import { stagger } from "@/lib/stagger";
import { LanguageSwitch } from "./LanguageSwitch";
import { NewsletterForm } from "./NewsletterForm";

/** The mockup's footer: newsletter, three link columns, the big wordmark and the bottom row. */
export async function Footer({ settings }: { settings: SiteSettings }) {
  const t = await getTranslations("footer");
  const whatsapp = settings.whatsappNumber ? `https://wa.me/${settings.whatsappNumber}` : "#";
  const instagram = settings.instagramUrl ?? "#";
  const external = (real: boolean) =>
    real ? { target: "_blank", rel: "noopener noreferrer" } : {};

  return (
    <footer className="ft" data-section="footer">
      <div className="fcols">
        <div className="up" style={stagger(0)}>
          <b>{t("newsletter")}</b>
          {t("newsletterText")}
          <NewsletterForm />
        </div>
        <nav className="up" style={stagger(1)} aria-labelledby="ft-shop">
          <b id="ft-shop">{t("shop")}</b>
          <Link href={links.living}>{t("living")}</Link>
          <Link href={links.bedroom}>{t("bedroom")}</Link>
          <Link href={links.dining}>{t("dining")}</Link>
          <Link href={links.outdoor}>{t("outdoor")}</Link>
          <Link href={links.storage}>{t("storage")}</Link>
          <Link href={links.textilesAndDecor}>{t("textilesDecor")}</Link>
        </nav>
        <nav className="up" style={stagger(2)} aria-labelledby="ft-help">
          <b id="ft-help">{t("help")}</b>
          <Link href={links.helpDelivery}>{t("delivery")}</Link>
          <Link href={links.helpPayment}>{t("payment")}</Link>
          <Link href={links.helpMadeToMeasure}>{t("madeToMeasure")}</Link>
          <Link href={links.helpCare}>{t("care")}</Link>
        </nav>
        <nav className="up" style={stagger(3)} aria-labelledby="ft-contact">
          <b id="ft-contact">{t("contact")}</b>
          <a href={whatsapp} {...external(!!settings.whatsappNumber)}>
            {t("whatsapp")}
          </a>
          <a href={instagram} {...external(!!settings.instagramUrl)}>
            {t("instagram")}
          </a>
          <Link href={links.showroom}>{t("showroom")}</Link>
          <LanguageSwitch />
        </nav>
      </div>
      <div className="fword" aria-hidden="true">
        CASAMIA
      </div>
      <div className="fbot">
        <span>{t("copyright")}</span>
        <span className="pbs" role="img" aria-label={t("payments")}>
          <i className="pb pb-v">
            <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z" />
            </svg>
          </i>
          <i className="pb pb-m">
            <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
              <path d="M11.343 18.031c.058.049.12.098.181.146-1.177.783-2.59 1.238-4.107 1.238C3.32 19.416 0 16.096 0 12c0-4.095 3.32-7.416 7.416-7.416 1.518 0 2.931.456 4.105 1.238-.06.051-.12.098-.165.15C9.6 7.489 8.595 9.688 8.595 12c0 2.311 1.001 4.51 2.748 6.031zm5.241-13.447c-1.52 0-2.931.456-4.105 1.238.06.051.12.098.165.15C14.4 7.489 15.405 9.688 15.405 12c0 2.31-1.001 4.507-2.748 6.031-.058.049-.12.098-.181.146 1.177.783 2.588 1.238 4.107 1.238C20.68 19.416 24 16.096 24 12c0-4.094-3.32-7.416-7.416-7.416zM12 6.174c-.096.075-.189.15-.28.231C10.156 7.764 9.169 9.765 9.169 12c0 2.236.987 4.236 2.551 5.595.09.08.185.158.28.232.096-.074.189-.152.28-.232 1.563-1.359 2.551-3.359 2.551-5.595 0-2.235-.987-4.236-2.551-5.595-.09-.08-.184-.156-.28-.231z" />
            </svg>
          </i>
          <i className="pb pb-t">meeza</i>
          <i className="pb pb-a">
            <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
              <path d="M2.15 4.318a42.16 42.16 0 0 0-.454.003c-.15.005-.303.013-.452.04a1.44 1.44 0 0 0-1.06.772c-.07.138-.114.278-.14.43-.028.148-.037.3-.04.45A10.2 10.2 0 0 0 0 6.222v11.557c0 .07.002.138.003.207.004.15.013.303.04.452.027.15.072.291.142.429a1.436 1.436 0 0 0 .63.63c.138.07.278.115.43.142.148.027.3.036.45.04l.208.003h20.194l.207-.003c.15-.004.303-.013.452-.04.15-.027.291-.071.428-.141a1.432 1.432 0 0 0 .631-.631c.07-.138.115-.278.141-.43.027-.148.036-.3.04-.45.002-.07.003-.138.003-.208l.001-.246V6.221c0-.07-.002-.138-.004-.207a2.995 2.995 0 0 0-.04-.452 1.446 1.446 0 0 0-1.2-1.201 3.022 3.022 0 0 0-.452-.04 10.448 10.448 0 0 0-.453-.003zm0 .512h19.942c.066 0 .131.002.197.003.115.004.25.01.375.032.109.02.2.05.287.094a.927.927 0 0 1 .407.407.997.997 0 0 1 .094.288c.022.123.028.258.031.374.002.065.003.13.003.197v11.552c0 .065 0 .13-.003.196-.003.115-.009.25-.032.375a.927.927 0 0 1-.5.693 1.002 1.002 0 0 1-.286.094 2.598 2.598 0 0 1-.373.032l-.2.003H1.906c-.066 0-.133-.002-.196-.003a2.61 2.61 0 0 1-.375-.032c-.109-.02-.2-.05-.288-.094a.918.918 0 0 1-.406-.407 1.006 1.006 0 0 1-.094-.288 2.531 2.531 0 0 1-.032-.373 9.588 9.588 0 0 1-.002-.197V6.224c0-.065 0-.131.002-.197.004-.114.01-.248.032-.375.02-.108.05-.199.094-.287a.925.925 0 0 1 .407-.406 1.03 1.03 0 0 1 .287-.094c.125-.022.26-.029.375-.032.065-.002.131-.002.196-.003zm4.71 3.7c-.3.016-.668.199-.88.456-.191.22-.36.58-.316.918.338.03.675-.169.888-.418.205-.258.345-.603.308-.955zm2.207.42v5.493h.852v-1.877h1.18c1.078 0 1.835-.739 1.835-1.812 0-1.07-.742-1.805-1.808-1.805zm.852.719h.982c.739 0 1.161.396 1.161 1.089 0 .692-.422 1.092-1.164 1.092h-.979zm-3.154.3c-.45.01-.83.28-1.05.28-.235 0-.593-.264-.981-.257a1.446 1.446 0 0 0-1.23.747c-.527.908-.139 2.255.374 2.995.249.366.549.769.944.754.373-.014.52-.242.973-.242.454 0 .586.242.98.235.41-.007.667-.366.915-.733.286-.417.403-.82.41-.841-.007-.008-.79-.308-.797-1.209-.008-.754.615-1.113.644-1.135-.352-.52-.9-.578-1.09-.593a1.123 1.123 0 0 0-.092-.002zm8.204.397c-.99 0-1.606.533-1.652 1.256h.777c.072-.358.369-.586.845-.586.502 0 .803.266.803.711v.309l-1.097.064c-.951.054-1.488.484-1.488 1.184 0 .72.548 1.207 1.332 1.207.526 0 1.032-.281 1.264-.727h.019v.659h.788v-2.76c0-.803-.62-1.317-1.591-1.317zm1.94.072l1.446 4.009c0 .003-.073.24-.073.247-.125.41-.33.571-.711.571-.069 0-.206 0-.267-.015v.666c.06.011.267.019.335.019.83 0 1.226-.312 1.568-1.283l1.5-4.214h-.868l-1.012 3.259h-.015l-1.013-3.26zm-1.167 2.189v.316c0 .521-.45.917-1.024.917-.442 0-.731-.228-.731-.579 0-.342.278-.56.769-.593z" />
            </svg>
          </i>
          <i className="pb pb-t pb-u">valU</i>
        </span>
        <span>
          <Link href={links.privacy}>{t("privacy")}</Link> ·{" "}
          <Link href={links.terms}>{t("terms")}</Link>
        </span>
      </div>
    </footer>
  );
}

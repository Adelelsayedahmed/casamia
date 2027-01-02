// A help or policy page (feature 006, FR-001 to FR-008, contracts/pages.md "What a page shows"; the
// look is a pick taken while Adel was away, docs/decisions.md): its title, the day it last changed and
// its parts in one column of an easy width, then what is its own (the delivery fees, the seller) and
// how to ask. The other pages are listed beside it on computers, under it on phones.
import type { Localized, Seller, SitePage } from "@casamia/site-content";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { PART_TITLE, TEXT_LINK, TITLE } from "@/components/account/styles";
import { CookieChoices } from "@/components/consent/CookieChoices";
import { Link } from "@/components/ui/Link";
import type { SiteLink } from "@/content/source";
import type { GovernorateFee } from "@/lib/checkout/schema";
import { reviewDate } from "@/lib/dates";
import { formatPrice } from "@/lib/format/price";
import { whatsAppHref } from "@/lib/whatsapp";
import { PageText } from "./PageText";

export interface InfoPageProps {
  page: SitePage;
  /** Every page, this one too. */
  links: SiteLink[];
  /** This page's own address, marked in the list. */
  current: string;
  seller: Seller;
  whatsApp: string;
  /** On Delivery: the fees, or null when they can't be read. */
  fees?: GovernorateFee[] | null;
  /** On Terms and Privacy. */
  showSeller?: boolean;
  /** On Privacy: "Cookie choices", while anything is measured. */
  cookieChoices?: boolean;
}

/** A part of the page under its own heading. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 space-y-3.5 desktop:mt-12">
      <h2 className={PART_TITLE}>{title}</h2>
      {children}
    </section>
  );
}

/** A telephone link keeps only what is dialled. */
const phoneHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

function Fees({ fees, whatsApp }: { fees: GovernorateFee[] | null; whatsApp: string }) {
  const t = useTranslations("page");
  const message = useTranslations("checkout");
  const locale = useLocale();
  if (fees === null) return <p>{t("noFees")}</p>;
  const cell = "border-b border-line py-2.5 font-normal";
  return (
    <table className="w-full max-w-[520px] text-[15px]">
      <thead className="text-[12.5px] text-mute">
        <tr>
          <th scope="col" className={`${cell} text-start`}>
            {t("governorate")}
          </th>
          <th scope="col" className={`${cell} text-end`}>
            {t("fee")}
          </th>
        </tr>
      </thead>
      <tbody>
        {fees.map(({ code, nameEn, nameAr, fee }) => {
          const governorate = locale === "ar" ? nameAr : nameEn;
          return (
            <tr key={code}>
              <th scope="row" className={`${cell} text-start`}>
                {governorate}
              </th>
              <td className={`${cell} text-end whitespace-nowrap`}>
                {fee !== null ? (
                  fee === 0 ? (
                    t("free")
                  ) : (
                    formatPrice(fee, locale)
                  )
                ) : whatsApp === "" ? (
                  t("askUs")
                ) : (
                  // The chat opens with the same words as at checkout.
                  <a
                    href={whatsAppHref(whatsApp, message("whatsAppTo", { governorate }))}
                    className={TEXT_LINK}
                  >
                    {t("askOnWhatsApp")}
                  </a>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** What is entered of the seller's details, each with its name; null when nothing is. */
function useSellerRows(seller: Seller): { label: string; value: ReactNode }[] {
  const t = useTranslations("page");
  const locale = useLocale();
  const words = (value: Localized | null) => value?.[locale] ?? "";
  // Numbers read left to right inside an Arabic line too.
  const ltr = (text: string) => <bdi dir="ltr">{text}</bdi>;
  return [
    { label: t("name"), text: words(seller.name) },
    { label: t("address"), text: words(seller.address) },
    {
      label: t("phone"),
      text: seller.phone,
      value: (
        <a href={phoneHref(seller.phone)} className={TEXT_LINK}>
          {ltr(seller.phone)}
        </a>
      ),
    },
    {
      label: t("email"),
      text: seller.email,
      value: (
        <a href={`mailto:${seller.email}`} className={TEXT_LINK}>
          {ltr(seller.email)}
        </a>
      ),
    },
    { label: t("register"), text: seller.register, value: ltr(seller.register) },
    { label: t("tax"), text: seller.tax, value: ltr(seller.tax) },
  ]
    .filter(({ text }) => text !== "")
    .map(({ label, text, value = text }) => ({ label, value }));
}

export function InfoPage({
  page,
  links,
  current,
  seller,
  whatsApp,
  fees,
  showSeller = false,
  cookieChoices = false,
}: InfoPageProps) {
  const t = useTranslations("page");
  const locale = useLocale();
  const sellerRows = useSellerRows(seller);
  const ways = [
    { name: t("whatsapp"), href: whatsApp === "" ? "" : whatsAppHref(whatsApp) },
    { name: seller.phone, href: seller.phone === "" ? "" : phoneHref(seller.phone) },
    { name: seller.email, href: seller.email === "" ? "" : `mailto:${seller.email}` },
  ].filter(({ href }) => href !== "");
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-16 desktop:pb-[120px]">
      <div className="items-start desktop:grid desktop:grid-cols-[minmax(0,1fr)_220px] desktop:gap-16">
        <article className="max-w-[68ch] [overflow-wrap:anywhere]">
          <h1 className={TITLE}>{page.title[locale]}</h1>
          <p className="mt-3 text-[13.5px] text-mute">
            {t("changed", { date: reviewDate(page.day, locale) })}
          </p>
          {page.parts.map(({ heading, text }, at) => (
            <Section key={at} title={heading[locale]}>
              <PageText text={text[locale]} />
            </Section>
          ))}
          {fees !== undefined && (
            <Section title={t("fees")}>
              <Fees fees={fees} whatsApp={whatsApp} />
            </Section>
          )}
          {showSeller && sellerRows.length > 0 && (
            <Section title={t("seller")}>
              <dl className="grid gap-x-8 gap-y-2.5 text-[15px] sm:grid-cols-[max-content_minmax(0,1fr)]">
                {sellerRows.map(({ label, value }) => (
                  <div key={label} className="sm:contents">
                    <dt className="text-mute">{label}</dt>
                    <dd className="whitespace-pre-line">{value}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}
          {cookieChoices && <CookieChoices className={`mt-10 block ${TEXT_LINK}`} />}
          {ways.length > 0 && (
            <section className="mt-12 border-t border-ink pt-5 desktop:mt-16">
              <h2 className={PART_TITLE}>{t("questions")}</h2>
              <p className="mt-2">{t("ask")}</p>
              <ul className="mt-3 flex flex-wrap gap-x-7 gap-y-2">
                {ways.map(({ name, href }) => (
                  <li key={href}>
                    <a href={href} className={TEXT_LINK}>
                      <bdi>{name}</bdi>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
        <nav
          aria-labelledby="more-help"
          className="mt-14 border-t border-line pt-6 desktop:sticky desktop:top-[150px] desktop:mt-0 desktop:border-t-0 desktop:pt-0"
        >
          <h2 id="more-help" className="mb-3.5 text-[12.5px] tracking-[.06em] text-mute">
            {t("more")}
          </h2>
          <ul className="grid gap-3 text-[15px]">
            {links.map(({ label, href }) => (
              <li
                key={href}
                className={
                  href === current ? "-ms-3 border-s-2 border-ink ps-2.5 font-medium" : undefined
                }
              >
                <Link href={href} aria-current={href === current ? "page" : undefined}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

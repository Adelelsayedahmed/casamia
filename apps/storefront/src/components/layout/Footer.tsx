// Footer B (homepage-design.md): the newsletter; a column per group with sub-categories; a More
// column with the groups that have none and the extra shop links (Adel, 11 Dec 2026: shop
// structure A); Help; Contact; the wordmark; then ©, the
// payment badges and Privacy · Terms. Columns follow the admin's categories (FR-042), so the
// layout keeps them readable however many there are (Adel, 11 Dec 2026, option B): on laptops
// below 1440 px the newsletter sits on top and the link columns in rows of 4; from 1440 px it sits
// beside them, at most 7 to a row, with any more on a second row under the links.
import { useLocale, useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { CookieChoices } from "@/components/consent/CookieChoices";
import { Link } from "@/components/ui/Link";
import type { PaymentBadge } from "@casamia/site-content";
import type { SiteLink } from "@/content/source";
import type { MenuCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";
import { whatsAppHref } from "@/lib/whatsapp";
import { LanguageSwitch } from "./LanguageSwitch";
import { Newsletter } from "./Newsletter";
import { badgeNames, PaymentBadgeIcon } from "./PaymentBadges";

export interface FooterProps {
  categories: MenuCategory[];
  shopLinks: SiteLink[];
  helpLinks: SiteLink[];
  contact: { whatsapp: string; instagram: string };
  newsletterLine: string;
  paymentBadges: PaymentBadge[];
  year: number;
}

/** The most link columns beside the newsletter in one row, from 1440 px. */
export const WIDE_COLUMNS = 7;

export function instagramHref(account: string): string {
  return `https://www.instagram.com/${account}/`;
}

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3.5 text-[12.5px] tracking-[.06em] text-mute">{title}</h2>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </div>
  );
}

export function Footer(props: FooterProps) {
  const t = useTranslations("footer");
  const locale = useLocale();
  const withRooms = props.categories.filter((c) => c.children.length > 0);
  const others = props.categories.filter((c) => c.children.length === 0);
  const external = { target: "_blank", rel: "noopener" } as const;
  const methods = new Intl.ListFormat(locale, { type: "conjunction" }).format(
    props.paymentBadges.map((b) => badgeNames[b]),
  );
  // A column per group with sub-categories, then More, Help and Contact.
  const columns = withRooms.length + 3;

  return (
    <footer className="border-t border-line px-gutter-mobile pt-[70px] pb-[30px] desktop:px-gutter">
      <div
        style={
          {
            "--columns": Math.min(columns, WIDE_COLUMNS),
            "--rows": Math.ceil(columns / WIDE_COLUMNS),
          } as CSSProperties
        }
        className="mx-auto grid max-w-content grid-cols-2 gap-x-gutter-mobile gap-y-10 text-sm desktop:grid-cols-4 desktop:gap-gutter wide:grid-cols-[2fr_repeat(var(--columns),minmax(0,1fr))]"
      >
        <div className="col-span-2 desktop:col-span-full desktop:max-w-[560px] wide:col-span-1 wide:row-span-(--rows) wide:max-w-none">
          <Newsletter line={props.newsletterLine} />
        </div>
        {withRooms.map((group) => (
          <Column key={group.id} title={group.name}>
            {group.children.map((room) => (
              <li key={room.id}>
                <Link href={paths.category(room.handle)}>{room.name}</Link>
              </li>
            ))}
          </Column>
        ))}
        <Column title={t("more")}>
          {others.map((group) => (
            <li key={group.id}>
              <Link href={paths.category(group.handle)}>{group.name}</Link>
            </li>
          ))}
          {props.shopLinks.map((link) => (
            <li key={link.href + link.label}>
              <Link href={link.href}>{link.label}</Link>
            </li>
          ))}
        </Column>
        <Column title={t("help")}>
          {props.helpLinks.map((link) => (
            <li key={link.href + link.label}>
              <Link href={link.href}>{link.label}</Link>
            </li>
          ))}
        </Column>
        <Column title={t("contact")}>
          {props.contact.whatsapp !== "" && (
            <li>
              <a href={whatsAppHref(props.contact.whatsapp)} {...external}>
                {t("whatsapp")}
              </a>
            </li>
          )}
          {props.contact.instagram !== "" && (
            <li>
              <a href={instagramHref(props.contact.instagram)} {...external}>
                {t("instagram")}
              </a>
            </li>
          )}
          <li>
            <Link href={paths.showroom}>{t("showroom")}</Link>
          </li>
          <li>
            <LanguageSwitch />
          </li>
        </Column>
      </div>
      <p
        aria-hidden="true"
        className="mt-[110px] mb-[30px] text-center font-serif text-[clamp(64px,17.5vw,300px)] leading-[.8] font-light tracking-[.06em]"
      >
        CASAMIA
      </p>
      <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-2.5 border-t border-line pt-[18px] text-[12.5px] text-mute">
        <span>{t("copyright", { year: props.year })}</span>
        {props.paymentBadges.length > 0 && (
          <ul
            aria-label={t("payments", { methods })}
            className="flex flex-wrap items-center gap-1.5 sm:gap-2"
          >
            {props.paymentBadges.map((badge) => (
              <li key={badge}>
                <PaymentBadgeIcon badge={badge} />
              </li>
            ))}
          </ul>
        )}
        <span>
          <Link href={paths.privacy}>{t("privacy")}</Link> ·{" "}
          <Link href={paths.terms}>{t("terms")}</Link>
          <CookieChoices before=" · " className="" />
        </span>
      </div>
    </footer>
  );
}

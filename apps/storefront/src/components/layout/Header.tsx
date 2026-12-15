"use client";
// Header A (homepage-design.md): the wordmark centred on top with the language switch and Search
// before it, Account and Bag after it; the shop words in one centred row below. On the homepage
// it sits over the hero, transparent with white text, and turns solid paper on scroll (moving up
// to the top of the window as the top bar scrolls away); on other pages it is solid. Over the hero
// a soft dark shade keeps the white words readable on bright photos (Adel, 6 Dec 2026).
// Phones get "Menu", the wordmark and Bag.
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/components/ui/Link";
import type { SiteLink } from "@/content/source";
import type { NavCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";
import { LanguageSwitch } from "./LanguageSwitch";
import { NavMenu } from "./NavMenu";
import { PhoneMenu } from "./PhoneMenu";
import { Wordmark } from "./Wordmark";

interface Props {
  categories: NavCategory[];
  links: SiteLink[];
  /** Whether the top bar is drawn above the header (it has no lines when no sale runs). */
  topBar?: boolean;
}

/** How far the visitor scrolls (share of the window's height) before the header turns solid. */
export const SOLID_AFTER = 0.7;

export function Header({ categories, links, topBar = true }: Props) {
  const t = useTranslations("header");
  // The homepage starts with the hero's full-screen photos.
  const overHero = usePathname() === `/${useLocale()}`;
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!overHero) return;
    const update = () => {
      setScrolled(window.scrollY > window.innerHeight * SOLID_AFTER);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
    };
  }, [overHero]);

  const solid = !overHero || scrolled || menuOpen;
  const bag = t("bag", { count: 0 });

  return (
    <header
      data-solid={solid}
      className={`${overHero ? `fixed inset-x-0 ${scrolled || !topBar ? "top-0" : "top-9"}` : "sticky top-0"} z-20 px-gutter-mobile py-3.5 transition-[background-color,color,border-color] duration-900 ease-casamia desktop:px-gutter desktop:py-[18px] ${
        solid
          ? "border-b border-line bg-paper text-ink"
          : "header-shade border-b border-transparent text-white"
      }`}
    >
      <div className="mx-auto grid max-w-content grid-cols-[1fr_auto_1fr] items-center text-[13.5px] desktop:hidden">
        <PhoneMenu categories={categories} links={links} />
        <Wordmark />
        <Link href={paths.bag} className="justify-self-end">
          {bag}
        </Link>
      </div>
      <div className="mx-auto hidden max-w-content desktop:block">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center text-[13.5px]">
          <div className="flex gap-[26px]">
            <LanguageSwitch />
            <Link href={paths.search}>{t("search")}</Link>
          </div>
          <Wordmark />
          <div className="flex justify-end gap-[26px]">
            <Link href={paths.account}>{t("account")}</Link>
            <Link href={paths.bag}>{bag}</Link>
          </div>
        </div>
        <NavMenu categories={categories} links={links} onOpenChange={setMenuOpen} />
      </div>
    </header>
  );
}

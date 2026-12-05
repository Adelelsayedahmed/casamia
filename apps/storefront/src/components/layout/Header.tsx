"use client";
// Header A (homepage-design.md): the wordmark centred on top with the language switch and Search
// before it, Account and Bag after it; the shop words in one centred row below. Over a hero it is
// transparent with white text and turns solid paper on scroll; on other pages it is solid.
// Phones get "Menu", the wordmark and Bag.
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/components/ui/Link";
import type { NavCategory, SiteLink } from "@/content/source";
import { paths } from "@/lib/routes";
import { LanguageSwitch } from "./LanguageSwitch";
import { NavMenu } from "./NavMenu";
import { PhoneMenu } from "./PhoneMenu";
import { Wordmark } from "./Wordmark";

interface Props {
  categories: NavCategory[];
  links: SiteLink[];
  /** The page starts with a full-screen photo the header sits on (the homepage, phase 4). */
  overHero?: boolean;
}

/** How far the visitor scrolls (share of the window's height) before the header turns solid. */
export const SOLID_AFTER = 0.7;

export function Header({ categories, links, overHero = false }: Props) {
  const t = useTranslations("header");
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
      className={`${overHero ? "fixed inset-x-0 top-9" : "sticky top-0"} z-20 px-gutter-mobile py-3.5 transition-[background-color,color,border-color] duration-900 ease-casamia desktop:px-gutter desktop:py-[18px] ${
        solid ? "border-b border-line bg-paper text-ink" : "border-b border-transparent text-white"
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

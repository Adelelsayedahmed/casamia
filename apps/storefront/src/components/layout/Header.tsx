"use client";
// Header A (homepage-design.md): the wordmark centred on top with the language switch and Search
// before it, Account and Bag after it; the shop words in one centred row below. On a page that
// opens with a photo (the homepage's hero; a shop page, Adel, 16 Dec 2026) it sits over the photo,
// transparent with white text, and turns solid paper on scroll (moving up to the top of the window
// as the top bar scrolls away); on other pages it is solid. The `over-photo:` styles
// (globals.css) tell the two apart. Over a photo a soft dark shade keeps the white words readable
// (Adel, 6 Dec 2026). Phones get "Menu", the wordmark and Bag. Search opens a panel under it (Adel,
// 17 Dec 2026, search A); before the page's scripts load, or in a new tab, its link is the search
// page.
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { type MouseEvent, useEffect, useState } from "react";
import { Link } from "@/components/ui/Link";
import type { SiteLink } from "@/content/source";
import type { MenuCategory } from "@/lib/catalog/navigation";
import type { SearchRoom } from "@/lib/catalog/search";
import { paths } from "@/lib/routes";
import { LanguageSwitch } from "./LanguageSwitch";
import { NavMenu } from "./NavMenu";
import { PhoneMenu } from "./PhoneMenu";
import { SearchBox } from "./SearchBox";
import { Wordmark } from "./Wordmark";

interface Props {
  categories: MenuCategory[];
  /** The piece photo that stands for each room in the menus, by category id. */
  pieces: Record<string, string>;
  links: SiteLink[];
  /** The rooms the search offers. */
  rooms: SearchRoom[];
  /** Whether the top bar is drawn above the header (it has no lines when no sale runs). */
  topBar?: boolean;
}

export function Header({ categories, pieces, links, rooms, topBar = true }: Props) {
  const t = useTranslations("header");
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  // Solid once the photo has nearly gone: it says after how much scrolling, as a share of the
  // window's height (data-photo-top).
  useEffect(() => {
    const update = () => {
      const photo = document.querySelector<HTMLElement>("[data-photo-top]");
      const after = Number(photo?.dataset.photoTop) * window.innerHeight;
      setScrolled(window.scrollY > after); // never without a photo: more than NaN
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
    };
  }, [pathname]);

  const closeSearch = () => {
    setSearching(false);
  };
  const search = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return; // a new tab or window
    event.preventDefault();
    setSearching(!searching);
  };

  const solid = scrolled || menuOpen || searching;
  const bag = t("bag", { count: 0 });

  return (
    <header
      data-solid={solid}
      className={`sticky top-0 z-20 border-b border-line bg-paper px-gutter-mobile py-3.5 text-ink transition-[background-color,color,border-color] duration-900 ease-casamia desktop:px-gutter desktop:py-[18px] over-photo:fixed over-photo:inset-x-0 ${
        scrolled || !topBar ? "" : "over-photo:top-9"
      } ${
        solid
          ? ""
          : "over-photo:header-shade over-photo:border-transparent over-photo:bg-transparent over-photo:text-white"
      }`}
    >
      <div className="mx-auto grid max-w-content grid-cols-[1fr_auto_1fr] items-center text-[13.5px] desktop:hidden">
        <PhoneMenu
          categories={categories}
          pieces={pieces}
          links={links}
          onOpen={closeSearch}
          onSearch={search}
        />
        <Wordmark />
        <Link href={paths.bag} className="justify-self-end">
          {bag}
        </Link>
      </div>
      <div className="mx-auto hidden max-w-content desktop:block">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center text-[13.5px]">
          <div className="flex gap-[26px]">
            <LanguageSwitch />
            <Link
              href={paths.search}
              aria-haspopup="dialog"
              aria-expanded={searching}
              onClick={search}
              className={searching ? "border-b border-current" : ""}
            >
              {t("search")}
            </Link>
          </div>
          <Wordmark />
          <div className="flex justify-end gap-[26px]">
            <Link href={paths.account}>{t("account")}</Link>
            <Link href={paths.bag}>{bag}</Link>
          </div>
        </div>
        {/* Its menus would open over the search. */}
        <div inert={searching}>
          <NavMenu
            categories={categories}
            pieces={pieces}
            links={links}
            onOpenChange={setMenuOpen}
          />
        </div>
      </div>
      {searching && <SearchBox rooms={rooms} onClose={closeSearch} />}
    </header>
  );
}

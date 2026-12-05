"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useHeaderSolid } from "@/components/motion/useHeaderSolid";
import { Link } from "@/i18n/navigation";
import { links } from "@/lib/planned-routes";
import { LanguageSwitch } from "./LanguageSwitch";
import dynamic from "next/dynamic";

// The phone menu loads on its first open, so the page itself stays light (SC-003).
const MobileMenu = dynamic(() => import("./MobileMenu").then((m) => m.MobileMenu), {
  ssr: false,
});

/**
 * The header from the mockup's `#hd`: words, not icons (FR-006). Transparent with white text over
 * the hero, solid paper with ink text after it; solid from the start on pages without a hero.
 * Phones show "Menu" and "Bag (0)".
 */
export function Header() {
  const t = useTranslations("header");
  const { solid, docked } = useHeaderSolid();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuUsed, setMenuUsed] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  const classes = ["hd", solid ? "solid" : "", solid && !docked ? "undocked" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={classes} data-section="header">
      <button
        ref={menuButton}
        type="button"
        className="mnav"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        onClick={() => {
          setMenuUsed(true);
          setMenuOpen(true);
        }}
      >
        {t("menu")}
      </button>
      <nav aria-label={t("nav")}>
        <Link href={links.rooms}>{t("rooms")}</Link>
        <Link href={links.storage}>{t("storage")}</Link>
        <Link href={links.textilesAndDecor}>{t("textilesDecor")}</Link>
        <Link href={links.madeToMeasure}>{t("madeToMeasure")}</Link>
        <Link href={links.showroom}>{t("showroom")}</Link>
        <Link href={links.sale}>{t("sale")}</Link>
      </nav>
      <Link href={links.home} className="logo" aria-label={t("home")}>
        CASAMIA
      </Link>
      <nav className="r" aria-label={t("tools")}>
        <LanguageSwitch className="ar" />
        <Link href={links.search}>{t("search")}</Link>
        <Link href={links.account}>{t("account")}</Link>
        <Link href={links.bag}>{t("bag", { count: 0 })}</Link>
      </nav>
      <Link href={links.bag} className="mnav r">
        {t("bag", { count: 0 })}
      </Link>
      {menuUsed && (
        <MobileMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} opener={menuButton} />
      )}
    </header>
  );
}

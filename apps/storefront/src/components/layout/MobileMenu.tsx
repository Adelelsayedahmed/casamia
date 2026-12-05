"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useEffect, useRef } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { links } from "@/lib/planned-routes";
import { LanguageSwitch } from "./LanguageSwitch";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  /** The "Menu" button, which gets focus back on close. */
  opener: RefObject<HTMLButtonElement | null>;
};

/**
 * The phone menu: a full-screen panel with the header's links in the page's own type and colours
 * (FR-006). The mockup does not draw it; it is new design for Adel's approval.
 */
export function MobileMenu({ isOpen, onClose, opener }: Props) {
  const t = useTranslations("header");
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  // Following a link closes the menu.
  useEffect(() => {
    ref.current?.close();
  }, [pathname]);

  const main = [
    ["rooms", links.rooms],
    ["storage", links.storage],
    ["textilesDecor", links.textilesAndDecor],
    ["madeToMeasure", links.madeToMeasure],
    ["showroom", links.showroom],
    ["sale", links.sale],
  ] as const;

  return (
    <dialog
      ref={ref}
      className="menu"
      aria-label={t("menu")}
      onClose={() => {
        if (isOpen) {
          onClose();
          opener.current?.focus();
        }
      }}
    >
      <div className="menu-top">
        <button type="button" onClick={() => ref.current?.close()} style={{ justifySelf: "start" }}>
          {t("close")}
        </button>
        <Link href={links.home} className="logo" aria-label={t("home")}>
          CASAMIA
        </Link>
        <Link href={links.bag} style={{ justifySelf: "end" }}>
          {t("bag", { count: 0 })}
        </Link>
      </div>
      <nav aria-label={t("nav")}>
        <ul className="menu-main">
          {main.map(([key, href]) => (
            <li key={key}>
              <Link href={href}>{t(key)}</Link>
            </li>
          ))}
        </ul>
        <ul className="menu-more">
          <li>
            <LanguageSwitch />
          </li>
          <li>
            <Link href={links.search}>{t("search")}</Link>
          </li>
          <li>
            <Link href={links.account}>{t("account")}</Link>
          </li>
        </ul>
      </nav>
    </dialog>
  );
}

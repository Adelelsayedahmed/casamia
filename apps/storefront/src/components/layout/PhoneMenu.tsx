"use client";
// Phone menu B (homepage-design.md): a full-screen menu. The first screen lists the groups, the
// extra links, then the language switch, Search and Account; a group with rooms slides in a second
// screen of its rooms, each shown by one whole piece on the shop's solid tone, as in the desktop
// menu (Adel, 16 Dec 2026). Focus stays inside while open; Escape or any link closes it.
import { useTranslations } from "next-intl";
import { type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import { useFocusTrap } from "@/components/ui/useFocusTrap";
import { useStillPage } from "@/components/ui/useStillPage";
import type { SiteLink } from "@/content/source";
import type { MenuCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";
import { LanguageSwitch } from "./LanguageSwitch";
import { Wordmark } from "./Wordmark";

interface Props {
  categories: MenuCategory[];
  /** The piece photo that stands for each room, by category id. */
  pieces: Record<string, string>;
  links: SiteLink[];
  onOpen: () => void;
  /** A tap on Search, which opens the header's search panel; the menu closes. */
  onSearch: (event: MouseEvent) => void;
}

export function PhoneMenu({ categories, pieces, links, onOpen, onSearch }: Props) {
  const t = useTranslations("header");
  const dialogId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [groupHandle, setGroupHandle] = useState<string | null>(null);
  const lastGroup = useRef("");
  const group = categories.find((c) => c.handle === groupHandle);
  const pictured = group?.children.some((room) => room.id in pieces);

  useFocusTrap(dialog, open);
  useStillPage(open);

  // Moving between the two screens puts focus on the new screen's first control, or back on
  // the group that was opened.
  useEffect(() => {
    const root = dialog.current;
    if (!root) return;
    const target = groupHandle
      ? root.querySelector<HTMLElement>("[data-back]")
      : // Compared as text: a handle is the admin's, and may hold any character.
        [...root.querySelectorAll<HTMLElement>("[data-group]")].find(
          (button) => button.dataset.group === lastGroup.current,
        );
    target?.focus();
  }, [groupHandle]);

  function close() {
    setOpen(false);
    setGroupHandle(null);
    lastGroup.current = "";
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={() => {
          setOpen(true);
          onOpen();
        }}
        className="justify-self-start text-[13.5px]"
      >
        {t("menu")}
      </button>
      {/* Drawn on the page's body, above the top bar and header (it only opens in the browser). */}
      {open &&
        createPortal(
          <div
            ref={dialog}
            id={dialogId}
            role="dialog"
            aria-modal="true"
            aria-label={t("menu")}
            tabIndex={-1} // a click on text inside keeps focus here, so Escape and Tab still work
            className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-paper text-ink outline-none"
            onKeyDown={(event) => {
              if (event.key === "Escape") close();
            }}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a")) close();
            }}
          >
            <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-line px-gutter-mobile py-4 text-[13.5px]">
              {group ? (
                <button
                  type="button"
                  data-back
                  className="justify-self-start"
                  onClick={() => {
                    setGroupHandle(null);
                  }}
                >
                  <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
                    ←
                  </span>{" "}
                  {t("back")}
                </button>
              ) : (
                <span />
              )}
              <Wordmark />
              <button type="button" onClick={close} className="justify-self-end">
                {t("close")}
              </button>
            </div>

            {group ? (
              <div key={group.handle} className="menu-in px-gutter-mobile pb-6">
                <div className="flex items-baseline justify-between pt-[26px] pb-[18px]">
                  <h2 className="font-serif text-[32px] leading-none font-light">{group.name}</h2>
                  <Link
                    href={paths.category(group.handle)}
                    className="border-b border-current text-[13.5px]"
                  >
                    {t("all", { group: group.name })}
                  </Link>
                </div>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-[18px]">
                  {group.children.map((room) => (
                    <li key={room.id}>
                      <Link
                        href={paths.category(room.handle)}
                        className="group flex flex-col gap-2 font-serif text-[20px] leading-[1.2]"
                      >
                        {pictured && (
                          <PieceTile
                            src={pieces[room.id] ?? null}
                            alt="" // the name below says it
                            sizes="50vw"
                            className="aspect-square"
                          />
                        )}
                        {room.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex grow flex-col px-gutter-mobile pt-6 pb-8">
                <ul className="flex flex-col gap-2 font-serif text-[32px] leading-tight font-light">
                  {categories.map((c) => (
                    <li key={c.id}>
                      {c.children.length > 0 ? (
                        <button
                          type="button"
                          data-group={c.handle}
                          onClick={() => {
                            lastGroup.current = c.handle;
                            setGroupHandle(c.handle);
                          }}
                        >
                          {c.name}
                        </button>
                      ) : (
                        <Link href={paths.category(c.handle)}>{c.name}</Link>
                      )}
                    </li>
                  ))}
                </ul>
                <ul className="mt-8 flex flex-col gap-3 text-[15px]">
                  {links.map((link) => (
                    <li key={link.href + link.label}>
                      <Link href={link.href}>{link.label}</Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex gap-6 border-t border-line pt-5 text-[13.5px]">
                  <LanguageSwitch />
                  <Link href={paths.search} aria-haspopup="dialog" onClick={onSearch}>
                    {t("search")}
                  </Link>
                  <Link href={paths.account}>{t("account")}</Link>
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

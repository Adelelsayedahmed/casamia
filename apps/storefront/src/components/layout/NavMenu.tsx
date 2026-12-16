"use client";
// The desktop shop words (Header A, second row) and the menu under them (Adel, 16 Dec 2026, menu A
// "pieces on one solid colour", homepage-design.md): pointing at, or tabbing to, a group with rooms
// opens a full-width panel in the shop's one solid tone, with one whole piece, the name and the
// caption for each room, in the middle of the window, and the group's "All" link below. A room
// without a piece keeps its place; a group with none at all shows the names alone. Up to 8 rooms
// share a line, the cards narrowing as they grow in number; more wrap, and the panel then scrolls
// inside rather than running past the window. A touch screen wide enough for this header (a tablet
// held sideways) cannot point: there the first tap on such a group opens its panel, and a second
// tap, or the panel's "All" link, follows the link; a tap elsewhere closes it. The words wrap onto
// a second line when they do not fit (Adel, 15 Dec 2026).
import { useTranslations } from "next-intl";
import { type CSSProperties, useId, useRef, useState } from "react";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import type { SiteLink } from "@/content/source";
import type { MenuCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";

interface Props {
  categories: MenuCategory[];
  /** The piece photo that stands for each room, by category id. */
  pieces: Record<string, string>;
  links: SiteLink[];
  onOpenChange: (open: boolean) => void;
}

export function NavMenu({ categories, pieces, links, onOpenChange }: Props) {
  const t = useTranslations();
  const panelId = useId();
  const [openHandle, setOpenHandle] = useState<string | null>(null);
  const open = categories.find((c) => c.handle === openHandle && c.children.length > 0);
  const pictured = open?.children.some((room) => room.id in pieces);
  // The group whose panel was closed when a finger (or pen) touched its word: its click opens
  // the panel instead of following the link.
  const tappedClosed = useRef<string | null>(null);

  function show(handle: string | null) {
    setOpenHandle(handle);
    onOpenChange(handle !== null);
  }

  return (
    <nav
      aria-label={t("a11y.mainNav")}
      onPointerLeave={(event) => {
        // A finger "leaves" at the end of every tap: only a mouse or pen moving away closes it.
        if (event.pointerType !== "touch") show(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") show(null);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) show(null);
      }}
    >
      <ul className="flex flex-wrap justify-center gap-x-7 gap-y-2.5 pt-4 text-[13.5px] whitespace-nowrap">
        {categories.map((group) => {
          const hasRooms = group.children.length > 0;
          const enter = () => {
            show(hasRooms ? group.handle : null);
          };
          return (
            <li key={group.id} onMouseEnter={enter} onFocus={enter}>
              <Link
                href={paths.category(group.handle)}
                onPointerDown={(event) => {
                  tappedClosed.current =
                    event.pointerType !== "mouse" && open?.handle !== group.handle
                      ? group.handle
                      : null;
                }}
                onClick={(event) => {
                  const tapped = tappedClosed.current === group.handle;
                  tappedClosed.current = null; // a later click by keyboard follows the link
                  if (hasRooms && tapped) {
                    event.preventDefault();
                    show(group.handle);
                  }
                }}
                aria-expanded={hasRooms ? open?.handle === group.handle : undefined}
                aria-controls={hasRooms ? panelId : undefined}
                className={open?.handle === group.handle ? "border-b border-current" : ""}
              >
                {group.name}
              </Link>
              {open?.handle === group.handle && (
                <div
                  id={panelId}
                  role="region"
                  aria-label={t("header.rooms", { group: open.name })}
                  className="menu-in absolute inset-x-0 top-full max-h-[calc(100vh-9rem)] overflow-y-auto border-b border-line bg-tile px-gutter pt-[30px] pb-[34px] text-center whitespace-normal text-ink"
                >
                  <ul
                    style={{ "--cols": Math.min(open.children.length, 8) } as CSSProperties}
                    className={`mx-auto grid max-w-content grid-cols-[repeat(var(--cols),minmax(0,320px))] justify-center gap-y-8 ${
                      open.children.length > 4 ? "gap-x-[1.9vw]" : "gap-x-[3.4vw]"
                    }`}
                  >
                    {open.children.map((room) => (
                      <li key={room.id}>
                        <Link href={paths.category(room.handle)} className="group block">
                          {pictured && (
                            <PieceTile
                              src={pieces[room.id] ?? null}
                              alt="" // the name below says it
                              sizes="320px"
                              className="mb-4 aspect-[3/2]"
                            />
                          )}
                          <span className="block font-serif text-[23px] leading-[1.2]">
                            {room.name}
                          </span>
                          {room.caption !== null && (
                            // Darker than `mute`, which is too faint on the tile's tone (4.06:1).
                            <span className="mt-[3px] block text-[13px] text-ink/70">
                              {room.caption}
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={paths.category(open.handle)}
                    className="mt-[30px] inline-block border-b border-current text-[13.5px]"
                  >
                    {t("header.all", { group: open.name })}
                  </Link>
                </div>
              )}
            </li>
          );
        })}
        {links.map((link) => (
          <li
            key={link.href + link.label}
            onMouseEnter={() => {
              show(null);
            }}
            onFocus={() => {
              show(null);
            }}
          >
            <Link href={link.href}>{link.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

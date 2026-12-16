"use client";
// The desktop shop words (Header A, second row) and menu B: pointing at, or tabbing to, a group
// with rooms opens a full-width panel with one photo card per room (homepage-design.md). A touch
// screen wide enough for this header (a tablet held sideways) cannot point: there the first tap on
// such a group opens its panel, and a second tap, or the panel's "All" link, follows the link;
// a tap elsewhere closes it. Code review of 15 Dec 2026 (Adel's picks A): the words wrap onto a
// second line when they do not fit, and every group's room cards are one size, from the start
// edge: 5 to a line, or as many as the largest group has, up to 8 with narrower cards; more wrap,
// and the panel then scrolls inside rather than running past the window.
import Image from "next/image";
import { useTranslations } from "next-intl";
import { type CSSProperties, useId, useRef, useState } from "react";
import { Link } from "@/components/ui/Link";
import type { SiteLink } from "@/content/source";
import type { NavCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";

interface Props {
  categories: NavCategory[];
  links: SiteLink[];
  onOpenChange: (open: boolean) => void;
}

export function NavMenu({ categories, links, onOpenChange }: Props) {
  const t = useTranslations();
  const panelId = useId();
  const [openHandle, setOpenHandle] = useState<string | null>(null);
  const open = categories.find((c) => c.handle === openHandle && c.children.length > 0);
  const largest = Math.max(...categories.map((c) => c.children.length));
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
                  className="menu-in absolute inset-x-0 top-full max-h-[calc(100vh-9rem)] overflow-y-auto border-y border-line bg-paper px-gutter pt-9 pb-12 whitespace-normal text-ink"
                >
                  <div className="mx-auto flex max-w-content items-baseline justify-between">
                    <p className="font-serif text-[30px] leading-none font-light">{open.name}</p>
                    <Link
                      href={paths.category(open.handle)}
                      className="border-b border-current text-[13.5px]"
                    >
                      {t("header.all", { group: open.name })}
                    </Link>
                  </div>
                  <ul
                    style={{ "--cols": Math.min(Math.max(largest, 5), 8) } as CSSProperties}
                    className="mx-auto mt-[22px] grid max-w-content grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-[18px]"
                  >
                    {open.children.map((room) => (
                      <li key={room.id}>
                        <Link
                          href={paths.category(room.handle)}
                          className="group flex flex-col gap-3"
                        >
                          <RoomPhoto
                            src={room.imageUrl}
                            sizes="(min-width: 1800px) 20vw, 18vw"
                            ratio="aspect-[3/4]"
                          />
                          <span className="text-sm">
                            {room.name}
                            {room.caption !== null && (
                              <span className="block text-[13px] text-mute">{room.caption}</span>
                            )}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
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

/** A room's photo, or a quiet paper tile when it has none yet. */
export function RoomPhoto({
  src,
  sizes,
  ratio,
}: {
  src: string | null;
  sizes: string;
  ratio: string;
}) {
  return (
    <span className={`relative block overflow-hidden bg-paper2 ${ratio}`}>
      {src !== null && (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          className="object-cover transition-transform duration-[1600ms] ease-casamia motion-safe:group-hover:scale-[1.03]"
        />
      )}
    </span>
  );
}

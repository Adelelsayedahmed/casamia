"use client";
// The 36 px announcement bar (homepage-design.md "Sections" 1): the sale line, then the rotating
// lines, each fading into the next. With reduced motion only the first line shows.
// The header sits under it at 36 px, so a line too long for a phone takes two rows inside the bar.
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/components/ui/Link";
import { useReducedMotion } from "@/components/ui/useReducedMotion";
import { paths } from "@/lib/routes";

export const ROTATE_MS = 4500;

interface Props {
  saleLine: string | null;
  lines: string[];
}

export function TopBar({ saleLine, lines }: Props) {
  const t = useTranslations();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const count = lines.length + (saleLine === null ? 0 : 1);

  useEffect(() => {
    if (reduced || count < 2) return;
    const timer = setInterval(() => {
      setShown((i) => (i + 1) % count);
    }, ROTATE_MS);
    return () => {
      clearInterval(timer);
    };
  }, [reduced, count]);

  if (count === 0) return null;
  const items = [
    ...(saleLine === null
      ? []
      : [
          <>
            {saleLine}.{" "}
            <Link href={paths.sale} className="ms-2 border-b border-current pb-px desktop:pb-0.5">
              {t("topBar.shopSale")}
            </Link>
          </>,
        ]),
    ...lines,
  ];
  const active = reduced ? 0 : shown;

  return (
    <section
      aria-label={t("a11y.announcements")}
      className="relative z-30 grid h-9 place-items-center border-b border-line bg-paper px-gutter-mobile text-center text-[11.5px] leading-[1.2] tracking-[.06em] max-[355px]:tracking-normal desktop:text-xs"
    >
      {items.map((item, i) => (
        <p
          key={i}
          inert={i !== active}
          aria-hidden={i !== active}
          className={`col-start-1 row-start-1 text-balance transition-opacity duration-1000 ${i === active ? "opacity-100" : "opacity-0"}`}
        >
          {item}
        </p>
      ))}
    </section>
  );
}

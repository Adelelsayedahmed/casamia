"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/components/motion/usePrefersReducedMotion";
import { Link } from "@/i18n/navigation";
import { SALE_ACTIVE } from "@/lib/home-content";
import { links } from "@/lib/planned-routes";

const LINES = ["line1", "line2", "line3", "line4"] as const;

/**
 * The 36 px top bar. While the sale runs it shows only the sale line, as the mockup's `sale-on`
 * mode does; with no sale its four lines fade one into the next every 4.5 s (FR-003).
 */
export function TopBar() {
  const t = useTranslations("topBar");
  const reduced = usePrefersReducedMotion();
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (SALE_ACTIVE || reduced) return;
    const timer = window.setInterval(() => setCurrent((n) => (n + 1) % LINES.length), 4500);
    return () => window.clearInterval(timer);
  }, [reduced]);

  return (
    <aside
      className={SALE_ACTIVE ? "annc sale-on" : "annc"}
      aria-label={t("label")}
      data-section="top-bar"
    >
      <p className="sl">
        {t.rich("sale", { lg: (chunks) => <em className="lg">{chunks}</em> })}{" "}
        <Link href={links.sale} className="u">
          {t("shopSale")}
        </Link>
      </p>
      {LINES.map((key, n) => (
        <span key={key} className={n === current ? "line on" : "line"} aria-hidden={n !== current}>
          {t(key)}
        </span>
      ))}
    </aside>
  );
}

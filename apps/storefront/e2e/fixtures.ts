import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";

export type Locale = "en" | "ar";
export interface SiteOptions {
  /** The language a project tests (playwright.config.ts). */
  siteLocale: Locale;
}

export const test = base.extend<SiteOptions>({
  siteLocale: ["en", { option: true }],
});
export { expect };

/** The four widths of SC-002: phone, tablet, laptop, large screen. */
export const widths = [375, 768, 1440, 2560] as const;
/** Below this width the site shows the phone header (tokens: mobile ≤ 1000 px). */
export const desktopFrom = 1001;

export const other = (locale: Locale): Locale => (locale === "en" ? "ar" : "en");

/** Serious or critical accessibility problems axe finds on the page. */
export async function seriousA11yIssues(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

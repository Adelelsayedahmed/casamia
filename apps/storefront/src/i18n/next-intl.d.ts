// Types next-intl's useLocale() and getLocale() as the site's two languages.
import type { Locale } from "./locales";
import type en from "../messages/en.json";

declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof en;
  }
}

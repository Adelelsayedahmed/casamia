import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Locale routing (research.md R3). Next 16 calls this file `proxy.ts`.
export default createMiddleware(routing);

export const config = {
  // Skip the health check, robots.txt, Next's own files, photos and anything with an extension.
  matcher: ["/((?!healthz|robots\\.txt|_next|_vercel|img|.*\\..*).*)"],
};

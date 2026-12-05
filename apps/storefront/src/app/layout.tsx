import type { ReactNode } from "react";

// The real root layout is app/[locale]/layout.tsx (it sets <html lang dir>). This pass-through
// lets app/not-found.tsx exist for requests outside any language (next-intl's setup).
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}

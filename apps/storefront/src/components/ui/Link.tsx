// A link to a site path or an https address. Built pages link to themselves in the page's
// language; the rest go to the branded coming-soon page (lib/routes.ts, FR-026).
import NextLink from "next/link";
import { useLocale } from "next-intl";
import type { ComponentProps } from "react";
import { localHref } from "@/lib/routes";

type Props = Omit<ComponentProps<"a">, "href"> & { href: string };

export function Link({ href, ...rest }: Props) {
  const locale = useLocale();
  const target = localHref(href, locale);
  if (target.startsWith("https://")) {
    return <a href={target} rel="noopener" target="_blank" {...rest} />;
  }
  return <NextLink href={target} {...rest} />;
}

// The account's frame (feature 003, FR-034 to FR-036; docs/homepage-design.md "Accounts and the
// wishlist", question 2 A): the title and the email signed in, then the menu (Orders, Addresses,
// Wishlist, Sign out) beside every part on computers, a row above it on phones.
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";
import { SignOut } from "./SignOut";
import { ltr, TITLE } from "./styles";

export type AccountPart = "orders" | "addresses" | "wishlist";

const PARTS: [AccountPart, string][] = [
  ["orders", paths.account],
  ["addresses", paths.addresses],
  ["wishlist", paths.wishlist],
];

interface Props {
  email: string;
  current: AccountPart;
  children: ReactNode;
}

export function AccountFrame({ email, current, children }: Props) {
  const t = useTranslations("account");
  const item = "pb-3 desktop:pb-0";
  const on =
    "-mb-px border-b-2 border-ink font-medium desktop:-ms-3 desktop:mb-0 desktop:border-b-0 desktop:border-s-2 desktop:ps-2.5";
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-16 desktop:pb-[120px]">
      <h1 className={TITLE}>{t("title")}</h1>
      <p className="mt-3 mb-[26px] text-[13.5px] break-words text-mute">
        {t("who", { email: ltr(email) })}
      </p>
      <div className="items-start desktop:grid desktop:grid-cols-[200px_minmax(0,1fr)] desktop:gap-16">
        <nav aria-label={t("menu")}>
          <ul className="mb-6 flex flex-wrap gap-x-[18px] border-b border-line text-[14.5px] desktop:mb-0 desktop:grid desktop:gap-3 desktop:border-b-0 desktop:text-[15px]">
            {PARTS.map(([part, href]) => (
              <li key={part} className={part === current ? `${item} ${on}` : item}>
                <Link href={href} aria-current={part === current ? "page" : undefined}>
                  {t(part)}
                </Link>
              </li>
            ))}
            <li className={item}>
              <SignOut />
            </li>
          </ul>
        </nav>
        <div>{children}</div>
      </div>
    </div>
  );
}

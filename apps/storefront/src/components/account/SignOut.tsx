"use client";
// "Sign out" in the account's menu (feature 003, FR-033): the session and the bag leave this
// device, and the sign-in page says so.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { signOut } from "@/lib/account/client";
import { paths } from "@/lib/routes";

export function SignOut() {
  const t = useTranslations("account");
  const locale = useLocale();
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-start"
      onClick={() => {
        void signOut(locale).then(() => {
          router.replace(`/${locale}${paths.signIn}?out=1`);
        });
      }}
    >
      {t("signOut")}
    </button>
  );
}

// The emailed sign-in link (feature 003, FR-033; contracts/routes.md):
// `?email=…&key=…&next=…&save=…`. The page signs in from the browser, so a mail scanner opening
// the link uses nothing. Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignInLink } from "@/components/account/SignInLink";
import { pageLocale } from "@/i18n/segment";
import { oneText, sitePath } from "@/lib/account/paths";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "account.signIn" });
  return { title: t("title"), ...privatePage() };
}

export default async function SignInLinkPage({ searchParams }: Props) {
  const asked = await searchParams;
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-16 desktop:pb-[120px]">
      <div className="mx-auto max-w-[440px]">
        <SignInLink
          email={oneText(asked.email, 254) ?? ""}
          linkKey={oneText(asked.key, 200) ?? ""}
          next={sitePath(oneText(asked.next)) ?? undefined}
          save={oneText(asked.save, 100)}
        />
      </div>
    </div>
  );
}

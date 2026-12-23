// Signing in (feature 003, FR-033; contracts/routes.md): `?next=` (a path on this site only) is
// where the emailed link leads back to, and `?save=` a piece saved to the wishlist once in, named
// in the note above the form. `?out=1` says the shopper is signed out. Never indexed or cached
// (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignIn } from "@/components/account/SignIn";
import { pageLocale } from "@/i18n/segment";
import { oneText, sitePath } from "@/lib/account/paths";
import { pageCatalogue } from "@/lib/catalog/snapshot";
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

export default async function SignInPage({ params, searchParams }: Props) {
  const locale = pageLocale((await params).locale);
  const asked = await searchParams;
  const t = await getTranslations({ locale, namespace: "account.signIn" });
  const next = sitePath(oneText(asked.next)) ?? undefined;
  const save = oneText(asked.save, 100);
  let note: string | undefined;
  if (save !== undefined) {
    const piece = (await pageCatalogue(locale)).find((product) => product.id === save);
    note = piece === undefined ? t("savePiece") : t("saveNote", { name: piece.name });
  } else if (asked.out === "1") {
    note = t("signedOut");
  }
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-16 desktop:pb-[120px]">
      <div className="mx-auto max-w-[440px]">
        <SignIn next={next} save={save} note={note} />
      </div>
    </div>
  );
}

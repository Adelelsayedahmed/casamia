// "Sign-in link", to the email asked for, in the page's language (contracts/emails.md, FR-033,
// Adel's pick A, 23 Dec 2026): "Sign in" as a button, the link written out under it, that it
// works once within 30 minutes, and "ignore this email if you didn't ask". Every word is in
// messages/*.json.
import { customerText, type Locale } from "./format";
import { Button, Layout, MUTE, rule, SERIF, small } from "./layout";

export interface SignInLinkProps {
  locale: Locale;
  /** The site's sign-in link page with the email and key. */
  link: string;
}

export const signInLinkSubject = ({ locale }: Pick<SignInLinkProps, "locale">) =>
  customerText(locale)("signInLink.subject");

export function SignInLinkEmail(props: SignInLinkProps) {
  const { locale, link } = props;
  const t = customerText(locale);
  return (
    <Layout locale={locale} title={signInLinkSubject(props)}>
      <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>{t("signInLink.title")}</h1>
      <p>{t("signInLink.lead")}</p>
      <Button locale={locale} href={link} label={t("signInLink.button")} />
      <p style={{ ...small, color: MUTE }}>
        {t("signInLink.copy")}
        <br />
        <a
          href={link}
          dir="ltr"
          style={{ color: MUTE, wordBreak: "break-all", unicodeBidi: "isolate" }}
        >
          {link}
        </a>
      </p>
      <hr style={rule} />
      <p style={{ ...small, color: MUTE }}>{t("signInLink.ignore")}</p>
    </Layout>
  );
}

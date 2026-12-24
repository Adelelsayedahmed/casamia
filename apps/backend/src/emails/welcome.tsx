// "Welcome", to an address signed up from the footer, in its page's language (contracts/emails.md,
// FR-038, Adel's pick A, 24 Dec 2026): like the other emails, words and "Explore the shop" as a
// button, no photo; at the foot why it came, and "Unsubscribe" (FR-039). Every word is in
// messages/*.json.
import { customerText, type Locale } from "./format";
import { Button, Layout, MUTE, rule, SERIF, small } from "./layout";

export interface WelcomeProps {
  locale: Locale;
  email: string;
  /** The shop's home page in the address's language. */
  shop: string;
  /** The unsubscribe page with the address and its key. */
  unsubscribe: string;
}

export const welcomeSubject = ({ locale }: Pick<WelcomeProps, "locale">) =>
  customerText(locale)("welcome.subject");

export function WelcomeEmail(props: WelcomeProps) {
  const { locale, email, shop, unsubscribe } = props;
  const t = customerText(locale);
  return (
    <Layout locale={locale} title={welcomeSubject(props)}>
      <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>{t("welcome.title")}</h1>
      <p>{t("welcome.lead")}</p>
      <Button locale={locale} href={shop} label={t("welcome.button")} />
      <hr style={rule} />
      <p style={{ ...small, color: MUTE }}>
        {/* The address in its own direction (U+2068 … U+2069) inside an Arabic line. */}
        {t("welcome.foot", { email: `\u2068${email}\u2069` })}{" "}
        <a href={unsubscribe} style={{ color: MUTE }}>
          {t("welcome.unsubscribe")}
        </a>
      </p>
    </Layout>
  );
}

// "Cancellation declined", to the customer in the checkout's language (contracts/emails.md, FR-023,
// FR-027, Adel's pick A, 22 Dec 2026): that the order goes on, WhatsApp for questions, and "View
// your order". Every word is in messages/*.json.
import { customerText, type Locale } from "./format";
import { Button, Foot, Layout, SERIF } from "./layout";
import { Linked } from "./linked";

export interface CancelDeclinedProps {
  locale: Locale;
  number: number;
  /** The order's private page. */
  link: string;
}

export const cancelDeclinedSubject = ({
  locale,
  number,
}: Pick<CancelDeclinedProps, "locale" | "number">) =>
  customerText(locale)("cancelDeclined.subject", { number });

export function CancelDeclinedEmail(props: CancelDeclinedProps) {
  const { locale, number, link } = props;
  const t = customerText(locale);
  return (
    <Layout locale={locale} title={cancelDeclinedSubject(props)}>
      <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>{t("cancelDeclined.title")}</h1>
      <p>
        <Linked locale={locale} text={t("cancelDeclined.lead", { number })} />
      </p>
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}

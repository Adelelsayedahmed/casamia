// "Cancellation request received", to the customer in the checkout's language (contracts/emails.md,
// FR-022, FR-027, Adel's pick A, 22 Dec 2026): a short letter that the team will reply, the
// reason the customer gave, and "View your order". Every word is in messages/*.json.
import { customerText, type Locale } from "./format";
import { Button, Foot, Layout, LINE, SERIF } from "./layout";

export interface CancelRequestReceivedProps {
  locale: Locale;
  number: number;
  /** As the customer wrote it; null when none was given. */
  reason: string | null;
  /** The order's private page. */
  link: string;
}

export const cancelRequestReceivedSubject = ({
  locale,
  number,
}: Pick<CancelRequestReceivedProps, "locale" | "number">) =>
  customerText(locale)("cancelReceived.subject", { number });

export function CancelRequestReceivedEmail(props: CancelRequestReceivedProps) {
  const { locale, number, reason, link } = props;
  const t = customerText(locale);
  return (
    <Layout locale={locale} title={cancelRequestReceivedSubject(props)}>
      <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>{t("cancelReceived.title")}</h1>
      <p>{t("cancelReceived.lead", { number })}</p>
      {reason === null ? null : (
        <p
          style={{
            borderInlineStart: `2px solid ${LINE}`,
            paddingInlineStart: "12px",
            fontStyle: "italic",
          }}
        >
          {/* In its own direction (U+2068 … U+2069): an English reason in an Arabic email keeps
          its full stop at its end, as the team's email does with its own span. */}
          {t("cancelReceived.reason", { reason: `\u2068${reason}\u2069` })}
        </p>
      )}
      <Button locale={locale} href={link} label={t("common.view")} />
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}

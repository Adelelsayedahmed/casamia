// "Payment requested", to the customer in the checkout's language (feature 004, contracts/emails.md,
// FR-008, FR-022, Adel's pick A, 25 Dec 2026): the amount and why, what is left to pay on delivery,
// "Pay EGP 25,547" to the request's own page, until when its link works, and the order's page. The
// message the team sends on WhatsApp says the same. Every word is in messages/*.json.
import { customerText, dayMonthYear, dayMonth, firstName, type Locale, money } from "./format";
import { Button, Foot, Layout, SERIF, small } from "./layout";
import { Linked } from "./linked";

export interface PaymentRequestedProps {
  locale: Locale;
  number: number;
  name: string;
  amount: number;
  /** What is left to pay on delivery once this is paid; 0 when it asks for everything. */
  rest: number;
  /** The last day the link works, YYYY-MM-DD. */
  until: string;
  /** The request's page. */
  payLink: string;
  /** The order's private page. */
  link: string;
}

/** The rest line needs a number above 0; a request for everything has none. */
const restKey = (rest: number, key: string) => (rest === 0 ? `${key}Full` : key);

/** The message "Send on WhatsApp" opens in the team's own WhatsApp (Adel's pick B). */
export function whatsappText(props: Omit<PaymentRequestedProps, "link">): string {
  const { locale, rest } = props;
  return customerText(locale)(`paymentRequested.${restKey(rest, "whatsapp")}`, {
    name: firstName(props.name),
    number: String(props.number),
    amount: money(props.amount, locale),
    rest: money(rest, locale),
    until: dayMonth(props.until, locale),
    link: props.payLink,
  });
}

export const paymentRequestedSubject = ({
  locale,
  number,
}: Pick<PaymentRequestedProps, "locale" | "number">) =>
  customerText(locale)("paymentRequested.subject", { number: String(number) });

export function PaymentRequestedEmail(props: PaymentRequestedProps) {
  const { locale } = props;
  const t = customerText(locale);
  const amount = money(props.amount, locale);
  return (
    <Layout locale={locale} title={paymentRequestedSubject(props)}>
      <h1 style={{ font: `300 38px/1.1 ${SERIF}`, margin: 0 }}>{paymentRequestedSubject(props)}</h1>
      <p>
        {t(`paymentRequested.${restKey(props.rest, "lead")}`, {
          name: firstName(props.name),
          amount,
          rest: money(props.rest, locale),
        })}
      </p>
      <Button
        locale={locale}
        href={props.payLink}
        label={t("paymentRequested.button", { amount })}
      />
      <p style={small}>
        <Linked
          locale={locale}
          text={t("paymentRequested.until", { until: dayMonthYear(props.until, locale) })}
        />
      </p>
      <p>
        <a href={props.link} style={{ color: "inherit" }}>
          {t("common.view")}
        </a>
      </p>
      <Foot locale={locale} text={t("common.foot")} />
    </Layout>
  );
}

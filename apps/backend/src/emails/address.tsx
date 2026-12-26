// Where an order goes, in an email to the customer: the name, the mobile and the address as they gave it.
import { formatMobile } from "@casamia/phone";
import type { OrderView } from "../lib/order-view";
import { customerText, type Locale } from "./format";

interface Props {
  locale: Locale;
  order: Pick<OrderView, "address" | "contact">;
  /** The governorate's name in the email's language. */
  governorate: string;
}

export function DeliveryAddress({ locale, order: { address: a, contact }, governorate }: Props) {
  const t = customerText(locale);
  const comma = t("orderPlaced.comma");
  const street = [
    a.street,
    t("orderPlaced.building", { value: a.building }),
    ...(a.floor === null ? [] : [t("orderPlaced.floor", { value: a.floor })]),
    ...(a.apartment === null ? [] : [t("orderPlaced.apartment", { value: a.apartment })]),
  ].join(comma);
  return (
    <p style={{ margin: 0 }}>
      {contact.name}
      <br />
      <span dir="ltr">{formatMobile(contact.mobile)}</span>
      <br />
      {street}
      <br />
      {[a.city, governorate].join(comma)}
      {a.landmark === null ? null : (
        <>
          <br />
          {a.landmark}
        </>
      )}
    </p>
  );
}

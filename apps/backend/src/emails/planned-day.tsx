// The agreed delivery day in an email, large, with its hours and the courier who brings it (feature 005,
// FR-011, FR-012): in "Delivery day", and in "Ready" when a day was already set.
import type { DeliveryView } from "../lib/order-view";
import { customerText, type Locale } from "./format";
import { SERIF, small } from "./layout";
import { longDay, timeText } from "./slot";

export function PlannedDay({ locale, delivery }: { locale: Locale; delivery: DeliveryView }) {
  const t = customerText(locale);
  const { day, from, to, courier } = delivery;
  return (
    <>
      <p style={{ font: `400 27px/1.2 ${SERIF}`, margin: "18px 0 0" }}>{longDay(day, locale)}</p>
      {from !== null && to !== null && (
        <p style={{ margin: "4px 0 0" }}>
          {t("deliveryDay.between", { from: timeText(from, locale), to: timeText(to, locale) })}
        </p>
      )}
      {courier !== null && (
        <p style={{ ...small, margin: "10px 0 0" }}>
          {courier.name === null
            ? t("deliveryDay.byCourier")
            : t("deliveryDay.courier", { courier: courier.name })}
          {courier.link !== null && (
            <>
              {" "}
              <a href={courier.link} style={{ color: "inherit" }}>
                {t("deliveryDay.follow")}
              </a>
            </>
          )}
        </p>
      )}
    </>
  );
}

// Checkout's payment (feature 004, FR-001; docs/homepage-design.md "Paying online", question 1 A):
// "Pay online" first and picked, on Paymob's page, with the ways the shop switched on under it;
// cash on delivery after it, with the fixed note that the team may ask for a payment first
// (feature 003, FR-012). Without a way switched on (paying online off, or Paymob not set up), cash
// on delivery alone.
import { useTranslations } from "next-intl";
import type { OnlineWay } from "@/lib/bag/schema";
import { useWayName } from "./useWayName";

export type PayWay = "online" | "cash_on_delivery";

interface Props {
  ways: OnlineWay[];
  picked: PayWay;
  onPick: (way: PayWay) => void;
}

export function PaymentChoice({ ways, picked, onPick }: Props) {
  const t = useTranslations("checkout");
  const wayName = useWayName();
  const option = (way: PayWay, title: string, note: string, more?: React.ReactNode) => (
    <label
      key={way}
      className={`mt-3.5 flex cursor-pointer items-start gap-3.5 border p-[18px] ${picked === way ? "border-ink" : "border-line"}`}
    >
      <input
        type="radio"
        name="payment"
        value={way}
        checked={picked === way}
        onChange={() => {
          onPick(way);
        }}
        className="mt-[3px] size-[18px] flex-none accent-ink"
      />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="mt-1 block text-[14px]">{note}</span>
        {more}
      </span>
    </label>
  );
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="p-0">
        <h2 className="font-serif text-[27px] leading-[1.15] font-normal">{t("payment")}</h2>
      </legend>
      {ways.length > 0 &&
        option(
          "online",
          t("online"),
          t("onlineNote"),
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {ways.map((way) => (
              <li key={way} className="border border-line bg-paper px-2 py-0.5 text-[12.5px]">
                {wayName(way)}
              </li>
            ))}
          </ul>,
        )}
      {option("cash_on_delivery", t("cod"), t("codNote"))}
    </fieldset>
  );
}

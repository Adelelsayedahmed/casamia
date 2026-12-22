// Checkout's payment (feature 003, FR-012, docs/decisions.md "Checkout"): cash on delivery, the
// only way to pay until Paymob comes (feature 004), and the fixed note that the team may ask for a
// payment first.
import { useTranslations } from "next-intl";

export function CashNote() {
  const t = useTranslations("checkout");
  return (
    <section aria-labelledby="checkout-payment">
      <h2 id="checkout-payment" className="font-serif text-[27px] leading-[1.15] font-normal">
        {t("payment")}
      </h2>
      <div className="mt-3.5 flex items-start gap-3.5 border border-ink p-[18px]">
        <span
          aria-hidden="true"
          className="mt-[3px] grid size-[18px] flex-none place-items-center rounded-full border border-ink after:size-2 after:rounded-full after:bg-ink after:content-['']"
        />
        <div>
          <p className="font-medium">{t("cod")}</p>
          <p className="mt-1 text-[14px]">{t("codNote")}</p>
        </div>
      </div>
    </section>
  );
}

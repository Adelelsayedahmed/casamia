// The governorate and its delivery fee (feature 003, FR-011, research R5; docs/homepage-design.md
// "Checkout and the order page", question 2 A): the 27 in the page's language. A governorate with
// a fee shows it once for the whole order, 0 as "Free". One without a fee says so and offers
// WhatsApp; checkout then hides "Place order". When none has a fee, online orders are not open yet.
import { useLocale, useTranslations } from "next-intl";
import type { GovernorateFee as Fee } from "@/lib/checkout/schema";
import { formatPrice } from "@/lib/format/price";
import { whatsAppHref } from "@/lib/whatsapp";
import { fieldLine } from "@/components/booking/fields";

interface Props {
  fees: Fee[];
  value: string;
  onChange: (code: string) => void;
  error: string | undefined;
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
}

/** Whether "Place order" can be offered for the governorate picked ("" for none yet). */
export const canOrderTo = (fees: Fee[], code: string): boolean =>
  fees.some((fee) => fee.fee !== null) &&
  (code === "" || fees.find((fee) => fee.code === code)?.fee !== null);

export function GovernorateFee({ fees, value, onChange, error, whatsApp }: Props) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const nameOf = (fee: Fee) => (locale === "ar" ? fee.nameAr : fee.nameEn);
  const picked = fees.find((fee) => fee.code === value);
  const open = fees.some((fee) => fee.fee !== null);

  const notice = (text: string, message: string) => (
    <div className="mt-3.5 bg-paper2 px-[18px] py-4 text-[14.5px] break-words">
      <p>{text}</p>
      {whatsApp !== "" && (
        <a
          href={whatsAppHref(whatsApp, message)}
          className="mt-2.5 inline-block border-b border-current font-medium"
        >
          {t("whatsApp")}
        </a>
      )}
    </div>
  );

  return (
    <div className="mb-[22px] desktop:col-span-2">
      <label htmlFor="checkout-governorate" className="mb-1 block text-[12.5px] text-mute">
        {t("governorate")}
      </label>
      <select
        id="checkout-governorate"
        name="governorate"
        value={value}
        autoComplete="address-level1"
        aria-invalid={error !== undefined}
        aria-describedby={error === undefined ? undefined : "checkout-governorate-error"}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={`${fieldLine} ${value === "" ? "text-mute" : ""}`}
      >
        <option value="" disabled>
          {t("choose")}
        </option>
        {fees.map((fee) => (
          <option key={fee.code} value={fee.code} className="text-ink">
            {nameOf(fee)}
          </option>
        ))}
      </select>
      {error !== undefined && (
        <p id="checkout-governorate-error" className="mt-1.5 text-[13px] text-ink">
          {error}
        </p>
      )}
      {!open ? (
        notice(t("notOpen"), t("whatsAppAny"))
      ) : picked === undefined ? null : picked.fee === null ? (
        notice(
          t("noFee", { governorate: nameOf(picked) }),
          t("whatsAppTo", { governorate: nameOf(picked) }),
        )
      ) : (
        <p className="mt-2.5 text-[14px]">
          {t("fee", {
            governorate: nameOf(picked),
            fee: picked.fee === 0 ? t("free") : formatPrice(picked.fee, locale),
          })}
        </p>
      )}
    </div>
  );
}

"use client";
// Checkout's delivery address (feature 003, FR-009, D17 A): the governorate with its fee, then the
// city or area, street and building, and the optional floor, apartment and landmark. Long names
// and landmarks wrap on a phone.
import { useTranslations } from "next-intl";
import { TextField } from "@/components/booking/fields";
import type { Address } from "@/lib/bag/schema";
import type { DetailField } from "@/lib/checkout/details";
import type { GovernorateFee as Fee } from "@/lib/checkout/schema";
import { errorKey, type FieldErrors, GRID, MOST, SECTION, TITLE } from "./fields";
import { GovernorateFee } from "./GovernorateFee";

interface Props {
  fees: Fee[];
  governorate: string;
  onGovernorate: (code: string) => void;
  errors: FieldErrors;
  /** The address saved on the bag, if any. */
  saved: Address | null;
  whatsApp: string;
}

const PARTS = [
  ["city", "address-level2"],
  ["street", "address-line1"],
  ["building", "off"],
  ["floor", "off"],
  ["apartment", "off"],
  ["landmark", "off"],
] as const;

export function AddressFields({
  fees,
  governorate,
  onGovernorate,
  errors,
  saved,
  whatsApp,
}: Props) {
  const t = useTranslations("checkout");
  const error = (field: DetailField) =>
    errors[field] === true ? t(`errors.${errorKey(field)}`) : undefined;
  return (
    <section aria-labelledby="checkout-address" className={SECTION}>
      <h2 id="checkout-address" className={TITLE}>
        {t("address")}
      </h2>
      <div className={GRID}>
        <GovernorateFee
          fees={fees}
          value={governorate}
          onChange={onGovernorate}
          error={error("governorate")}
          whatsApp={whatsApp}
        />
        {PARTS.map(([part, autoComplete]) => (
          <div key={part} className={part === "landmark" ? "desktop:col-span-2" : undefined}>
            <TextField
              id={`checkout-${part}`}
              name={part}
              label={t(part)}
              autoComplete={autoComplete}
              maxLength={MOST}
              defaultValue={saved?.[part] ?? ""}
              error={error(part)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

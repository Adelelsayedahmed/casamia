"use client";
// Checkout's contact (feature 003, FR-009, FR-010): the full name, one mobile with the booking
// drawer's country list (Egypt first) and its digits-only field, and the email the confirmation
// goes to. Signed in, a saved address fills in the name and mobile (FR-035). Each message sits
// under its field.
import { useTranslations } from "next-intl";
import { TextField } from "@/components/booking/fields";
import type { DetailField } from "@/lib/checkout/details";
import type { DialCountry } from "@casamia/phone";
import { errorKey, type FieldErrors, GRID, MOST, SECTION, TITLE } from "./fields";
import { MobileField } from "./MobileField";

interface Props {
  errors: FieldErrors;
  country: DialCountry;
  onCountry: (country: DialCountry) => void;
  /** The email saved on the bag, or the account's. */
  email: string;
  /** A saved address's name and mobile (digits, for `country`), signed in. */
  name?: string;
  mobile?: string;
}

export function ContactFields({ errors, country, onCountry, email, name, mobile }: Props) {
  const t = useTranslations("checkout");
  const error = (field: DetailField) =>
    errors[field] === true ? t(`errors.${errorKey(field)}`) : undefined;

  return (
    <section aria-labelledby="checkout-contact" className={SECTION}>
      <h2 id="checkout-contact" className={TITLE}>
        {t("contact")}
      </h2>
      <div className={GRID}>
        <div className="desktop:col-span-2">
          <TextField
            id="checkout-name"
            name="name"
            label={t("name")}
            autoComplete="name"
            maxLength={MOST}
            defaultValue={name}
            error={error("name")}
          />
        </div>
        <MobileField
          id="checkout-mobile"
          label={t("mobile")}
          country={country}
          onCountry={onCountry}
          defaultValue={mobile}
          error={error("mobile")}
        />
        <div>
          <TextField
            id="checkout-email"
            name="email"
            label={t("email")}
            type="email"
            autoComplete="email"
            defaultValue={email}
            maxLength={254}
            aria-describedby="checkout-email-hint"
            error={error("email")}
          />
          <p id="checkout-email-hint" className="-mt-4 mb-[22px] text-[13px] text-mute">
            {t("emailHint")}
          </p>
        </div>
      </div>
    </section>
  );
}

"use client";
// Checkout's contact (feature 003, FR-009, FR-010): the full name, one mobile with the booking
// drawer's country list (Egypt first) and its digits-only field, and the email the confirmation
// goes to. Each message sits under its field.
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { CountryCode } from "@/components/booking/CountryCode";
import { TextField } from "@/components/booking/fields";
import type { DetailField } from "@/lib/checkout/details";
import { type DialCountry, longestNumber, mobileInput } from "@casamia/phone";
import { errorKey, type FieldErrors, GRID, MOST, SECTION, TITLE } from "./fields";

interface Props {
  errors: FieldErrors;
  country: DialCountry;
  onCountry: (country: DialCountry) => void;
  /** The email saved on the bag, if any. */
  email: string;
}

export function ContactFields({ errors, country, onCountry, email }: Props) {
  const t = useTranslations("checkout");
  // What the mobile field holds, and the longest number of a country picked outside Egypt once it
  // is known: the field takes no more digits than a number can have (as the booking drawer's).
  const typed = useRef("");
  const [longest, setLongest] = useState<{ code: string; digits: number } | null>(null);
  useEffect(() => {
    const code = country.code;
    if (code === "20") return;
    void longestNumber(code).then((digits) => {
      setLongest({ code, digits });
    });
  }, [country.code]);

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
            error={error("name")}
          />
        </div>
        <TextField
          id="checkout-mobile"
          name="mobile"
          label={t("mobile")}
          prefix={<CountryCode value={country} onChange={onCountry} />}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          onChange={(event) => {
            // Digits only, and no more than the number can have; the caret stays put.
            const field = event.target;
            const next = mobileInput(
              field.value,
              field.selectionStart as number,
              typed.current,
              country.code,
              longest?.code === country.code ? longest.digits : undefined,
            );
            typed.current = next.value;
            if (next.value === field.value) return;
            field.value = next.value;
            field.setSelectionRange(next.caret, next.caret);
          }}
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

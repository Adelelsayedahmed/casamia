"use client";
// One mobile with the booking drawer's country list (Egypt first) and its digits-only field
// (feature 003, FR-010): checkout's, and a saved address's (FR-035). The field takes no more
// digits than a number of the country picked can have, once its longest is known.
import { useEffect, useRef, useState } from "react";
import { CountryCode } from "@/components/booking/CountryCode";
import { TextField } from "@/components/booking/fields";
import { type DialCountry, longestNumber, mobileInput } from "@casamia/phone";

interface Props {
  id: string;
  label: string;
  country: DialCountry;
  onCountry: (country: DialCountry) => void;
  /** The number to start with, as the field shows it (digits). */
  defaultValue?: string;
  error: string | undefined;
}

export function MobileField({ id, label, country, onCountry, defaultValue = "", error }: Props) {
  const typed = useRef(defaultValue);
  const [longest, setLongest] = useState<{ code: string; digits: number } | null>(null);
  useEffect(() => {
    const code = country.code;
    if (code === "20") return;
    void longestNumber(code).then((digits) => {
      setLongest({ code, digits });
    });
  }, [country.code]);

  return (
    <TextField
      id={id}
      name="mobile"
      label={label}
      prefix={<CountryCode value={country} onChange={onCountry} />}
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      defaultValue={defaultValue}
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
      error={error}
    />
  );
}

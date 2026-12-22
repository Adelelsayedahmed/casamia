// The country code before the booking drawer's mobile field (Adel, 12 Dec 2026): it shows the
// code picked ("+20" to start with, as in the mockup) and a small arrow, and opens the device's
// own list of countries: Egypt and the short list, then "Other countries". Picking that loads
// every other country, on demand; they then sit by name under "Other countries", and the list
// opens again where the browser allows it, so the visitor picks one. The names are the browser's,
// in the page's language.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { type DialCountry, dialCountries, otherDialCountries } from "@casamia/phone";

interface Props {
  value: DialCountry;
  onChange: (country: DialCountry) => void;
}

/** The list's entry that loads the other countries. */
const OTHERS = "others";

// "+966" reads left to right inside an Arabic line too (Unicode isolates).
const ltr = (text: string) => `\u2066${text}\u2069`;

export function CountryCode({ value, onChange }: Props) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const list = useRef<HTMLSelectElement>(null);
  const [others, setOthers] = useState<DialCountry[]>([]);

  // Once the other countries are in the list, open it again for the visitor to pick one.
  useEffect(() => {
    if (others.length === 0) return;
    try {
      list.current?.showPicker();
    } catch {
      // Some browsers cannot open a list by themselves; the visitor opens it.
    }
  }, [others]);

  const names = new Intl.DisplayNames(locale, { type: "region" });
  // Every region in the lists has a name.
  const named = (countries: readonly DialCountry[]) =>
    countries.map((country) => ({ ...country, name: names.of(country.region) as string }));
  const option = (country: DialCountry & { name: string }) => (
    <option key={country.region} value={country.region}>
      {`${country.name} ${ltr(`+${country.code}`)}`}
    </option>
  );
  const rest = named(others).sort((a, b) => a.name.localeCompare(b.name, locale));

  return (
    <span className="relative inline-flex shrink-0 items-baseline gap-1.5 has-focus-visible:outline has-focus-visible:outline-offset-3 has-focus-visible:outline-ink">
      <span aria-hidden="true">+{value.code}</span>
      <svg width="8" height="5" viewBox="0 0 8 5" aria-hidden="true" className="self-center">
        <path d="M1 1l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.1" />
      </svg>
      {/* The list itself lies unseen over the code and arrow, a little taller, so it is easy to
          tap; the outline above shows its focus. */}
      <select
        ref={list}
        name="country"
        aria-label={t("country")}
        value={value.region}
        onChange={(event) => {
          const picked = [...dialCountries, ...others].find((c) => c.region === event.target.value);
          if (picked !== undefined) {
            onChange(picked);
            return;
          }
          // "Other countries": the country picked before stays until the visitor picks another.
          otherDialCountries().then(setOthers, () => {
            // Not loaded (the visitor is offline, say): the entry stays, to try again.
          });
        }}
        className="absolute inset-x-0 -inset-y-2 cursor-pointer text-base opacity-0 focus-visible:outline-none"
      >
        {named(dialCountries).map(option)}
        {rest.length === 0 ? (
          <option value={OTHERS}>{t("otherCountries")}</option>
        ) : (
          <optgroup label={t("otherCountries")}>{rest.map(option)}</optgroup>
        )}
      </select>
    </span>
  );
}

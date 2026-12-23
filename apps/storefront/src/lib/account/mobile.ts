// A saved mobile (E.164) as the mobile field shows it (feature 003, FR-035): Egypt's with its 0, a
// number of a country in the short list after its code, and any other with its own code after 00,
// which the field takes as it is.
import { type DialCountry, dialCountries } from "@casamia/phone";

const EGYPT = dialCountries[0] as DialCountry;
// "+1" is the US's and Canada's; the US comes first in the list.
const byLongestCode = [...dialCountries].sort((a, b) => b.code.length - a.code.length);

export function mobileParts(e164: string): { country: DialCountry; digits: string } {
  if (!/^\+\d+$/.test(e164)) return { country: EGYPT, digits: "" };
  if (e164.startsWith("+20")) return { country: EGYPT, digits: `0${e164.slice(3)}` };
  const country = byLongestCode.find((c) => e164.startsWith(`+${c.code}`));
  return country === undefined
    ? { country: EGYPT, digits: `00${e164.slice(1)}` }
    : { country, digits: e164.slice(country.code.length + 1) };
}

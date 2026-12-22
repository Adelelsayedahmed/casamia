// Mobile numbers (research R14, data-model.md Consultation request.mobile).
// Egypt: 10 digits after +20, starting with 10, 11, 12 or 15. People write them with a leading 0,
// with +20, 0020 or 20, with spaces or dashes, and with Arabic digits on an Arabic keyboard; all of
// those are accepted.
// Other countries (Adel, 12 Dec 2026): the booking drawer has a country code list. A number from
// another country is checked by its length: 8 to 15 digits with its country code (E.164), and
// then a length that its own country uses (`mobileLengthFits`).
// The codes of the countries outside the short list come from libphonenumber-js, loaded on demand,
// when the visitor picks "Other countries".

import { western } from "./digits";

/** A country in the list: its ISO region ("EG") and its country code ("20"). */
export interface DialCountry {
  region: string;
  code: string;
}

/**
 * The countries at the top of the booking drawer's list, in its order: Egypt first, then the Gulf,
 * the Levant, and Europe and North America (Adel, 12 Dec 2026). Their names come from the browser,
 * in the page's language. "Other countries" follows them, and loads every other country.
 */
export const dialCountries: readonly DialCountry[] = [
  { region: "EG", code: "20" },
  { region: "SA", code: "966" },
  { region: "AE", code: "971" },
  { region: "KW", code: "965" },
  { region: "QA", code: "974" },
  { region: "BH", code: "973" },
  { region: "OM", code: "968" },
  { region: "JO", code: "962" },
  { region: "LB", code: "961" },
  { region: "GB", code: "44" },
  { region: "US", code: "1" },
  { region: "CA", code: "1" },
  { region: "DE", code: "49" },
  { region: "FR", code: "33" },
  { region: "IT", code: "39" },
];

/** Every country outside the short list, with its code. The library is loaded only when asked. */
export async function otherDialCountries(): Promise<DialCountry[]> {
  const { getCountries, getCountryCallingCode } = await import("libphonenumber-js/min");
  const listed = new Set(dialCountries.map((country) => country.region));
  return getCountries()
    .filter((region) => !listed.has(region))
    .map((region) => ({ region, code: getCountryCallingCode(region) }));
}

/** The typed text with Western digits, without spaces and dashes. */
function plain(input: string): string {
  return western(input).replace(/[\s-]/g, "");
}

/**
 * What the mobile field keeps of typed or pasted text (Adel, 12 Dec 2026): digits only, with
 * Arabic digits as Western ones. The country code comes from the list, so a "+" is dropped; a
 * pasted or auto-filled number that starts with "+" and the code picked loses that code too, or
 * it would count twice.
 */
export function mobileDigits(text: string, code: string): string {
  const typed = western(text).trimStart();
  const own = `+${code}`;
  return (typed.startsWith(own) ? typed.slice(own.length) : typed).replace(/\D/g, "");
}

/** The most digits an E.164 number has, with its country code. */
const E164_DIGITS = 15;

/**
 * The most digits a number of this country code has, without the code (Adel, 12 Dec 2026): 10
 * for +966, 8 for +965. From libphonenumber-js, loaded on demand; it is the longest of every kind
 * of number in the country, not only mobiles. If it cannot be loaded, what E.164 leaves.
 */
export async function longestNumber(code: string): Promise<number> {
  const most = E164_DIGITS - code.length;
  try {
    const { validatePhoneNumberLength } = await import("libphonenumber-js/min");
    for (let digits = most; digits > 1; digits--) {
      if (validatePhoneNumberLength(`+${code}${"9".repeat(digits)}`) !== "TOO_LONG") return digits;
    }
  } catch {
    // Not loaded: the E.164 limit below.
  }
  return most;
}

/**
 * The most digits the mobile field takes for what is typed so far (Adel, 12 Dec 2026). Egypt: its
 * 10 digits, after whatever people write before them (00 and 20, 20, the 0 they dial). A number
 * that starts with 00 and another country's code: the E.164 limit. A country picked in the list:
 * its longest number (`longest`, once known; the E.164 limit until then), and the 0 people dial.
 */
export function mobileMost(digits: string, code: string, longest?: number): number {
  const own = digits.startsWith("00");
  if (own ? digits.startsWith("0020") : code === "20") {
    // The whole match always exists: every part of the pattern is optional.
    return (/^(00)?(20)?0?/.exec(digits) as RegExpExecArray)[0].length + 10;
  }
  if (own) return 2 + E164_DIGITS;
  return (longest ?? E164_DIGITS - code.length) + (digits.startsWith("0") ? 1 : 0);
}

/**
 * What the mobile field holds after the visitor types or pastes (Adel, 12 Dec 2026): digits only
 * (`mobileDigits`), and no more than the number can have (`mobileMost`). One digit typed into a
 * full field is refused, wherever it was typed; a longer paste is cut at its end. `caret` is where
 * the visitor is typing, `before` what the field held before the change.
 */
export function mobileInput(
  text: string,
  caret: number,
  before: string,
  code: string,
  longest?: number,
): { value: string; caret: number } {
  const kept = mobileDigits(text, code);
  const at = mobileDigits(text.slice(0, caret), code).length;
  const most = mobileMost(kept, code, longest);
  if (kept.length <= most) return { value: kept, caret: at };
  if (kept.length === before.length + 1) return { value: before, caret: at - 1 };
  return { value: kept.slice(0, most), caret: Math.min(at, most) };
}

/** The E.164 form ("+201012345678") of an Egyptian mobile number, or null if it is not one. */
export function egyptMobile(input: string): string | null {
  const national = plain(input)
    .replace(/^(\+|00)?20/, "")
    .replace(/^0/, "");
  return /^1[0125]\d{8}$/.test(national) ? `+20${national}` : null;
}

/**
 * The E.164 form of a mobile number, or null if it is not one. `code` is the country code picked
 * in the list ("20"). A number that starts with 00 (or +, which the booking drawer's field does
 * not let through) carries its own country code, whatever is picked. An Egyptian number always
 * gets the Egyptian check; any other needs 8 to 15 digits in all.
 */
export function mobileNumber(input: string, code: string): string | null {
  const text = plain(input);
  const own = /^(\+|00)/.test(text);
  if (!own && code === "20") return egyptMobile(text);
  const digits = own ? text.replace(/^(\+|00)/, "") : code + text.replace(/^0/, "");
  if (digits.startsWith("20")) return egyptMobile(`+${digits}`);
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

/**
 * Whether a number from outside Egypt (E.164, as `mobileNumber` gives it) has a length its country
 * uses (Adel, 12 Dec 2026): "+966" with 9 digits, not 6 or 12. The countries' lengths come from
 * libphonenumber-js, loaded on demand. They cover every kind of number in the country, not only
 * mobiles. If they cannot be loaded (the visitor is offline, say), the number passes on its
 * overall length alone.
 */
export async function mobileLengthFits(e164: string): Promise<boolean> {
  try {
    const { validatePhoneNumberLength } = await import("libphonenumber-js/min");
    return validatePhoneNumberLength(e164) === undefined;
  } catch {
    return true;
  }
}

/**
 * A mobile as people read it. An Egyptian one, however it was typed: "+20 10 1234 5678". An E.164
 * number that starts with the code picked (`code`), or with the code of a country in the short
 * list: its code, then the number ("+966 512345678"). Other text comes back as it was.
 */
export function formatMobile(input: string, code?: string): string {
  const e164 = egyptMobile(input);
  if (e164 !== null) return e164.replace(/^\+20(\d{2})(\d{4})(\d{4})$/, "+20 $1 $2 $3");
  if (!/^\+\d+$/.test(input)) return input;
  const codes = [...(code === undefined ? [] : [code]), ...dialCountries.map((c) => c.code)];
  const found = codes.find((c) => input.startsWith(`+${c}`));
  return found === undefined ? input : `+${found} ${input.slice(found.length + 1)}`;
}

/**
 * Checkout's one mobile in E.164 (feature 003, FR-010, research R6), as the backend checks it
 * again: an Egyptian mobile however it is written (with or without its 0, 20, +20 or 0020), or a
 * number with its own country code ("+971 50 123 4567") whose length its country uses. Arabic
 * digits, spaces and dashes are accepted. Anything else gives null.
 */
export async function toE164(input: string): Promise<string | null> {
  const e164 = mobileNumber(input, "20");
  if (e164 === null || e164.startsWith("+20")) return e164;
  return (await mobileLengthFits(e164)) ? e164 : null;
}

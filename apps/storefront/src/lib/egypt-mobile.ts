/** Removes spaces, the only separators people type (data-model.md `Booking request.mobile`). */
export function normaliseEgyptMobile(input: string): string {
  return input.replace(/\s+/g, "");
}

/** An Egyptian mobile number: optional leading 0, then 10/11/12/15 and 8 digits. */
export function isEgyptMobile(input: string): boolean {
  return /^0?1[0125]\d{8}$/.test(normaliseEgyptMobile(input));
}

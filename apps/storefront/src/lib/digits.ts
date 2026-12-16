// Numbers typed on an Arabic keyboard (the booking drawer's mobile, the shop's price filter).
const ARABIC_ZERO = 0x0660; // "٠"; the Arabic digits run ٠ to ٩

/** The text with its Arabic digits (٠ to ٩) as Western ones. */
export function western(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - ARABIC_ZERO));
}

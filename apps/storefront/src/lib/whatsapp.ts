/** A chat with the shop on WhatsApp (digits with the country code), with a message written if given. */
export function whatsAppHref(number: string, text?: string): string {
  return `https://wa.me/${number}${text === undefined ? "" : `?text=${encodeURIComponent(text)}`}`;
}

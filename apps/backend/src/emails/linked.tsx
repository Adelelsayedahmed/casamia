// Words of an email's text as links (contracts/emails.md): the texts stay plain sentences in
// messages/*.json, and an email says which of their words open what.
import type { ReactNode } from "react";
import { customerText, type Locale } from "./format";

/** Words of a text, each with the address it opens. */
export type Links = Readonly<Record<string, string>>;

/** A chat with the shop on the word "WhatsApp"; without a number (digits), the word stays plain. */
export const whatsAppLink = (number: string, locale: Locale): Links =>
  number === "" ? {} : { [customerText(locale)("common.whatsapp")]: `https://wa.me/${number}` };

/** The text with these words of it as links. */
export function withLinks(text: string, links: Links): ReactNode[] {
  const words = Object.keys(links);
  if (words.length === 0) return [text];
  // Split at the words, which are kept as parts of their own.
  return text.split(new RegExp(`(${words.join("|")})`)).map((part, at) => {
    const address = links[part];
    if (address === undefined) return part;
    return (
      <a key={at} href={address} style={{ color: "inherit" }}>
        {part}
      </a>
    );
  });
}

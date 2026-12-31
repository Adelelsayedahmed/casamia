// Words of an email's text as links (contracts/emails.md): the texts stay plain sentences in
// messages/*.json, and an email says which of their words open what. "WhatsApp" opens a chat with the
// shop in every one of them.
import { createContext, useContext } from "react";
import { customerText, type Locale } from "./format";

const WhatsApp = createContext("");
/** Around an email: the shop's WhatsApp number (digits), or "" for none; "WhatsApp" is then a word. */
export const WhatsAppNumber = WhatsApp.Provider;

/** The text with "WhatsApp" as a link, and any of its other words given with an address. */
export function Linked({
  locale,
  text,
  links = {},
}: {
  locale: Locale;
  text: string;
  links?: Readonly<Record<string, string>>;
}) {
  const number = useContext(WhatsApp);
  const all: Record<string, string> = {
    ...links,
    ...(number === ""
      ? {}
      : { [customerText(locale)("common.whatsapp")]: `https://wa.me/${number}` }),
  };
  const words = Object.keys(all);
  if (words.length === 0) return text;
  // Split at the words, which are kept as parts of their own.
  return text.split(new RegExp(`(${words.join("|")})`)).map((part, at) => {
    const address = all[part];
    if (address === undefined) return part;
    return (
      <a key={at} href={address} style={{ color: "inherit" }}>
        {part}
      </a>
    );
  });
}

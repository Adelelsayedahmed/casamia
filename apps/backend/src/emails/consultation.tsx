// What a visitor is told about their consultation, in the language they booked in (feature 005,
// contracts/emails.md, FR-023; texts chosen while Adel was away, docs/decisions.md): that the
// request came, and that it is confirmed, changed or cancelled, with the place, the day, the time
// and, once the team typed it, the address or the call's link. "WhatsApp" opens a chat with the shop.
// And the WhatsApp message the team opens once it is confirmed (FR-025). Times are said to be Egypt's,
// as a visitor may be abroad. Every word is in messages/*.json.
import type { ReactNode } from "react";
import type { Place } from "../modules/consultation/values";
import { customerText, firstName, type Locale } from "./format";
import { Foot, Layout, LINE, MUTE, SERIF } from "./layout";
import { Linked, WhatsAppNumber } from "./linked";
import { longDay, slotText, timeText } from "./slot";

export interface ConsultationProps {
  what: "received" | "confirmed" | "moved" | "cancelled";
  locale: Locale;
  name: string;
  place: Place;
  day: string;
  time: string;
  /** The address or the call's link; null until the team typed one. */
  where: string | null;
  /** The shop in the visitor's language. */
  shop: string;
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
}

/** The address or the call's link: what is typed after the link, such as a code, stays a text. */
function placeOf(where: string): ReactNode {
  const link = /^https:\/\/\S+/.exec(where)?.[0];
  if (link === undefined) return where;
  return (
    <>
      <a href={link} style={{ color: "inherit" }}>
        {link}
      </a>
      {where.slice(link.length)}
    </>
  );
}

export const consultationSubject = (
  props: Pick<ConsultationProps, "what" | "locale" | "day" | "time">,
) =>
  customerText(props.locale)(`consultation.${props.what}Subject`, {
    slot: slotText(props, props.locale),
  });

export function ConsultationEmail(props: ConsultationProps) {
  const { what, locale, place, day, time, where } = props;
  const t = customerText(locale);
  const name = firstName(props.name);
  const rows: [string, ReactNode][] = [
    [t("consultation.place"), t(`consultation.${place}`)],
    [t("consultation.day"), longDay(day, locale)],
    [t("consultation.time"), t("consultation.egyptTime", { time: timeText(time, locale) })],
  ];
  if (where !== null && what !== "cancelled") {
    rows.push([t(`consultation.${place === "video" ? "link" : "address"}`), placeOf(where)]);
  }
  return (
    <WhatsAppNumber value={props.whatsApp}>
      <Layout locale={locale} title={consultationSubject(props)}>
        <h1 style={{ font: `300 34px/1.15 ${SERIF}`, margin: 0 }}>
          {t(`consultation.${what}Title`, { name })}
        </h1>
        <p>
          <Linked
            locale={locale}
            text={t(`consultation.${what}Lead`, { name })}
            links={{ [t("consultation.bookAgain")]: props.shop }}
          />
        </p>
        <table
          role="presentation"
          cellPadding={0}
          cellSpacing={0}
          style={{ width: "100%", borderTop: `1px solid ${LINE}`, margin: "22px 0" }}
        >
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td
                  style={{
                    borderBottom: `1px solid ${LINE}`,
                    color: MUTE,
                    padding: "10px 0",
                    paddingInlineEnd: "16px",
                    width: "88px",
                    verticalAlign: "top",
                  }}
                >
                  {label}
                </td>
                <td
                  dir="auto"
                  style={{
                    borderBottom: `1px solid ${LINE}`,
                    padding: "10px 0",
                    textAlign: "start",
                    wordBreak: "break-word",
                  }}
                >
                  {value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(what === "confirmed" || what === "moved") && (
          <p>
            <Linked locale={locale} text={t("consultation.change")} />
          </p>
        )}
        <Foot locale={locale} text={t("common.foot")} />
      </Layout>
    </WhatsAppNumber>
  );
}

/** The message "Message on WhatsApp" opens in the team's own WhatsApp, for a confirmed one. */
export function consultationWhatsapp(
  props: Omit<ConsultationProps, "what" | "shop" | "whatsApp">,
): string {
  const { locale, name, place, where } = props;
  const t = customerText(locale);
  return [
    t("consultation.whatsapp", { name: firstName(name), slot: slotText(props, locale), place }),
    ...(where === null
      ? []
      : [t(`consultation.${place === "video" ? "whatsappLink" : "whatsappAddress"}`, { where })]),
    t("consultation.whatsappEnd"),
  ].join("\n\n");
}

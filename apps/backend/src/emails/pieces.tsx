// An order's pieces in an email to the customer: each with its photo, name, choices and how many of
// it when more than one, and what follows it, such as "Write a review".
import type { ReactNode } from "react";
import type { OrderViewLine } from "../lib/order-view";
import { sizeText } from "../lib/size-text";
import { customerText, type Locale } from "./format";
import { SERIF, small, TILE } from "./layout";

/** What was chosen of a piece: its options, and its size when made to measure. */
export const choicesOf = (locale: Locale, { options, customSize }: OrderViewLine): string[] => [
  ...options.map(({ value }) => value),
  ...(customSize === null
    ? []
    : [customerText(locale)("orderPlaced.customSize", { size: sizeText(customSize) })]),
];

export function Pieces({
  locale,
  lines,
  after,
}: {
  locale: Locale;
  lines: OrderViewLine[];
  after?: (line: OrderViewLine) => ReactNode;
}) {
  const t = customerText(locale);
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
      <tbody>
        {lines.map((line, at) => (
          <tr key={at}>
            <td style={{ width: "64px", padding: "0 0 12px", verticalAlign: "top" }}>
              {line.thumbnail === null ? (
                <div style={{ width: "64px", height: "64px", background: TILE }} />
              ) : (
                <img
                  src={line.thumbnail}
                  alt=""
                  width={64}
                  height={64}
                  style={{ display: "block", objectFit: "cover", background: TILE }}
                />
              )}
            </td>
            <td style={{ padding: "0 14px 12px", verticalAlign: "top" }}>
              <div style={{ font: `400 19px/1.2 ${SERIF}` }}>{line.title}</div>
              <div style={small}>
                {[
                  ...choicesOf(locale, line),
                  ...(line.quantity > 1
                    ? [t("orderPlaced.quantity", { count: line.quantity })]
                    : []),
                ].join(t("orderPlaced.comma"))}
              </div>
              {after?.(line)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

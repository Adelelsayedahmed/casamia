// An order's pieces in an email to the customer: each with its photo, name and choice, and what
// follows it, such as "Write a review".
import type { ReactNode } from "react";
import type { OrderViewLine } from "../lib/order-view";
import { customerText, type Locale } from "./format";
import { SERIF, small, TILE } from "./layout";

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
                {line.options.map((option) => option.value).join(t("orderPlaced.comma"))}
              </div>
              {after?.(line)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

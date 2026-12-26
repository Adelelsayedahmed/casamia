// The frame of the team's emails, plain and in English like the back office (D24, Adel's pick):
// a white sheet 600 px wide, a bold title, label and value rows, and one dark link.
import type { ReactNode } from "react";

export function TeamLayout({
  title,
  heading,
  rows,
  link,
  label,
  children,
}: {
  /** The email's subject. */
  title: string;
  heading: string;
  rows: [string, ReactNode][];
  /** Where it is in the back office. */
  link: string;
  label: string;
  children?: ReactNode;
}) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <meta charSet="utf-8" />
        <title>{title}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: "34px 0",
          background: "#fafafa",
          color: "#18181b",
          font: "14px/1.5 Inter, Arial, Helvetica, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: "600px",
            margin: "0 auto",
            background: "#fff",
            border: "1px solid #e4e4e7",
            padding: "28px 32px",
          }}
        >
          <b style={{ fontSize: "16px" }}>{heading}</b>
          <table role="presentation" cellPadding={0} cellSpacing={0} style={{ margin: "16px 0" }}>
            <tbody>
              {rows.map(([name, value]) => (
                <tr key={name}>
                  <td style={{ color: "#71717a", padding: "3px 12px 3px 0", width: "120px" }}>
                    {name}
                  </td>
                  <td style={{ padding: "3px 0" }}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {children}
          <a
            href={link}
            style={{
              display: "inline-block",
              background: "#18181b",
              color: "#fff",
              borderRadius: "6px",
              padding: "9px 16px",
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            {label}
          </a>
        </div>
      </body>
    </html>
  );
}

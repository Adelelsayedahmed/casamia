import { describe, expect, it } from "@jest/globals";
import { csvCell, newsletterCsv, unsubscribeUrl } from "../newsletter";

// T134, FR-039, FR-040: the welcome's unsubscribe link, and the "Download CSV" file's rows.
describe("unsubscribeUrl", () => {
  it("is the site's unsubscribe page in the address's language, with the address and key", () => {
    expect(
      unsubscribeUrl("https://casamia.example", {
        email: "mona+news@example.com",
        locale: "ar",
        key: "abc_DEF-123",
      }),
    ).toBe(
      "https://casamia.example/ar/newsletter/unsubscribe?e=mona%2Bnews%40example.com&k=abc_DEF-123",
    );
  });
});

describe("csvCell", () => {
  it("leaves a plain address as it is", () => {
    expect(csvCell("mona@example.com")).toBe("mona@example.com");
  });

  it.each([
    ["=1+1@example.com", "'=1+1@example.com"],
    ["+20@example.com", "'+20@example.com"],
    ["-x@example.com", "'-x@example.com"],
    ["@sum@example.com", "'@sum@example.com"],
    ["\tx@example.com", "'\tx@example.com"],
  ])("never lets a spreadsheet read %j as a formula", (value, cell) => {
    expect(csvCell(value)).toBe(cell);
  });

  it.each([
    ["a,b@example.com", '"a,b@example.com"'],
    ['"q"@example.com', '"""q""@example.com"'],
    ["=a,b@example.com", '"\'=a,b@example.com"'],
    ["\rx@example.com", '"\'\rx@example.com"'],
  ])("quotes %j", (value, cell) => {
    expect(csvCell(value)).toBe(cell);
  });
});

describe("newsletterCsv", () => {
  it("is `email,language,date` with each address's day in Egypt, CRLF lines", () => {
    expect(
      newsletterCsv([
        { email: "mona@example.com", locale: "en", created_at: new Date("2026-12-23T08:00:00Z") },
        // 23:30 in UTC is already the 24th in Egypt.
        { email: "a,b@example.com", locale: "ar", created_at: "2026-12-23T23:30:00Z" },
      ]),
    ).toBe(
      'email,language,date\r\nmona@example.com,en,2026-12-23\r\n"a,b@example.com",ar,2026-12-24\r\n',
    );
  });

  it("is only the header when nobody is subscribed", () => {
    expect(newsletterCsv([])).toBe("email,language,date\r\n");
  });
});

import { describe, expect, it } from "vitest";
import {
  dialCountries,
  egyptMobile,
  formatMobile,
  longestNumber,
  mobileDigits,
  mobileInput,
  mobileLengthFits,
  mobileMost,
  mobileNumber,
  otherDialCountries,
  toE164,
} from "./phone";

// T121, research R14, data-model.md Consultation request.mobile: an Egyptian mobile is 10 digits
// after +20, starting with 10, 11, 12 or 15. A leading 0, +20, 0020 or 20, spaces and dashes are
// accepted, and so are Arabic digits, which phones with an Arabic keyboard type. The result is the
// E.164 form, +20 and the 10 digits.
describe("egyptMobile", () => {
  it.each([
    ["1012345678", "+201012345678"],
    ["01012345678", "+201012345678"],
    ["1112345678", "+201112345678"],
    ["01212345678", "+201212345678"],
    ["01512345678", "+201512345678"],
    ["+201112345678", "+201112345678"],
    ["00201212345678", "+201212345678"],
    ["+20 15 1234 5678", "+201512345678"],
    ["010-1234-5678", "+201012345678"],
    ["  0100 123 4567  ", "+201001234567"],
    ["+20 010 1234 5678", "+201012345678"], // +20, then the 0 people say out of habit
    ["٠١٠١٢٣٤٥٦٧٨", "+201012345678"], // Arabic digits
    ["+٢٠ ١١ ١٢٣٤ ٥٦٧٨", "+201112345678"],
    ["201012345678", "+201012345678"], // the country code without its +, as phones paste it
    ["20 010 1234 5678", "+201012345678"],
  ])("accepts %j as %s", (input, e164) => {
    expect(egyptMobile(input)).toBe(e164);
  });

  it.each([
    ["1312345678", "another prefix"],
    ["1412345678", "another prefix"],
    ["1612345678", "another prefix"],
    ["0223456789", "a landline"],
    ["101234567", "9 digits"],
    ["10123456789", "11 digits without the 0"],
    ["010123456789", "12 digits with the 0"],
    ["+2101012345678", "another country"],
    ["+44 7700 900123", "another country"],
    ["2010123456", "20, then too few digits"],
    ["10 1234 567a", "a letter"],
    ["(010) 1234 5678", "brackets"],
    ["", "nothing"],
    ["   ", "only spaces"],
  ])("rejects %j (%s)", (input) => {
    expect(egyptMobile(input)).toBeNull();
  });
});

describe("formatMobile", () => {
  it.each([
    ["+201012345678", "+20 10 1234 5678"],
    ["01512345678", "+20 15 1234 5678"],
    ["010-1234-5678", "+20 10 1234 5678"],
    ["٠١١١٢٣٤٥٦٧٨", "+20 11 1234 5678"],
  ])("writes %j in the groups people read it in: %s", (input, shown) => {
    expect(formatMobile(input)).toBe(shown);
  });

  it("leaves text that is not an Egyptian mobile as it was", () => {
    expect(formatMobile("+44 7700 900123")).toBe("+44 7700 900123");
  });

  it.each([
    ["+966512345678", "+966 512345678"],
    ["+447700900123", "+44 7700900123"],
    ["+12025550123", "+1 2025550123"],
  ])("sets off the code of a country in the list: %s as %s", (e164, shown) => {
    expect(formatMobile(e164)).toBe(shown);
  });

  it("leaves a number of a country outside the short list as it is", () => {
    expect(formatMobile("+905321234567")).toBe("+905321234567");
  });

  it("sets off the code picked, for a country outside the short list", () => {
    expect(formatMobile("+905321234567", "90")).toBe("+90 5321234567");
    expect(formatMobile("+905321234567", "44")).toBe("+905321234567");
  });
});

// Adel, 12 Dec 2026: the booking drawer takes numbers from outside Egypt, through its country
// code list: a short list, then "Other countries", which loads every other country on demand.
describe("otherDialCountries", () => {
  it("gives every country outside the short list, each with its code", async () => {
    const others = await otherDialCountries();
    const short = new Set(dialCountries.map((country) => country.region));
    expect(others.length).toBeGreaterThan(200);
    expect(others.filter((country) => short.has(country.region))).toEqual([]);
    expect(new Set(others.map((country) => country.region)).size).toBe(others.length);
    expect(others.filter((country) => !/^[1-9]\d{0,2}$/.test(country.code))).toEqual([]);
    expect(others).toContainEqual({ region: "TR", code: "90" });
    expect(others).toContainEqual({ region: "MA", code: "212" });
  });

  it("names no other country with Egypt's code, which has its own check", async () => {
    expect((await otherDialCountries()).filter((country) => country.code.startsWith("20"))).toEqual(
      [],
    );
  });
});

// Adel, 12 Dec 2026: a number from outside Egypt must have a length its country uses.
describe("mobileLengthFits", () => {
  it.each([
    ["+966512345678", "Saudi Arabia, 9 digits"],
    ["+905321234567", "Türkiye, 10 digits"],
    ["+447700900123", "the UK, 10 digits"],
    ["+12025550123", "the USA, 10 digits"],
    ["+971501234567", "the UAE, 9 digits"],
  ])("accepts %s (%s)", async (e164) => {
    expect(await mobileLengthFits(e164)).toBe(true);
  });

  it.each([
    ["+96651234", "Saudi Arabia, 5 digits: too short"],
    ["+96651234567899", "Saudi Arabia, 11 digits: too long"],
    ["+90532123456", "Türkiye, 9 digits: not a length it uses"],
    ["+4477009001234", "the UK, 11 digits: too long"],
    ["+1202555012", "the USA, 9 digits: too short"],
    ["+999123456789", "a country code no country has"],
  ])("refuses %s (%s)", async (e164) => {
    expect(await mobileLengthFits(e164)).toBe(false);
  });
});

// Adel, 12 Dec 2026: the mobile field takes no more digits than a number can have.
describe("longestNumber", () => {
  it.each([
    ["966", 10],
    ["965", 8],
    ["44", 10],
    ["1", 10],
    ["33", 9],
  ])("gives the longest number of +%s: %i digits", async (code, digits) => {
    expect(await longestNumber(code)).toBe(digits);
  });

  it("is a length the country's check accepts, and one more digit is refused", async () => {
    for (const code of ["966", "965", "44", "1", "33", "974", "962"]) {
      const digits = await longestNumber(code);
      expect(await mobileLengthFits(`+${code}${"9".repeat(digits)}`)).toBe(true);
      expect(await mobileLengthFits(`+${code}${"9".repeat(digits + 1)}`)).toBe(false);
    }
  });
});

describe("mobileMost", () => {
  it.each([
    ["", 10],
    ["1012345678", 10],
    ["0", 11],
    ["01012345678", 11],
    ["20", 12],
    ["201012345678", 12],
    ["2001012345678", 13],
    ["00201012345678", 14],
    ["002001012345678", 15],
  ])("Egypt: %j may grow to %i digits", (digits, most) => {
    expect(mobileMost(digits, "20")).toBe(most);
  });

  it("Egypt picked, a number that starts with 00 and another country's code: the E.164 limit", () => {
    expect(mobileMost("0044", "20")).toBe(17);
    expect(mobileMost("00", "20")).toBe(17);
  });

  it("another country: its longest number once known, and the 0 people dial", () => {
    expect(mobileMost("5", "966", 10)).toBe(10);
    expect(mobileMost("05", "966", 10)).toBe(11);
    expect(mobileMost("0020", "966", 10)).toBe(14); // an Egyptian number, typed with its code
    expect(mobileMost("0044", "966", 10)).toBe(17);
  });

  it("another country, before its longest number is known: the E.164 limit", () => {
    expect(mobileMost("5", "966")).toBe(12);
    expect(mobileMost("05", "966")).toBe(13);
    expect(mobileMost("7", "44")).toBe(13);
  });
});

describe("mobileInput", () => {
  it("keeps digits only and the caret where the visitor was typing", () => {
    expect(mobileInput("010x", 4, "010", "20")).toEqual({ value: "010", caret: 3 });
    expect(mobileInput("01x0", 3, "010", "20")).toEqual({ value: "010", caret: 2 });
    expect(mobileInput("0109", 4, "010", "20")).toEqual({ value: "0109", caret: 4 });
  });

  it("refuses one more digit in a full field, at its end or inside it", () => {
    expect(mobileInput("010123456789", 12, "01012345678", "20")).toEqual({
      value: "01012345678",
      caret: 11,
    });
    expect(mobileInput("010912345678", 4, "01012345678", "20")).toEqual({
      value: "01012345678",
      caret: 3,
    });
    expect(mobileInput("51234567899", 11, "5123456789", "966", 10)).toEqual({
      value: "5123456789",
      caret: 10,
    });
  });

  it("lets the 0 people dial be added before a full number", () => {
    expect(mobileInput("01012345678", 1, "1012345678", "20")).toEqual({
      value: "01012345678",
      caret: 1,
    });
  });

  it("cuts a longer paste at its end", () => {
    expect(mobileInput("010123456789122111", 18, "", "20")).toEqual({
      value: "01012345678",
      caret: 11,
    });
    expect(mobileInput("+966 51 234 5678 99 99", 22, "", "966", 10)).toEqual({
      value: "5123456789",
      caret: 10,
    });
    // Pasted inside a number: the caret stays after what was pasted.
    expect(mobileInput("0199999910123", 8, "010123", "20")).toEqual({
      value: "01999999101",
      caret: 8,
    });
  });
});

// Adel, 12 Dec 2026: the mobile field keeps digits only, as the visitor types or pastes.
describe("mobileDigits", () => {
  it.each([
    ["01012345678", "01012345678"],
    ["010 1234-5678", "01012345678"],
    ["01a0b12!34(5)6.78", "01012345678"],
    ["٠١٠١٢٣٤٥٦٧٨", "01012345678"], // Arabic digits become Western ones
    ["+", ""],
    ["abc", ""],
    ["", ""],
  ])("keeps the digits of %j: %j", (text, kept) => {
    expect(mobileDigits(text, "20")).toBe(kept);
  });

  it.each([
    ["966", "+966 51 234 5678", "512345678"],
    ["966", "  +٩٦٦ ٥١ ٢٣٤ ٥٦٧٨", "512345678"],
    ["20", "+20 10 1234 5678", "1012345678"],
    ["1", "+1 (202) 555-0123", "2025550123"],
  ])("drops the code picked (+%s) from a pasted %j: %j", (code, text, kept) => {
    expect(mobileDigits(text, code)).toBe(kept);
  });

  it("keeps the digits of another country's code: the list gives the country", () => {
    expect(mobileDigits("+44 7700 900123", "966")).toBe("447700900123");
    expect(mobileDigits("0044 7700 900123", "966")).toBe("00447700900123");
  });
});

describe("mobileNumber", () => {
  it.each([
    ["010 1234 5678", "+201012345678"],
    ["201012345678", "+201012345678"],
    ["٠١٠١٢٣٤٥٦٧٨", "+201012345678"],
    ["+966 51 234 5678", "+966512345678"], // a number with its own code, whatever is picked
    ["0044 7700 900123", "+447700900123"],
  ])("with Egypt picked, accepts %j as %s", (input, e164) => {
    expect(mobileNumber(input, "20")).toBe(e164);
  });

  it.each([
    ["13 1234 5678", "not an Egyptian mobile"],
    ["+20 13 1234 5678", "not an Egyptian mobile, with its code"],
    ["+44 7700", "another country, too short"],
    ["", "nothing"],
  ])("with Egypt picked, rejects %j (%s)", (input) => {
    expect(mobileNumber(input, "20")).toBeNull();
  });

  it.each([
    ["966", "51 234 5678", "+966512345678"],
    ["966", "051 234 5678", "+966512345678"], // the 0 people dial inside the country
    ["966", "٠٥١٢٣٤٥٦٧٨", "+966512345678"],
    ["1", "202-555-0123", "+12025550123"],
    ["44", "7700 900123", "+447700900123"],
    ["90", "0532 123 4567", "+905321234567"],
    ["44", "+20 10 1234 5678", "+201012345678"], // an Egyptian number typed with its code
    ["974", "33123", "+97433123"], // 8 digits in all, the fewest
    ["49", "1512345678901", "+491512345678901"], // 15 digits in all, the most
  ])("with +%s picked, accepts %j as %s", (code, input, e164) => {
    expect(mobileNumber(input, code)).toBe(e164);
  });

  it.each([
    ["974", "3312", "7 digits in all"],
    ["966", "1234567890123", "16 digits in all"],
    ["966", "51 234 567a", "a letter"],
    ["966", "(051) 234 5678", "brackets"],
    ["44", "+20 13 1234 5678", "an Egyptian number that is not a mobile"],
    ["966", "", "nothing"],
  ])("with +%s picked, rejects %j (%s)", (code, input) => {
    expect(mobileNumber(input, code)).toBeNull();
  });
});

// Feature 003, FR-010, research R6: checkout's one mobile, kept in E.164. The backend checks it again
// with the booking drawer's rules: an Egyptian mobile however it is written, and a number from
// another country by its length, as the drawer's list and field give it ("+971 50 123 4567").
describe("toE164", () => {
  it.each([
    "01012345678",
    "1012345678",
    "201012345678",
    "00201012345678",
    "+201012345678",
    "010 1234 5678",
    "+20 10 1234 5678",
    "٠١٠١٢٣٤٥٦٧٨",
  ])("gives +201012345678 for %s", async (input) => {
    expect(await toE164(input)).toBe("+201012345678");
  });

  it.each([
    ["+971 50 123 4567", "+971501234567"],
    ["00971501234567", "+971501234567"],
    ["+966512345678", "+966512345678"],
    ["+٩٧١٥٠١٢٣٤٥٦٧", "+971501234567"],
  ])("gives %s as %s", async (input, e164) => {
    expect(await toE164(input)).toBe(e164);
  });

  it.each([
    "12345",
    "",
    "01312345678",
    "+20 13 1234 5678",
    "+966512",
    "+96651234",
    "+9715012345678901",
    "+0 1234 5678",
    "mobile",
  ])("refuses %j", async (input) => {
    expect(await toE164(input)).toBeNull();
  });
});

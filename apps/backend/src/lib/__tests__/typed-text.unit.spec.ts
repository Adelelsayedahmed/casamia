import { describe, expect, it } from "@jest/globals";
import { CONTROL, CONTROL_IN_NOTE, keepable, mayBeEmpty, unkeepable, VISIBLE } from "../typed-text";

// Feature 005: what people type, before the database keeps it. A NUL breaks the write, and a text of
// nothing but invisible characters reads as empty.
describe("typed text", () => {
  it("finds control characters; new lines and tabs are fine in a note", () => {
    for (const character of ["\u0000", "\u0007", "\u001b", "\u0085"]) {
      expect(CONTROL.test(`a${character}b`)).toBe(true);
      expect(CONTROL_IN_NOTE.test(`a${character}b`)).toBe(true);
    }
    expect(CONTROL.test("a\nb")).toBe(true);
    expect(CONTROL_IN_NOTE.test("a\r\n\tb")).toBe(false);
    expect(CONTROL.test("منى Hassan, 12 🛋️")).toBe(false);
  });

  it("takes them out of a text, and nothing else", () => {
    expect(keepable("a\u0000b\u0007\r\n\tc\u0085")).toBe("ab\r\n\tc");
    expect(keepable("منى\u200f Hassan 🛋️")).toBe("منى\u200f Hassan 🛋️");
  });

  it("finds one as deep as it is, in a text or in its name", () => {
    for (const fine of ["a\nb", 4, null, undefined, [], { a: { b: ["c", null] } }]) {
      expect(unkeepable(fine)).toBe(false);
    }
    for (const not of ["a\u0000", { a: { b: ["c\u0000"] } }, { a: { "b\u0000": 1 } }]) {
      expect(unkeepable(not)).toBe(true);
    }
  });

  it("knows a text with something to see from one without", () => {
    for (const text of ["م", "0", "🛋️", "\u200fأهلًا"]) expect(VISIBLE.test(text)).toBe(true);
    for (const text of ["", " \n", "\u200b\u200f", "\u00a0", "\u3164", "\u2060"]) {
      expect(VISIBLE.test(text)).toBe(false);
    }
  });

  it("keeps a text that may be empty trimmed, or as none", () => {
    const note = mayBeEmpty(5, CONTROL_IN_NOTE);
    expect(note.parse("  a\nb ")).toBe("a\nb");
    for (const empty of ["", "   ", null, undefined]) expect(note.parse(empty)).toBeNull();
    expect(note.safeParse("abcdef").success).toBe(false);
    expect(note.safeParse("a\u0000").success).toBe(false);
    expect(mayBeEmpty(5).safeParse("a\nb").success).toBe(false);
  });
});

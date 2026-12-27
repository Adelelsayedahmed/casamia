import { expect, it } from "vitest";
import { readableNote } from "./typed";

it("keeps a note's words, new lines and tabs, without the characters no one sees", () => {
  expect(readableNote("The arm\u000bis loose\u0000\r\n\tالذراع مرتخية\u007f")).toBe(
    "The armis loose\r\n\tالذراع مرتخية",
  );
});

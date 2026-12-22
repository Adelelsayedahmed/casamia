import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { messages, renderIn } from "@/test/intl";
import { CashNote } from "./CashNote";

// T047, FR-012: cash on delivery, with the fixed note, in both languages.
describe("CashNote", () => {
  it.each(["en", "ar"] as const)(
    "says cash on delivery, and that a payment may be asked (%s)",
    (locale) => {
      const m = messages[locale].checkout;
      renderIn(locale, <CashNote />);
      expect(screen.getByRole("heading", { name: m.payment })).toBeTruthy();
      expect(screen.getByText(m.cod)).toBeTruthy();
      expect(screen.getByText(m.codNote)).toBeTruthy();
    },
  );
});

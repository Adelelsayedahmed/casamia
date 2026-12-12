import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderIn } from "@/test/intl";
import PageError from "./error";

// The error page (Adel, 12 Dec 2026, option A of the review choices): like the 404, in the page's
// language, with "Try again" before the link home.
describe("the error page", () => {
  it.each([
    ["en", "Something went wrong", "Try again", "Back to the homepage"],
    ["ar", "حدث خطأ ما", "حاول مرة أخرى", "العودة إلى الصفحة الرئيسية"],
  ] as const)(
    "says what happened in %s and offers to try again or go home",
    async (locale, title, again, home) => {
      const retry = vi.fn();
      renderIn(locale, <PageError error={new Error("boom")} retry={retry} />);

      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(title);
      expect(screen.getByRole("link", { name: home }).getAttribute("href")).toBe(`/${locale}`);
      await userEvent.setup().click(screen.getByRole("button", { name: again }));
      expect(retry).toHaveBeenCalledTimes(1);
    },
  );
});

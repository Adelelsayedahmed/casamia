import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { messages, renderIn } from "@/test/intl";
import { Newsletter } from "./Newsletter";

// T062, FR-024: the address is checked and thanked for; nothing is sent in feature 001.
async function subscribe(locale: Locale, email: string) {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  renderIn(locale, <Newsletter line="New pieces and fabrics, once a month." />);
  const m = messages[locale].newsletter;
  const input = screen.getByLabelText(m.email);
  if (email !== "") await userEvent.type(input, email);
  await userEvent.click(screen.getByRole("button", { name: m.subscribe }));
  expect(fetchSpy).not.toHaveBeenCalled();
  return { m, input };
}

describe("Newsletter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows its line and heading", () => {
    renderIn("en", <Newsletter line="New pieces and fabrics, once a month." />);
    expect(screen.getByRole("heading", { name: "Newsletter" })).toBeTruthy();
    expect(screen.getByText("New pieces and fabrics, once a month.")).toBeTruthy();
  });

  it.each(["en", "ar"] as const)("asks for an address when empty (%s)", async (locale) => {
    const { m, input } = await subscribe(locale, "   ");
    expect(screen.getByRole("alert").textContent).toBe(m.empty);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
  });

  it.each(["en", "ar"] as const)("explains an invalid address (%s)", async (locale) => {
    const { m } = await subscribe(locale, "name@example");
    expect(screen.getByRole("alert").textContent).toBe(m.invalid);
  });

  it.each(["en", "ar"] as const)("thanks for a valid address (%s)", async (locale) => {
    const { m } = await subscribe(locale, " name@example.com ");
    expect(screen.getByRole("status").textContent).toBe(m.thanks);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { messages, renderIn } from "@/test/intl";
import type { Locale } from "@/i18n/locales";
import { type DialCountry, dialCountries } from "@casamia/phone";
import { ContactFields } from "./ContactFields";
import type { FieldErrors } from "./fields";

// T047, FR-009, FR-010: one mobile with the booking drawer's country list, Egypt first, and a
// digits-only field; each message under its field, in both languages.
const egypt = dialCountries[0] as DialCountry;
const draw = (locale: Locale, errors: FieldErrors = {}, country = egypt, onCountry = vi.fn()) =>
  renderIn(
    locale,
    <form>
      <ContactFields
        errors={errors}
        country={country}
        onCountry={onCountry}
        email="mona@example.com"
      />
    </form>,
  );
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const messageOf = (input: HTMLElement) =>
  document.getElementById(
    (input.getAttribute("aria-describedby") ?? "").split(" ").find((id) => id.endsWith("-error")) ??
      "",
  )?.textContent;

describe("ContactFields", () => {
  it("asks for a name, one mobile and the email, which keeps what the bag saved", () => {
    draw("en");
    const m = messages.en.checkout;
    expect(field(m.name).getAttribute("autocomplete")).toBe("name");
    expect(field(m.mobile).getAttribute("type")).toBe("tel");
    expect(field(m.email).value).toBe("mona@example.com");
    expect(screen.getByText(m.emailHint)).toBeTruthy();
    expect(document.querySelectorAll("input[type=tel]")).toHaveLength(1);
    expect(field(m.email).getAttribute("aria-describedby")).toBe("checkout-email-hint");
  });

  it("puts Egypt first in the country list, and tells the page a country picked", async () => {
    const onCountry = vi.fn();
    draw("en", {}, egypt, onCountry);
    const list = screen.getByRole<HTMLSelectElement>("combobox", {
      name: messages.en.booking.country,
    });
    expect(list.options[0]?.value).toBe("EG");
    await userEvent.setup().selectOptions(list, "AE");
    expect(onCountry).toHaveBeenCalledWith({ region: "AE", code: "971" });
  });

  it("keeps digits only in the mobile, and no more than a number can have", async () => {
    draw("en");
    const user = userEvent.setup();
    const mobile = field(messages.en.checkout.mobile);
    await user.type(mobile, "010-1234 abc5678");
    expect(mobile.value).toBe("01012345678");
    await user.type(mobile, "9");
    expect(mobile.value).toBe("01012345678");
  });

  it("takes as many digits as the country picked outside Egypt has", async () => {
    draw("en", {}, { region: "AE", code: "971" });
    const user = userEvent.setup();
    const mobile = field(messages.en.checkout.mobile);
    await waitFor(async () => {
      await user.clear(mobile);
      await user.type(mobile, "5012345678901234");
      expect(mobile.value).toBe("501234567890");
    });
  });

  it.each(["en", "ar"] as const)("shows each message under its field (%s)", (locale) => {
    draw(locale, { name: true, mobile: true, email: true });
    const m = messages[locale].checkout;
    for (const [label, message] of [
      [m.name, m.errors.name],
      [m.mobile, m.errors.mobile],
      [m.email, m.errors.email],
    ] as const) {
      expect(field(label).getAttribute("aria-invalid")).toBe("true");
      expect(messageOf(field(label))).toBe(message);
    }
  });
});

import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { messages, renderIn } from "@/test/intl";
import { testFees } from "@/test/order";
import { AddressFields } from "./AddressFields";

// T047, FR-009, D17 A: the governorate with its fee, then the address's parts, the ones saved on
// the bag filled in; long names and landmarks wrap on a phone.
const m = messages.en.checkout;
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const landmark = "Opposite the big pharmacy next to Smouha Club, the building with the green door";

describe("AddressFields", () => {
  it("fills in the address the bag saved, and leaves the optional parts optional", () => {
    renderIn(
      "en",
      <AddressFields
        fees={testFees()}
        governorate="eg-alx"
        onGovernorate={vi.fn()}
        errors={{}}
        saved={{
          governorate: "eg-alx",
          city: "Smouha",
          street: "Fawzy Moaz Street",
          building: "12",
          floor: null,
          apartment: "8",
          landmark,
        }}
        whatsApp=""
      />,
    );
    expect(field(m.city).value).toBe("Smouha");
    expect(field(m.street).value).toBe("Fawzy Moaz Street");
    expect(field(m.building).value).toBe("12");
    expect(field(m.floor).value).toBe("");
    expect(field(m.apartment).value).toBe("8");
    expect(field(m.landmark).value).toBe(landmark);
    expect(field(m.landmark).maxLength).toBe(100);
    // The landmark has the whole row; long names and notices wrap rather than widen the page.
    expect(field(m.landmark).closest(".desktop\\:col-span-2")).not.toBeNull();
    expect(screen.getByText(/Delivery to Alexandria/).className).not.toContain("whitespace-nowrap");
  });

  it.each(["en", "ar"] as const)("shows each message under its field (%s)", (locale) => {
    const t = messages[locale].checkout;
    renderIn(
      locale,
      <AddressFields
        fees={testFees()}
        governorate=""
        onGovernorate={vi.fn()}
        errors={{ governorate: true, city: true, street: true, building: true, landmark: true }}
        saved={null}
        whatsApp=""
      />,
    );
    expect(screen.getByText(t.errors.governorate)).toBeTruthy();
    expect(screen.getByText(t.errors.city)).toBeTruthy();
    expect(screen.getByText(t.errors.street)).toBeTruthy();
    expect(screen.getByText(t.errors.building)).toBeTruthy();
    expect(screen.getByText(t.errors.long)).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>(t.floor).getAttribute("aria-invalid")).toBe(
      "false",
    );
  });
});

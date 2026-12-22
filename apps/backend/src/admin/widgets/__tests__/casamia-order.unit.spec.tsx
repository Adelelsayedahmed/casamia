/**
 * @jest-environment jsdom
 */
import { describe, expect, it } from "@jest/globals";
import type { HttpTypes } from "@medusajs/framework/types";
import { render, screen } from "@testing-library/react";
import CasamiaOrderWidget, { type CasamiaOrder, config } from "../casamia-order";
import { fakeBackend } from "./jsdom";

// T045, D17, D25: the "Casamia order" panel under Medusa's order summary.
const ID = "order_1042";
const PATH = `/admin/orders/${ID}/casamia`;
const mona: CasamiaOrder = {
  name: "Mona Hassan",
  mobile: "+20 10 1234 5678",
  address: {
    governorate: "eg-alx",
    governorateName: "Alexandria",
    city: "Smouha",
    street: "Fawzy Moaz Street",
    building: "12",
    floor: "4",
    apartment: "8",
    landmark: "Opposite Smouha Club",
  },
  locale: "ar",
  customSizes: [
    { title: "Sahel outdoor sofa", lengthCm: 242, widthCm: 100, heightCm: 85, rule: "Sofa" },
    { title: "Nile mattress", lengthCm: 200, widthCm: 160, heightCm: null, rule: "Mattress" },
  ],
  toCollect: 153_158,
};

const open = (answer: CasamiaOrder) => {
  globalThis.fetch = fakeBackend(({ method, path }) =>
    method === "GET" && path === PATH ? { status: 200, body: answer } : undefined,
  ).fetch;
  render(<CasamiaOrderWidget data={{ id: ID } as HttpTypes.AdminOrder} />);
};

describe("the Casamia order panel", () => {
  it("is in the order page's main column", () => {
    expect(config.zone).toBe("order.details.after");
  });

  it("shows the whole address, the mobile, the language, the custom sizes and what to collect", async () => {
    open(mona);
    expect(screen.getByText("Loading the Casamia details…")).toBeTruthy();
    expect(await screen.findByText("Language: Arabic")).toBeTruthy();
    const text = document.body.textContent.replace(/\s+/g, " ");
    expect(text).toContain("Mona Hassan");
    expect(text).toContain("Fawzy Moaz Street, building 12, floor 4, apartment 8");
    expect(text).toContain("Smouha, Alexandria");
    expect(text).toContain("Landmark: Opposite Smouha Club");
    expect(text).toContain("+20 10 1234 5678");
    expect(text).toContain('Sahel outdoor sofa: 242 × 100 × 85 cm, priced by the rule "Sofa"');
    expect(text).toContain('Nile mattress: 160 × 200 cm, priced by the rule "Mattress"');
    expect(text).toContain("Cash on delivery: EGP 153,158 to collect");
  });

  it("leaves out the parts left empty, and says None without custom sizes", async () => {
    open({
      ...mona,
      locale: "en",
      address: { ...mona.address, floor: null, apartment: null, landmark: null },
      customSizes: [],
    });
    expect(await screen.findByText("Language: English")).toBeTruthy();
    const text = document.body.textContent.replace(/\s+/g, " ");
    expect(text).toContain("Fawzy Moaz Street, building 12Smouha, Alexandria");
    expect(text).not.toContain("floor");
    expect(text).not.toContain("Landmark");
    expect(screen.getByText("None")).toBeTruthy();
  });

  it("says when the details could not be loaded", async () => {
    globalThis.fetch = fakeBackend(() => undefined).fetch;
    render(<CasamiaOrderWidget data={{ id: ID } as HttpTypes.AdminOrder} />);
    expect(
      await screen.findByText(
        "The Casamia details could not be loaded. Reload the page to try again.",
      ),
    ).toBeTruthy();
  });
});

import { describe, expect, it } from "vitest";
import { whatsAppHref } from "./whatsapp.ts";

describe("whatsAppHref", () => {
  it("opens a chat with the shop, with a message written if given", () => {
    expect(whatsAppHref("201234567890")).toBe("https://wa.me/201234567890");
    expect(whatsAppHref("201234567890", "A price & a size, 340 × 100?")).toBe(
      "https://wa.me/201234567890?text=A%20price%20%26%20a%20size%2C%20340%20%C3%97%20100%3F",
    );
  });
});

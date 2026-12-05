import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { WhatsAppButton } from "./WhatsAppButton";

// T063, FR-025 (the Instagram link follows the same rule: Footer.test.tsx).
describe("WhatsAppButton", () => {
  it("opens a chat with the number", () => {
    renderIn("en", <WhatsAppButton number="201234567890" />);
    const link = screen.getByRole("link", { name: "Chat with us on WhatsApp" });
    expect(link.getAttribute("href")).toBe("https://wa.me/201234567890");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("is labelled in Arabic on the Arabic site", () => {
    renderIn("ar", <WhatsAppButton number="201234567890" />);
    expect(screen.getByRole("link", { name: "تحدّث معنا على واتساب" })).toBeTruthy();
  });

  it("is hidden when there is no number", () => {
    renderIn("en", <WhatsAppButton number="" />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});

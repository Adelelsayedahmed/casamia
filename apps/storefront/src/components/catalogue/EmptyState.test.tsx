import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { EmptyState } from "./EmptyState";

// T039, FR-032: an empty list says so and offers a way back.
describe("EmptyState", () => {
  it("shows the message and one link back", () => {
    renderIn(
      "en",
      <EmptyState
        message="Nothing here yet."
        link={{ label: "Shop all pieces", href: "/en/shop" }}
      />,
    );
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Shop all pieces" }).getAttribute("href")).toBe(
      "/en/shop",
    );
  });

  it("shows the message alone where there is nowhere else to send", () => {
    renderIn("en", <EmptyState message="Nothing here yet." link={null} />);
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

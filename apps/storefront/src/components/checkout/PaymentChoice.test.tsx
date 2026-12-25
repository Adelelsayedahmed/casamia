import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ONLINE_WAYS } from "@/lib/bag/schema";
import { messages, renderIn } from "@/test/intl";
import { PaymentChoice } from "./PaymentChoice";

// T023 (feature 004, FR-001; docs/homepage-design.md "Paying online", question 1 A): "Pay online"
// first and picked, with the ways the shop switched on under it; cash on delivery after it, with
// its fixed note. Without a way switched on, cash on delivery alone, as in feature 003.
describe("PaymentChoice", () => {
  it.each([
    ["en", ["Card", "Apple Pay", "Mobile wallet", "valU", "souhoola", "seven"]],
    ["ar", ["بطاقة", "Apple Pay", "محفظة موبايل", "valU", "souhoola", "seven"]],
  ] as const)("offers paying online first, with its ways, then cash (%s)", (locale, ways) => {
    const m = messages[locale].checkout;
    renderIn(
      locale,
      <PaymentChoice ways={[...ONLINE_WAYS]} picked="online" onPick={() => undefined} />,
    );
    expect(screen.getByRole("group", { name: m.payment })).toBeTruthy();
    const [online, cash] = screen.getAllByRole("radio") as [HTMLInputElement, HTMLInputElement];
    expect(online.labels?.[0]?.textContent).toContain(m.online);
    expect(online.labels?.[0]?.textContent).toContain(m.onlineNote);
    expect(online.checked).toBe(true);
    expect(cash.labels?.[0]?.textContent).toContain(m.cod);
    expect(cash.labels?.[0]?.textContent).toContain(m.codNote);
    expect(cash.checked).toBe(false);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(ways);
  });

  it("says which was picked", async () => {
    const onPick = vi.fn();
    renderIn("en", <PaymentChoice ways={["card"]} picked="online" onPick={onPick} />);
    await userEvent.setup().click(screen.getByRole("radio", { name: /Cash on delivery/ }));
    expect(onPick).toHaveBeenCalledWith("cash_on_delivery");
  });

  it("offers cash on delivery alone when no way to pay online is switched on", () => {
    renderIn("en", <PaymentChoice ways={[]} picked="cash_on_delivery" onPick={() => undefined} />);
    const [cash, ...more] = screen.getAllByRole("radio") as [HTMLInputElement];
    expect(more).toEqual([]);
    expect(cash.checked).toBe(true);
    expect(screen.queryByText("Pay online")).toBeNull();
  });
});

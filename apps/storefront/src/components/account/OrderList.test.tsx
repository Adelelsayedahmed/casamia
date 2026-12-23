import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { OrderList } from "./OrderList";

// T110, FR-034: newest first, each its number (its page), the day placed, its status and total.
const orders = [
  {
    id: "order_3",
    number: 1045,
    placedAt: "2026-12-23T08:00:00.000Z",
    status: "placed",
    total: 23_220,
  },
  {
    id: "order_2",
    number: 1043,
    placedAt: "2026-12-14T08:00:00.000Z",
    status: "delivered",
    total: 110_292,
  },
  {
    id: "order_1",
    number: 1031,
    placedAt: "2026-12-01T23:30:00.000Z",
    status: "cancelled",
    total: 5_300,
  },
] as const;

describe("OrderList", () => {
  it("lists the orders as they come, each a link to its page", () => {
    renderIn("en", <OrderList orders={[...orders]} />);
    expect(screen.getByRole("heading", { level: 2, name: "Your orders" })).toBeTruthy();
    const rows = screen
      .getAllByRole("listitem")
      .map((row) => [...row.children].map((cell) => cell.textContent));
    expect(rows).toEqual([
      ["Order 1045", "Placed 23 December 2026", "Placed", "EGP 23,220"],
      ["Order 1043", "Placed 14 December 2026", "Delivered", "EGP 110,292"],
      ["Order 1031", "Placed 2 December 2026", "Cancelled", "EGP 5,300"],
    ]);
    expect(screen.getByRole("link", { name: "Order 1045" }).getAttribute("href")).toBe(
      "/en/account/orders/order_3",
    );
  });

  it("says when there are none, with a way to the shop, in Arabic", () => {
    renderIn("ar", <OrderList orders={[]} />);
    expect(screen.getByText("لا توجد طلبات بعد.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "تصفّح المتجر" }).getAttribute("href")).toBe("/ar/shop");
  });
});

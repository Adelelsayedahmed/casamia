import { describe, expect, it } from "@jest/globals";
import { type ReturnRecord, returnsOf } from "../order-returns";

// Feature 005 D42: an order's returns in the order they were asked for, the same on every page. What can
// be returned and what comes back is in store-returns.spec.ts and admin-returns.spec.ts.
const request = (id: string, created_at: string): ReturnRecord => ({
  ...{ id, created_at, status: "sent", items: [], explanation: null, back_by: "collected" },
  ...{
    trip_fee: 0,
    offered: 0,
    delivery: 0,
    asked_by: "customer",
    answer: null,
    received_at: null,
    amount: null,
  },
});

describe("the returns of an order", () => {
  it("are from the oldest, two of the same moment by their id", () => {
    const at = "2026-12-27T10:00:00.000Z";
    const later = request("rret_a", "2026-12-28T10:00:00.000Z");
    const same = [request("rret_c", at), request("rret_b", at)];
    const return_requests = [later, ...same];
    expect(returnsOf({ return_requests }).map(({ id }) => id)).toEqual([
      "rret_b",
      "rret_c",
      "rret_a",
    ]);
    // The order's own list stays as it was read.
    expect(return_requests[0]).toBe(later);
  });
});

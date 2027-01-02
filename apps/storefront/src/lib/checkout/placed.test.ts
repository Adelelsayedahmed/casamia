// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { testOrder } from "@/test/order";
import { placedAnswer } from "./placed";

// Feature 006 T036, FR-018, FR-019: a placed order comes back with what is counted of it, for a
// visitor who allowed it and nobody else. The rest of the answer is the three handlers' tests'.
const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://shop.example");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

const placed = async (consent?: string) => {
  const request = new NextRequest("https://shop.example/api/checkout/place", {
    headers: consent === undefined ? {} : { cookie: `casamia_consent=${consent}` },
  });
  const response = await placedAnswer(request, "en", { orderId: "order_01", pageKey: "k3y" });
  return (await response.json()) as { address: string; order?: unknown };
};

describe("the order as it is counted", () => {
  it.each(["1.10.2027-01-15", "1.01.2027-01-15"])(
    "is its number, its pieces and its total, with either yes (%s)",
    async (consent) => {
      const order = testOrder();
      fetchMock.mockImplementation(() => Promise.resolve(Response.json(order)));
      const answer = await placed(consent);
      expect(answer).toEqual({
        address: "/en/orders/order_01/k3y?placed=1",
        order: {
          number: String(order.number),
          pieces: order.lines.map(({ handle, title, unitPrice, quantity }) => ({
            id: handle,
            name: title,
            price: unitPrice,
            quantity,
          })),
          total: order.total,
        },
      });
      // Nothing of the customer.
      const said = JSON.stringify(answer.order);
      for (const theirs of Object.values(order.contact)) expect(said).not.toContain(theirs);
    },
  );

  it.each([undefined, "1.00.2027-01-15", "2.11.2027-01-15"])(
    "is not read without a yes (%s)",
    async (consent) => {
      expect(await placed(consent)).toEqual({ address: "/en/orders/order_01/k3y?placed=1" });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("is left out when it can't be read: the order's page opens all the same", async () => {
    for (const status of [500, 404]) {
      fetchMock.mockImplementationOnce(() => Promise.resolve(Response.json({}, { status })));
      expect(await placed("1.11.2027-01-15")).toEqual({
        address: "/en/orders/order_01/k3y?placed=1",
      });
    }
  });
});

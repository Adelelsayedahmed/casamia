// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testBag } from "@/test/bag";
import { backendEnv } from "@/test/categories";
import { testFees, testOrder } from "@/test/order";
import {
  askToCancel,
  placeOrder,
  readFees,
  readOrderPage,
  readPayment,
  releasePayment,
  saveDetails,
} from "./backend";
import { EMPTY_DETAILS } from "./details";

// T046, contracts/store-api.md: the storefront's server asking the backend about checkout.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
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

const call = (n = 0) => fetchMock.mock.calls[n] as [string, RequestInit];
const sent = (n = 0) => JSON.parse(call(n)[1].body as string) as unknown;

describe("readFees", () => {
  it("reads the 27's fees", async () => {
    fetchMock.mockImplementation(() => reply(200, { fees: testFees() }));
    expect(await readFees()).toEqual(testFees());
    expect(call()[0]).toBe("http://localhost:9000/store/delivery-fees");
    expect(call()[1].method).toBe("GET");
  });

  it.each([
    ["is down", () => Promise.reject(new Error("down"))],
    ["refuses", () => reply(500, { message: "no" })],
    ["answers something else", () => reply(200, { fees: "none" })],
  ])("gives null when the shop %s", async (_, answer) => {
    fetchMock.mockImplementation(answer);
    expect(await readFees()).toBeNull();
  });
});

describe("saveDetails", () => {
  const mona = {
    // What Word leaves in a pasted text, which nobody sees and the shop refuses.
    name: " Mona\u000b Hassan ",
    mobile: "+201012345678",
    email: " mona@example.com ",
    governorate: "eg-alx",
    city: "Smouha",
    street: "Fawzy Moaz\u0000 Street",
    building: "12\u000b",
    floor: "4",
    apartment: "",
    landmark: "Opposite Smouha Club",
  };

  it("saves the contact and address on the bag as Medusa keeps them, then checks the bag", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cart: { id: "cart_01" } }));
    fetchMock.mockImplementationOnce(() => reply(200, testBag()));
    expect(await saveDetails("cart_01", mona, "ar")).toEqual({ bag: testBag() });
    expect(call(0)[0]).toBe("http://localhost:9000/store/carts/cart_01");
    expect(sent(0)).toEqual({
      email: "mona@example.com",
      shipping_address: {
        first_name: "Mona Hassan",
        last_name: "",
        phone: "+201012345678",
        country_code: "eg",
        province: "eg-alx",
        city: "Smouha",
        address_1: "Fawzy Moaz Street",
        metadata: { building: "12", floor: "4", apartment: "", landmark: "Opposite Smouha Club" },
      },
    });
    expect(call(1)[0]).toBe("http://localhost:9000/store/carts/cart_01/check");
  });

  it("saves an email the cart would refuse as none", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, {}));
    fetchMock.mockImplementationOnce(() => reply(200, testBag()));
    await saveDetails("cart_01", { ...EMPTY_DETAILS, email: "mona@" }, "en");
    expect((sent(0) as { email: unknown }).email).toBeNull();
  });

  it("says why when the bag can't be saved", async () => {
    fetchMock.mockImplementation(() => reply(404, { type: "not_found", message: "gone" }));
    expect(await saveDetails("cart_01", EMPTY_DETAILS, "en")).toEqual({
      refused: "not_found",
      status: 404,
    });
    fetchMock.mockImplementation(() => Promise.reject(new Error("down")));
    expect(await saveDetails("cart_01", EMPTY_DETAILS, "en")).toEqual({
      refused: "try_again",
      status: 503,
    });
  });
});

describe("placeOrder", () => {
  it("sends the total seen, the language and the shopper's address only", async () => {
    fetchMock.mockImplementation(() =>
      reply(200, { orderId: "order_1", number: 1042, pageKey: "key_1" }),
    );
    expect(await placeOrder("cart_01", 69_500, "ar", "203.0.113.7")).toEqual({
      placed: { orderId: "order_1", pageKey: "key_1" },
    });
    expect(call()[0]).toBe("http://localhost:9000/store/carts/cart_01/place");
    expect(sent()).toEqual({ expected_total: 69_500, locale: "ar" });
    expect(new Headers(call()[1].headers).get("x-forwarded-for")).toBe("203.0.113.7");
    await placeOrder("cart_01", 69_500, "en", null);
    expect(new Headers(call(1)[1].headers).has("x-forwarded-for")).toBe(false);
  });

  it("passes a changed bag or the fields to fix on with the code", async () => {
    const bag = testBag({ total: 70_500 });
    fetchMock.mockImplementationOnce(() => reply(409, { code: "changed", message: "m", bag }));
    expect(await placeOrder("cart_01", 69_500, "en", null)).toEqual({
      refused: "changed",
      status: 409,
      bag,
    });
    fetchMock.mockImplementationOnce(() =>
      reply(400, { code: "details", message: "m", fields: ["email"] }),
    );
    expect(await placeOrder("cart_01", 69_500, "en", null)).toEqual({
      refused: "details",
      status: 400,
      fields: ["email"],
    });
    fetchMock.mockImplementationOnce(() =>
      reply(409, { code: "changed", message: "m", bag: { id: 1 } }),
    );
    expect(await placeOrder("cart_01", 69_500, "en", null)).toEqual({
      refused: "changed",
      status: 409,
    });
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response("", { status: 429 })));
    expect(await placeOrder("cart_01", 69_500, "en", null)).toEqual({
      refused: "not_allowed",
      status: 429,
    });
  });

  it("says to try again when the shop is down or answers something else", async () => {
    fetchMock.mockImplementationOnce(() => reply(502, {}));
    expect(await placeOrder("cart_01", 1, "en", null)).toEqual({
      refused: "try_again",
      status: 503,
    });
    fetchMock.mockImplementationOnce(() => reply(200, { orderId: "order_1" }));
    expect(await placeOrder("cart_01", 1, "en", null)).toEqual({
      refused: "try_again",
      status: 503,
    });
  });
});

// T022 (feature 004, contracts/store-api.md): placing online, the payment's state, letting go.
describe("placeOrder online", () => {
  const paymobUrl = "https://accept.paymob.com/unifiedcheckout/?publicKey=pk&clientSecret=cs";

  it("asks to pay online and answers Paymob's page", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(201, { paymobUrl, until: "2026-12-24T12:32:00.000Z" }),
    );
    expect(await placeOrder("cart_01", 69_500, "ar", null, "online")).toEqual({
      online: { paymobUrl },
    });
    expect(sent()).toEqual({ expected_total: 69_500, locale: "ar", payment: "online" });
  });

  it("answers the order when the bag was ordered already", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(200, { orderId: "order_1", number: 1042, pageKey: "key_1" }),
    );
    expect(await placeOrder("cart_01", 69_500, "en", null, "online")).toEqual({
      placed: { orderId: "order_1", pageKey: "key_1" },
    });
  });

  it("passes online_unavailable and payment_open on, with the bag", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(503, { code: "online_unavailable", message: "m" }),
    );
    expect(await placeOrder("cart_01", 69_500, "en", null, "online")).toEqual({
      refused: "online_unavailable",
      status: 503,
    });
    const bag = testBag({
      payment: { open: true, until: "2026-12-24T12:32:00.000Z", paymobUrl, ways: ["card"] },
    });
    fetchMock.mockImplementationOnce(() => reply(409, { code: "payment_open", message: "m", bag }));
    expect(await placeOrder("cart_01", 69_500, "en", null)).toEqual({
      refused: "payment_open",
      status: 409,
      bag,
    });
  });

  it("says to try again for an online answer that isn't one", async () => {
    fetchMock.mockImplementationOnce(() => reply(201, { paymobUrl: "javascript:alert(1)" }));
    expect(await placeOrder("cart_01", 69_500, "en", null, "online")).toEqual({
      refused: "try_again",
      status: 503,
    });
  });
});

describe("readPayment", () => {
  it("asks where the bag's payment stands, never cached", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(200, { state: "pending", until: "2026-12-24T12:32:00.000Z" }),
    );
    expect(await readPayment("cart_01", "ar")).toEqual({
      state: "pending",
      until: "2026-12-24T12:32:00.000Z",
    });
    expect(call()[0]).toBe("http://localhost:9000/store/carts/cart_01/payment");
    expect(call()[1].method).toBe("GET");
    fetchMock.mockImplementationOnce(() =>
      reply(200, { state: "placed", orderId: "order_1", number: 1043, pageKey: "k" }),
    );
    expect(await readPayment("cart_01", "en")).toEqual({
      state: "placed",
      orderId: "order_1",
      number: 1043,
      pageKey: "k",
    });
  });

  it("passes a refusal on, and says to try again when the shop can't say", async () => {
    fetchMock.mockImplementationOnce(() => reply(429, { code: "too_many", message: "m" }));
    expect(await readPayment("cart_01", "en")).toEqual({ refused: "too_many", status: 429 });
    fetchMock.mockImplementationOnce(() => reply(502, {}));
    expect(await readPayment("cart_01", "en")).toEqual({ refused: "try_again", status: 503 });
    fetchMock.mockImplementationOnce(() => reply(200, { state: "paid" }));
    expect(await readPayment("cart_01", "en")).toEqual({ refused: "try_again", status: 503 });
  });
});

describe("releasePayment", () => {
  it("lets go of the payment and answers the bag", async () => {
    const bag = testBag();
    fetchMock.mockImplementationOnce(() => reply(200, bag));
    expect(await releasePayment("cart_01", "en")).toEqual({ bag });
    expect(call()[0]).toBe("http://localhost:9000/store/carts/cart_01/payment/release");
    expect(call()[1].method).toBe("POST");
  });

  it("answers the order when Paymob says it was paid after all", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(200, { state: "placed", orderId: "order_1", number: 1043, pageKey: "k" }),
    );
    expect(await releasePayment("cart_01", "en")).toEqual({
      placed: { orderId: "order_1", pageKey: "k" },
    });
  });

  it("passes a refusal on, and says to try again when the shop can't say", async () => {
    fetchMock.mockImplementationOnce(() => reply(404, { code: "no_bag", message: "m" }));
    expect(await releasePayment("cart_01", "en")).toEqual({ refused: "no_bag", status: 404 });
    fetchMock.mockImplementationOnce(() => reply(200, { id: 1 }));
    expect(await releasePayment("cart_01", "en")).toEqual({ refused: "try_again", status: 503 });
  });
});

describe("readOrderPage", () => {
  it("reads the order for its id and key, in the page's language", async () => {
    fetchMock.mockImplementation(() => reply(200, testOrder()));
    expect(await readOrderPage("order_1", "key/1", "ar")).toEqual(testOrder());
    expect(call()[0]).toBe("http://localhost:9000/store/order-pages/order_1/key%2F1");
    expect(new Headers(call()[1].headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it("gives not_found for a wrong link, and null when the shop can't say", async () => {
    fetchMock.mockImplementationOnce(() => reply(404, { code: "not_found", message: "m" }));
    expect(await readOrderPage("order_1", "wrong", "en")).toBe("not_found");
    fetchMock.mockImplementationOnce(() => reply(500, {}));
    expect(await readOrderPage("order_1", "key", "en")).toBeNull();
    fetchMock.mockImplementationOnce(() => reply(200, { number: "1042" }));
    expect(await readOrderPage("order_1", "key", "en")).toBeNull();
  });
});

// T076, contracts/store-api.md POST /store/order-pages/:id/:key/cancel-request.
describe("askToCancel", () => {
  const waiting = testOrder({
    cancelRequest: { status: "waiting", at: "2026-12-23T08:00:00.000Z" },
  });

  it("sends the reason in the page's language and answers the order", async () => {
    fetchMock.mockImplementation(() => reply(201, waiting));
    expect(await askToCancel("order_1", "key/1", "We're moving.", "ar")).toEqual({
      order: waiting,
    });
    expect(call()[0]).toBe(
      "http://localhost:9000/store/order-pages/order_1/key%2F1/cancel-request",
    );
    expect(call()[1].method).toBe("POST");
    expect(sent()).toEqual({ reason: "We're moving." });
    expect(new Headers(call()[1].headers).get("x-medusa-locale")).toBe("ar-EG");
    await askToCancel("order_1", "key", undefined, "en");
    expect(sent(1)).toEqual({});
  });

  it("passes a refusal's code and status on", async () => {
    fetchMock.mockImplementationOnce(() => reply(409, { code: "already_waiting", message: "m" }));
    expect(await askToCancel("order_1", "key", undefined, "en")).toEqual({
      refused: "already_waiting",
      status: 409,
    });
    fetchMock.mockImplementationOnce(() => reply(404, { code: "not_found", message: "m" }));
    expect(await askToCancel("order_1", "wrong", undefined, "en")).toEqual({
      refused: "not_found",
      status: 404,
    });
  });

  it("says to try again when the shop is down or answers something else", async () => {
    fetchMock.mockImplementationOnce(() => reply(502, {}));
    expect(await askToCancel("order_1", "key", undefined, "en")).toEqual({
      refused: "try_again",
      status: 503,
    });
    fetchMock.mockImplementationOnce(() => reply(201, { number: "1042" }));
    expect(await askToCancel("order_1", "key", undefined, "en")).toEqual({
      refused: "try_again",
      status: 503,
    });
  });
});

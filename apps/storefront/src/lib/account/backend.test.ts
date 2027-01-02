// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addressInput, medusaAddress, testAddress, testPiece, testToken } from "@/test/account";
import { backendEnv } from "@/test/categories";
import { testOrder } from "@/test/order";
import {
  accountBag,
  addAddress,
  askSignInLink,
  askToCancelAccountOrder,
  changeWishlist,
  deleteAddress,
  editAddress,
  joinBag,
  makeAccount,
  readAccountOrder,
  readAddresses,
  readEmail,
  readOrders,
  readWishlist,
  refreshToken,
  signInWithLink,
} from "./backend";

// T110, contracts/store-api.md "Accounts": the storefront's server asking the backend about an
// account, with the token; the browser never sees it.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
const down = () => Promise.reject(new TypeError("down"));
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
const header = (name: string, n = 0) => new Headers(call(n)[1].headers).get(name);
const token = testToken();

describe("askSignInLink", () => {
  it("asks for the link in the page's language, with the shopper's address", async () => {
    fetchMock.mockImplementation(() => reply(202, {}));
    const link = { email: "mona@example.com", locale: "ar" as const, next: "/ar/checkout" };
    expect(await askSignInLink(link, "203.0.113.9")).toBe("sent");
    expect(call()[0]).toBe("http://localhost:9000/store/sign-in-links");
    expect(sent()).toEqual(link);
    expect(header("x-forwarded-for")).toBe("203.0.113.9");
    expect(header("x-medusa-locale")).toBe("ar-EG");
  });

  it("sends no address it doesn't have, and passes a refusal on", async () => {
    fetchMock.mockImplementation(() => reply(429, { code: "too_many", message: "m" }));
    expect(await askSignInLink({ email: "a@b.co", locale: "en" }, null)).toEqual({
      refused: "too_many",
      status: 429,
    });
    expect(header("x-forwarded-for")).toBeNull();
  });

  it.each([[down], [() => reply(500, {})]])(
    "asks to try again when the shop can't answer",
    async (answer) => {
      fetchMock.mockImplementation(answer);
      expect(await askSignInLink({ email: "a@b.co", locale: "en" }, null)).toEqual({
        refused: "try_again",
        status: 503,
      });
    },
  );
});

describe("signInWithLink", () => {
  it("gives Medusa's token for the link's email and key", async () => {
    fetchMock.mockImplementation(() => reply(200, { token }));
    expect(await signInWithLink("mona@example.com", "k3y")).toEqual({ token });
    expect(call()[0]).toBe("http://localhost:9000/auth/customer/email-link");
    expect(sent()).toEqual({ email: "mona@example.com", key: "k3y" });
  });

  it("calls a wrong, expired or used key `link`", async () => {
    fetchMock.mockImplementation(() => reply(401, { message: "Unauthorized" }));
    expect(await signInWithLink("mona@example.com", "old")).toEqual({
      refused: "link",
      status: 401,
    });
  });

  it.each([
    ["is down", down, "try_again", 503],
    ["refuses", () => reply(400, { code: "invalid", message: "m" }), "invalid", 400],
    ["answers no token", () => reply(200, {}), "try_again", 503],
  ])("passes it on when the shop %s", async (_, answer, refused, status) => {
    fetchMock.mockImplementation(answer);
    expect(await signInWithLink("mona@example.com", "k")).toEqual({ refused, status });
  });
});

describe("makeAccount and refreshToken", () => {
  it("makes the account for the email signed in, then gives a token that carries it", async () => {
    const fresh = testToken("cus_new");
    fetchMock
      .mockImplementationOnce(() => reply(200, { customer: { id: "cus_new" } }))
      .mockImplementationOnce(() => reply(200, { token: fresh }));
    expect(await makeAccount(testToken(""), "mona@example.com")).toBe(fresh);
    expect(call(0)[0]).toBe("http://localhost:9000/store/customers");
    expect(sent(0)).toEqual({ email: "mona@example.com" });
    expect(header("authorization", 0)).toBe(`Bearer ${testToken("")}`);
    expect(call(1)[0]).toBe("http://localhost:9000/auth/token/refresh");
    expect(header("authorization", 1)).toBe(`Bearer ${testToken("")}`);
  });

  it("gives null when the account can't be made or the token refreshed", async () => {
    fetchMock.mockImplementationOnce(() => reply(400, { code: "invalid" }));
    expect(await makeAccount(token, "mona@example.com")).toBeNull();
    fetchMock.mockImplementationOnce(down);
    expect(await refreshToken(token)).toBeNull();
    fetchMock.mockImplementationOnce(() => reply(200, { token: 42 }));
    expect(await refreshToken(token)).toBeNull();
  });
});

describe("reading the account", () => {
  it("reads the email, the orders, the addresses and the wishlist with the token", async () => {
    const orders = [
      {
        id: "order_2",
        number: 1045,
        placedAt: "2026-12-23T08:00:00.000Z",
        status: "placed",
        total: 23_220,
      },
    ];
    fetchMock
      .mockImplementationOnce(() => reply(200, { customer: { email: "mona@example.com" } }))
      .mockImplementationOnce(() => reply(200, orders))
      .mockImplementationOnce(() =>
        reply(200, {
          addresses: [
            medusaAddress(testAddress({ id: "cuaddr_gz", isDefault: false })),
            medusaAddress(),
          ],
        }),
      )
      .mockImplementationOnce(() => reply(200, [testPiece()]));
    expect(await readEmail(token)).toBe("mona@example.com");
    expect(await readOrders(token, "ar")).toEqual(orders);
    expect(await readAddresses(token)).toEqual([
      testAddress(),
      testAddress({ id: "cuaddr_gz", isDefault: false }),
    ]);
    expect(await readWishlist(token, "ar")).toEqual([testPiece()]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "http://localhost:9000/store/customers/me",
      "http://localhost:9000/store/customers/me/orders-all",
      "http://localhost:9000/store/customers/me/addresses",
      "http://localhost:9000/store/customers/me/wishlist",
    ]);
    expect(header("authorization", 2)).toBe(`Bearer ${token}`);
    expect(header("x-medusa-locale", 1)).toBe("ar-EG");
  });

  it("reads an address Medusa keeps without its parts as empty ones", async () => {
    fetchMock.mockImplementation(() =>
      reply(200, {
        addresses: [
          { id: "cuaddr_1", first_name: null, is_default_shipping: false, metadata: null },
        ],
      }),
    );
    expect(await readAddresses(token)).toEqual([
      testAddress({
        id: "cuaddr_1",
        name: "",
        mobile: "",
        governorate: "",
        city: "",
        street: "",
        building: "",
        floor: "",
        apartment: "",
        isDefault: false,
      }),
    ]);
  });

  it("says a token that no longer works is `signed_out`", async () => {
    fetchMock.mockImplementation(() => reply(401, { message: "Unauthorized" }));
    expect(await readEmail(token)).toBe("signed_out");
    expect(await readOrders(token, "en")).toBe("signed_out");
  });

  it("says the same when its customer is gone: the trial was cleared, or they were erased", async () => {
    fetchMock.mockImplementation(() => reply(404, { message: "Customer was not found" }));
    expect(await readEmail(token)).toBe("signed_out");
    expect(await readOrders(token, "en")).toBe("signed_out");
  });

  it.each([
    ["is down", down],
    ["refuses", () => reply(500, {})],
    ["answers something else", () => reply(200, { customer: {} })],
  ])("gives null when the shop %s", async (_, answer) => {
    fetchMock.mockImplementation(answer);
    expect(await readEmail(token)).toBeNull();
  });

  it("says when an answer is not as expected", async () => {
    fetchMock.mockImplementation(() => reply(200, [{ id: 1 }]));
    expect(await readOrders(token, "en")).toBeNull();
    expect(console.error).toHaveBeenCalledWith(
      "The backend's answer to /store/customers/me/orders-all is not as expected",
    );
  });
});

describe("one of the account's orders", () => {
  it("reads it, in the page's language", async () => {
    fetchMock.mockImplementation(() => reply(200, testOrder()));
    expect(await readAccountOrder(token, "order/1", "ar")).toEqual(testOrder());
    expect(call()[0]).toBe("http://localhost:9000/store/customers/me/orders/order%2F1");
  });

  it.each([
    [404, { code: "not_found" }, "not_found"],
    [401, {}, "signed_out"],
    [500, {}, null],
    [200, { number: "x" }, null],
  ])("answers %s as %s", async (status, body, read) => {
    fetchMock.mockImplementation(() => reply(status, body));
    expect(await readAccountOrder(token, "order_1", "en")).toBe(read);
  });

  it("asks to cancel it with a reason or without", async () => {
    fetchMock.mockImplementation(() => reply(201, testOrder()));
    expect(await askToCancelAccountOrder(token, "order_1", "Moving house", "ar")).toEqual({
      order: testOrder(),
    });
    expect(call()[0]).toBe(
      "http://localhost:9000/store/customers/me/orders/order_1/cancel-request",
    );
    expect(sent()).toEqual({ reason: "Moving house" });
    await askToCancelAccountOrder(token, "order_1", undefined, "en");
    expect(sent(1)).toEqual({});
  });

  it("passes a refusal on, and asks to try again on an answer it can't read", async () => {
    fetchMock.mockImplementationOnce(() => reply(409, { code: "delivered" }));
    expect(await askToCancelAccountOrder(token, "o", undefined, "en")).toEqual({
      refused: "delivered",
      status: 409,
    });
    fetchMock.mockImplementationOnce(() => reply(201, {}));
    expect(await askToCancelAccountOrder(token, "o", undefined, "en")).toEqual({
      refused: "try_again",
      status: 503,
    });
  });
});

describe("the account's bag", () => {
  it("finds the open bag, or none", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cartId: "cart_acc" }));
    expect(await accountBag(token)).toBe("cart_acc");
    expect(call()[0]).toBe("http://localhost:9000/store/customers/me/bag");
    fetchMock.mockImplementationOnce(() => reply(200, { cartId: null }));
    expect(await accountBag(token)).toBeNull();
    fetchMock.mockImplementationOnce(down);
    expect(await accountBag(token)).toBeNull();
  });

  it("joins the device's bag to the account's", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { cartId: "cart_acc" }));
    expect(await joinBag(token, "cart_dev")).toBe("cart_acc");
    expect(call()[0]).toBe("http://localhost:9000/store/customers/me/bag/join");
    expect(sent()).toEqual({ cart_id: "cart_dev" });
    fetchMock.mockImplementationOnce(() => reply(404, { code: "no_bag" }));
    expect(await joinBag(token, "cart_gone")).toBeNull();
  });
});

describe("saved addresses", () => {
  const parts = addressInput({ landmark: " By the\u000b club " });

  it("adds one as Medusa keeps it, the parts trimmed and the rest in its metadata", async () => {
    fetchMock.mockImplementation(() => reply(200, { customer: {} }));
    expect(await addAddress(token, { ...parts, name: " Mona Hassan " }, true)).toBe("saved");
    expect(call()[0]).toBe("http://localhost:9000/store/customers/me/addresses");
    expect(call()[1].method).toBe("POST");
    expect(sent()).toEqual({
      first_name: "Mona Hassan",
      last_name: "",
      phone: "+201012345678",
      country_code: "eg",
      province: "eg-alx",
      city: "Smouha",
      address_1: "Fawzy Moaz Street",
      metadata: { building: "12", floor: "4", apartment: "8", landmark: "By the club" },
      is_default_shipping: true,
    });
  });

  it("changes and deletes one by its id", async () => {
    fetchMock.mockImplementation(() => reply(200, {}));
    expect(await editAddress(token, "cuaddr/1", parts, false)).toBe("saved");
    expect(call(0)[0]).toBe("http://localhost:9000/store/customers/me/addresses/cuaddr%2F1");
    expect(call(0)[1].method).toBe("POST");
    expect((sent(0) as { is_default_shipping: boolean }).is_default_shipping).toBe(false);
    expect(await deleteAddress(token, "cuaddr_1")).toBe("saved");
    expect(call(1)[0]).toBe("http://localhost:9000/store/customers/me/addresses/cuaddr_1");
    expect(call(1)[1].method).toBe("DELETE");
  });

  it("passes on the fields to fix, and a refusal without them", async () => {
    fetchMock.mockImplementationOnce(() =>
      reply(400, { code: "details", fields: ["mobile", "building"] }),
    );
    expect(await addAddress(token, parts, false)).toEqual({
      refused: "details",
      status: 400,
      fields: ["mobile", "building"],
    });
    fetchMock.mockImplementationOnce(() => reply(404, { code: "not_found" }));
    expect(await deleteAddress(token, "x")).toEqual({ refused: "not_found", status: 404 });
  });
});

describe("the wishlist", () => {
  it("saves a piece and answers the list", async () => {
    fetchMock.mockImplementation(() => reply(200, [testPiece()]));
    expect(await changeWishlist(token, "prod_sofa", true, "ar")).toEqual({
      wishlist: [testPiece()],
    });
    expect(call()[0]).toBe("http://localhost:9000/store/customers/me/wishlist");
    expect(call()[1].method).toBe("POST");
    expect(sent()).toEqual({ product_id: "prod_sofa" });
  });

  it("removes a piece by its id", async () => {
    fetchMock.mockImplementation(() => reply(200, []));
    expect(await changeWishlist(token, "prod/1", false, "en")).toEqual({ wishlist: [] });
    expect(call()[0]).toBe("http://localhost:9000/store/customers/me/wishlist/prod%2F1");
    expect(call()[1].method).toBe("DELETE");
  });

  it("passes a refusal on, and asks to try again on an answer it can't read", async () => {
    fetchMock.mockImplementationOnce(() => reply(404, { code: "not_found" }));
    expect(await changeWishlist(token, "p", true, "en")).toEqual({
      refused: "not_found",
      status: 404,
    });
    fetchMock.mockImplementationOnce(() => reply(200, { pieces: [] }));
    expect(await changeWishlist(token, "p", true, "en")).toEqual({
      refused: "try_again",
      status: 503,
    });
  });
});

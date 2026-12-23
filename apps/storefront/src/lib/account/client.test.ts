import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addressInput, testAddress, testPiece } from "@/test/account";
import { askLink, changeAddress, changeWishlist, readWishlist, signIn, signOut } from "./client";

// T110, contracts/routes.md: the account's routes as the pages call them, in the page's language;
// what changed comes back, or the code of what went wrong.
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
const changed = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  window.addEventListener("casamia:bag", changed);
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.removeEventListener("casamia:bag", changed);
  fetchMock.mockReset();
  changed.mockReset();
});

const call = (n = 0) => fetchMock.mock.calls[n] as [string, RequestInit];
const sent = (n = 0) => JSON.parse(call(n)[1].body as string) as unknown;

describe("signing in", () => {
  it("asks for a link, and says why not", async () => {
    fetchMock.mockImplementationOnce(() => reply(202, {}));
    expect(await askLink("ar", { email: "mona@example.com", save: "prod_sofa" })).toBe("sent");
    expect(call()[0]).toBe("/api/account/sign-in-link?locale=ar");
    expect(call()[1].method).toBe("POST");
    expect(sent()).toEqual({ email: "mona@example.com", save: "prod_sofa" });
    fetchMock.mockImplementationOnce(() => reply(429, { error: "too_many" }));
    expect(await askLink("en", { email: "mona@example.com" })).toBe("too_many");
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
    expect(await askLink("en", { email: "mona@example.com" })).toBe("try_again");
  });

  it("signs in with the link and tells Bag (n), which may have joined the account's", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, { address: "/en/checkout" }));
    const link = { email: "mona@example.com", key: "k3y", next: "/en/checkout" };
    expect(await signIn("en", link)).toEqual({ address: "/en/checkout" });
    expect(call()[0]).toBe("/api/account/sign-in?locale=en");
    expect(sent()).toEqual(link);
    expect(changed).toHaveBeenCalledOnce();
    fetchMock.mockImplementationOnce(() => reply(401, { error: "link" }));
    expect(await signIn("en", link)).toEqual({ error: "link" });
    expect(changed).toHaveBeenCalledOnce();
  });

  it("signs out, and Bag (n) is told", async () => {
    fetchMock.mockImplementationOnce(() => reply(200, {}));
    await signOut("ar");
    expect(call()[0]).toBe("/api/account/sign-out?locale=ar");
    expect(call()[1].body).toBeUndefined();
    expect(changed).toHaveBeenCalledOnce();
  });
});

describe("saved addresses", () => {
  const input = addressInput();

  it("adds, changes and deletes, each answering the list", async () => {
    fetchMock.mockImplementation(() => reply(200, [testAddress()]));
    expect(await changeAddress("en", null, input)).toEqual([testAddress()]);
    expect(await changeAddress("en", "cuaddr/1", input)).toEqual([testAddress()]);
    expect(await changeAddress("en", "cuaddr_1", null)).toEqual([testAddress()]);
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ["/api/account/addresses?locale=en", "POST"],
      ["/api/account/addresses/cuaddr%2F1?locale=en", "PATCH"],
      ["/api/account/addresses/cuaddr_1?locale=en", "DELETE"],
    ]);
    expect(sent(1)).toEqual(input);
  });

  it("passes the fields to fix on", async () => {
    fetchMock.mockImplementation(() => reply(400, { error: "details", fields: ["mobile"] }));
    expect(await changeAddress("en", null, input)).toEqual({
      error: "details",
      fields: ["mobile"],
    });
  });
});

describe("the wishlist", () => {
  it("reads it, saves a piece with the page to come back to, and removes one", async () => {
    fetchMock.mockImplementation(() => reply(200, [testPiece()]));
    expect(await readWishlist("ar")).toEqual([testPiece()]);
    expect(await changeWishlist("ar", "prod_sofa", true, "/ar/products/nile-sofa")).toEqual([
      testPiece(),
    ]);
    expect(await changeWishlist("ar", "prod/1", false, "")).toEqual([testPiece()]);
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ["/api/wishlist?locale=ar", "GET"],
      ["/api/wishlist?locale=ar", "POST"],
      ["/api/wishlist/prod%2F1?locale=ar", "DELETE"],
    ]);
    expect(sent(1)).toEqual({ productId: "prod_sofa", next: "/ar/products/nile-sofa" });
  });

  it("gives a guest the sign-in page's address", async () => {
    fetchMock.mockImplementation(() =>
      reply(401, { error: "signed_out", address: "/en/account/sign-in?save=p" }),
    );
    expect(await changeWishlist("en", "p", true, "/en/products/x")).toEqual({
      error: "signed_out",
      address: "/en/account/sign-in?save=p",
    });
  });
});

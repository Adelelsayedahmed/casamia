// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { testToken } from "@/test/account";
import { testBag } from "@/test/bag";
import { cookiesOf, useBackend } from "@/test/handlers";
import { POST } from "./route";

// T111, research R10, R11: POST /api/account/sign-in signs in with the link's email and key. The
// first sign-in makes the account; the device's bag joins the account's; a piece asked for is
// saved; the answer says where to go, on this site only.
const backend = useBackend();
const signIn = (body: unknown, cookie?: string) =>
  POST(
    new NextRequest("https://shop.example/api/account/sign-in?locale=ar", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: cookie === undefined ? {} : { cookie },
    }),
  );
const mona = testToken("cus_mona");
const link = { email: " Mona@Example.com ", key: "k3y" };

describe("POST /api/account/sign-in", () => {
  it("signs in an account, joins the device's bag to it, and goes to the account", async () => {
    backend.answer("POST /auth/customer/email-link", 200, { token: mona });
    backend.answer("POST /store/customers/me/bag/join", 200, { cartId: "cart_acc" });
    backend.answer("POST /store/carts/cart_acc/check", 200, testBag({ id: "cart_acc", count: 2 }));
    const response = await signIn(link, "casamia_bag=cart_dev");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ address: "/ar/account" });
    expect(backend.calls()).toEqual([
      "POST /auth/customer/email-link",
      "POST /store/customers/me/bag/join",
      "POST /store/carts/cart_acc/check",
    ]);
    expect(backend.sent(0).body).toEqual({ email: "mona@example.com", key: "k3y" });
    expect(backend.sent(1).body).toEqual({ cart_id: "cart_dev" });
    expect(backend.sent(1).headers.get("authorization")).toBe(`Bearer ${mona}`);
    expect(cookiesOf(response)).toEqual({
      casamia_session: mona,
      casamia_signed_in: "1",
      casamia_bag: "cart_acc",
      casamia_bag_n: "2",
    });
  });

  it("the first time, makes the account with the email signed in and keeps its new token", async () => {
    const first = testToken("");
    backend.answer("POST /auth/customer/email-link", 200, { token: first });
    backend.answer("POST /store/customers", 200, { customer: { id: "cus_new" } });
    backend.answer("POST /auth/token/refresh", 200, { token: mona });
    backend.answer("GET /store/customers/me/bag", 200, { cartId: null });
    const response = await signIn(link);
    expect(backend.calls()).toEqual([
      "POST /auth/customer/email-link",
      "POST /store/customers",
      "POST /auth/token/refresh",
      "GET /store/customers/me/bag",
    ]);
    expect(backend.sent(1).body).toEqual({ email: "mona@example.com" });
    expect(cookiesOf(response)).toEqual({ casamia_session: mona, casamia_signed_in: "1" });
  });

  it("brings the account's bag to a device without one, and saves the piece asked for", async () => {
    backend.answer("POST /auth/customer/email-link", 200, { token: mona });
    backend.answer("GET /store/customers/me/bag", 200, { cartId: "cart_acc" });
    backend.answer("POST /store/carts/cart_acc/check", 200, testBag({ id: "cart_acc" }));
    backend.answer("POST /store/customers/me/wishlist", 200, []);
    const response = await signIn({
      ...link,
      next: "/ar/products/nile-sofa",
      save: "prod_sofa",
    });
    expect(await response.json()).toEqual({ address: "/ar/products/nile-sofa" });
    expect(backend.calls().at(-1)).toBe("POST /store/customers/me/wishlist");
    expect(backend.sent(3).body).toEqual({ product_id: "prod_sofa" });
    expect(cookiesOf(response).casamia_bag).toBe("cart_acc");
  });

  it("never leads off the site", async () => {
    backend.answer("POST /auth/customer/email-link", 200, { token: mona });
    backend.answer("GET /store/customers/me/bag", 200, { cartId: null });
    const response = await signIn({ ...link, next: "//evil.example" });
    expect(await response.json()).toEqual({ address: "/ar/account" });
  });

  it("drops a device's bag that is not the account's to keep", async () => {
    backend.answer("POST /auth/customer/email-link", 200, { token: mona });
    backend.answer("POST /store/customers/me/bag/join", 404, { code: "no_bag" });
    backend.answer("GET /store/customers/me/bag", 200, { cartId: null });
    const response = await signIn(link, "casamia_bag=cart_other");
    expect(cookiesOf(response)).toEqual({
      casamia_session: mona,
      casamia_signed_in: "1",
      casamia_bag: "",
      casamia_bag_n: "",
    });
  });

  it("keeps the session when the bag can't be checked, and the cookies of a bag it can't read", async () => {
    backend.answer("POST /auth/customer/email-link", 200, { token: mona });
    backend.answer("POST /store/customers/me/bag/join", 200, { cartId: "cart_acc" });
    backend.down("POST /store/carts/cart_acc/check");
    const response = await signIn(link, "casamia_bag=cart_acc");
    expect(response.status).toBe(200);
    expect(cookiesOf(response).casamia_session).toBe(mona);
    expect(cookiesOf(response).casamia_bag).toBe("");
  });

  it("says a wrong, expired or used link is `link`, and keeps every cookie", async () => {
    backend.answer("POST /auth/customer/email-link", 401, { message: "Unauthorized" });
    const response = await signIn(link, "casamia_bag=cart_dev");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "link" });
    expect(cookiesOf(response)).toEqual({});
  });

  it("asks to try again when the account can't be made", async () => {
    backend.answer("POST /auth/customer/email-link", 200, { token: testToken("") });
    const response = await signIn(link);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
    expect(cookiesOf(response)).toEqual({});
  });

  it.each([["not json"], [{ email: "a@b.co" }], [{ ...link, key: "k".repeat(201) }]])(
    "refuses %j, and asks nothing",
    async (body) => {
      const response = await signIn(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
      expect(backend.calls()).toEqual([]);
    },
  );
});

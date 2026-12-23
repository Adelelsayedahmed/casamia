// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { testPiece } from "@/test/account";
import { useBackend } from "@/test/handlers";
import { DELETE } from "./[productId]/route";
import { GET, POST } from "./route";

// T121, FR-036, contracts/routes.md: GET and POST /api/wishlist, DELETE /api/wishlist/{productId}
// with the session's token. A guest gets 401 with `/account/sign-in?next=…&save=…`.
const backend = useBackend();
const session = "casamia_session=t0ken";
const request = (method: string, path: string, body?: unknown, cookie = session) =>
  new NextRequest(`https://shop.example${path}`, {
    method,
    headers: { cookie },
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
const save = { productId: "prod_sofa", next: "/en/products/nile-sofa" };
const signInHere = "/en/account/sign-in?next=%2Fen%2Fproducts%2Fnile-sofa&save=prod_sofa";

describe("the wishlist's routes", () => {
  it("reads the wishlist in the page's language", async () => {
    backend.answer("GET /store/customers/me/wishlist", 200, [testPiece()]);
    const response = await GET(request("GET", "/api/wishlist?locale=ar"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual([testPiece()]);
    expect(backend.sent().headers.get("authorization")).toBe("Bearer t0ken");
    expect(backend.sent().headers.get("x-medusa-locale")).toBe("ar-EG");
  });

  it.each([
    [401, {}, 401, "signed_out"],
    [500, {}, 503, "try_again"],
  ])("answers a backend's %s reading it as %s %s", async (status, body, answered, error) => {
    backend.answer("GET /store/customers/me/wishlist", status, body);
    const response = await GET(request("GET", "/api/wishlist"));
    expect(response.status).toBe(answered);
    expect(await response.json()).toEqual({ error });
  });

  it("saves a piece and removes one, each answering the list", async () => {
    backend.answer("POST /store/customers/me/wishlist", 200, [testPiece()]);
    backend.answer("DELETE /store/customers/me/wishlist/prod_sofa", 200, []);
    const saved = await POST(request("POST", "/api/wishlist?locale=en", save));
    expect(await saved.json()).toEqual([testPiece()]);
    expect(backend.sent().body).toEqual({ product_id: "prod_sofa" });
    const removed = await DELETE(request("DELETE", "/api/wishlist/prod_sofa"), {
      params: Promise.resolve({ productId: "prod_sofa" }),
    });
    expect(removed.headers.get("cache-control")).toBe("no-store");
    expect(await removed.json()).toEqual([]);
  });

  it("sends a guest, or an ended session, to sign in and back, the piece saved once in", async () => {
    let response = await POST(request("POST", "/api/wishlist?locale=en", save, ""));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "signed_out", address: signInHere });
    expect(backend.calls()).toEqual([]);
    backend.answer("POST /store/customers/me/wishlist", 401, {});
    response = await POST(request("POST", "/api/wishlist?locale=en", save));
    expect(await response.json()).toEqual({ error: "signed_out", address: signInHere });
  });

  it("passes a refusal on: a piece that isn't shown", async () => {
    backend.answer("POST /store/customers/me/wishlist", 404, { code: "not_found" });
    const response = await POST(request("POST", "/api/wishlist", save));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
    backend.answer("DELETE /store/customers/me/wishlist/p", 500, {});
    const removed = await DELETE(request("DELETE", "/api/wishlist/p"), {
      params: Promise.resolve({ productId: "p" }),
    });
    expect(removed.status).toBe(503);
  });

  it("answers 401 without a session, and refuses what isn't a piece", async () => {
    expect((await GET(request("GET", "/api/wishlist", undefined, ""))).status).toBe(401);
    const removed = await DELETE(request("DELETE", "/api/wishlist/p", undefined, ""), {
      params: Promise.resolve({ productId: "p" }),
    });
    expect(removed.status).toBe(401);
    for (const body of ["not json", { productId: "", next: "/" }, { productId: "p" }]) {
      const response = await POST(request("POST", "/api/wishlist", body));
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
    }
    expect(backend.calls()).toEqual([]);
  });
});

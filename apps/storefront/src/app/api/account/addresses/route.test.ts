// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { addressInput, medusaAddress, testAddress } from "@/test/account";
import { useBackend } from "@/test/handlers";
import { DELETE, PATCH } from "./[id]/route";
import { POST } from "./route";

// T110, FR-035, contracts/routes.md: POST /api/account/addresses, PATCH and DELETE
// /api/account/addresses/{id} change the saved addresses with the session's token and answer
// the list, the default first. Signed out: 401.
const backend = useBackend();
const input = addressInput();
const session = { cookie: "casamia_session=t0ken" };
const request = (method: string, path: string, body?: unknown, headers = session) =>
  new NextRequest(`https://shop.example${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const listed = () => {
  backend.answer("GET /store/customers/me/addresses", 200, {
    addresses: [medusaAddress(testAddress({ id: "cuaddr_gz", isDefault: false })), medusaAddress()],
  });
};

describe("the account's addresses", () => {
  it("adds one and answers the list, the default first", async () => {
    backend.answer("POST /store/customers/me/addresses", 200, {});
    listed();
    const response = await POST(request("POST", "/api/account/addresses", input));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual([
      testAddress(),
      testAddress({ id: "cuaddr_gz", isDefault: false }),
    ]);
    expect(backend.calls()).toEqual([
      "POST /store/customers/me/addresses",
      "GET /store/customers/me/addresses",
    ]);
    expect(backend.sent().headers.get("authorization")).toBe("Bearer t0ken");
    expect(backend.sent(1).body).toBeNull();
    expect((backend.sent().body as { is_default_shipping: boolean }).is_default_shipping).toBe(
      true,
    );
  });

  it("changes and deletes one by its id", async () => {
    backend.answer("POST /store/customers/me/addresses/cuaddr_gz", 200, {});
    backend.answer("DELETE /store/customers/me/addresses/cuaddr_gz", 200, {});
    listed();
    const changed = await PATCH(
      request("PATCH", "/api/account/addresses/cuaddr_gz", { ...input, isDefault: false }),
      at("cuaddr_gz"),
    );
    expect(changed.status).toBe(200);
    const deleted = await DELETE(
      request("DELETE", "/api/account/addresses/cuaddr_gz"),
      at("cuaddr_gz"),
    );
    expect(deleted.status).toBe(200);
    expect(backend.calls()).toEqual([
      "POST /store/customers/me/addresses/cuaddr_gz",
      "GET /store/customers/me/addresses",
      "DELETE /store/customers/me/addresses/cuaddr_gz",
      "GET /store/customers/me/addresses",
    ]);
  });

  it("passes the fields to fix on", async () => {
    backend.answer("POST /store/customers/me/addresses", 400, {
      code: "details",
      fields: ["mobile"],
    });
    const response = await POST(request("POST", "/api/account/addresses", input));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "details", fields: ["mobile"] });
  });

  it("says signed_out for a token that no longer works, before or after the change", async () => {
    backend.answer("POST /store/customers/me/addresses", 401, {});
    let response = await POST(request("POST", "/api/account/addresses", input));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "signed_out" });
    backend.answer("POST /store/customers/me/addresses", 200, {});
    backend.answer("GET /store/customers/me/addresses", 401, {});
    response = await POST(request("POST", "/api/account/addresses", input));
    expect(await response.json()).toEqual({ error: "signed_out" });
  });

  it("asks to try again when the list can't be read after the change", async () => {
    backend.answer("DELETE /store/customers/me/addresses/cuaddr_1", 200, {});
    backend.down("GET /store/customers/me/addresses");
    const response = await DELETE(
      request("DELETE", "/api/account/addresses/cuaddr_1"),
      at("cuaddr_1"),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "try_again" });
  });

  it("answers 401 without a session, and asks nothing", async () => {
    const none = { cookie: "" };
    for (const response of [
      await POST(request("POST", "/api/account/addresses", input, none)),
      await PATCH(request("PATCH", "/api/account/addresses/a", input, none), at("a")),
      await DELETE(request("DELETE", "/api/account/addresses/a", undefined, none), at("a")),
    ]) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "signed_out" });
    }
    expect(backend.calls()).toEqual([]);
  });

  it.each([["not json"], [{ ...input, isDefault: "yes" }], [{ ...input, city: "x".repeat(301) }]])(
    "refuses %j, and asks nothing",
    async (body) => {
      for (const response of [
        await POST(request("POST", "/api/account/addresses", body)),
        await PATCH(request("PATCH", "/api/account/addresses/a", body), at("a")),
      ]) {
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: "invalid" });
      }
      expect(backend.calls()).toEqual([]);
    },
  );
});

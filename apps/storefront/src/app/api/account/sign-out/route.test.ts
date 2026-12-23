// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cookiesOf } from "@/test/handlers";
import { POST } from "./route";

// T110, contracts/routes.md: POST /api/account/sign-out drops the session's cookies and the
// bag's, so the device keeps nothing of the account.
describe("POST /api/account/sign-out", () => {
  it("drops the session and the bag", () => {
    const response = POST();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(cookiesOf(response)).toEqual({
      casamia_session: "",
      casamia_signed_in: "",
      casamia_bag: "",
      casamia_bag_n: "",
    });
  });
});

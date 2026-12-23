// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sessionToken, stillSignedIn } from "./page";

// T111, contracts/routes.md: signed-out visits to `/account…` go to `/account/sign-in?next=…`.
const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === "casamia_session" && cookie.value !== undefined
          ? { value: cookie.value }
          : undefined,
    }),
}));
beforeEach(() => {
  cookie.value = undefined;
});

const redirectOf = (error: unknown) =>
  error instanceof Error && "digest" in error ? String(error.digest).split(";")[2] : null;

describe("the account pages' session", () => {
  it("gives the token", async () => {
    cookie.value = "t0ken";
    expect(await sessionToken("en", "/en/account")).toBe("t0ken");
  });

  it("sends a visit without one to sign in and back", async () => {
    const error = await sessionToken("ar", "/ar/account/addresses").catch((e: unknown) => e);
    expect(redirectOf(error)).toBe("/ar/account/sign-in?next=%2Far%2Faccount%2Faddresses");
  });

  it("sends an ended session to sign in, and keeps what was read", () => {
    expect(stillSignedIn("mona@example.com", "en", "/en/account")).toBe("mona@example.com");
    expect(stillSignedIn(null, "en", "/en/account")).toBeNull();
    let error: unknown = null;
    try {
      stillSignedIn("signed_out", "en", "/en/account/wishlist");
    } catch (thrown) {
      error = thrown;
    }
    expect(redirectOf(error)).toBe("/en/account/sign-in?next=%2Fen%2Faccount%2Fwishlist");
  });
});

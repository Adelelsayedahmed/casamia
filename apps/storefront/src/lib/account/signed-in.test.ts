import { afterEach, describe, expect, it } from "vitest";
import { signedIn } from "./signed-in";

// T110, contracts/routes.md "Cookies": pages that are the same for everyone read
// `casamia_signed_in` to know someone is signed in.
afterEach(() => {
  document.cookie = "casamia_signed_in=; max-age=0";
  document.cookie = "other=; max-age=0";
});

describe("signedIn", () => {
  it("is true only with the cookie set to 1", () => {
    expect(signedIn()).toBe(false);
    document.cookie = "other=1";
    document.cookie = "casamia_signed_in=0";
    expect(signedIn()).toBe(false);
    document.cookie = "casamia_signed_in=1";
    expect(signedIn()).toBe(true);
  });
});

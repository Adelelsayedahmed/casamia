import { describe, expect, it } from "vitest";
import nextConfig from "../next.config.ts";
import { securityHeaders } from "./headers.ts";

// contracts/routes.md, "Every response" (T181).
describe("security headers", () => {
  it("are the five the contract lists", () => {
    expect(securityHeaders).toEqual([
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ]);
  });

  it("go with every response of the storefront", async () => {
    expect(await nextConfig.headers?.()).toEqual([{ source: "/:path*", headers: securityHeaders }]);
  });
});

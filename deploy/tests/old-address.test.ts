// Feature 006 T048, US3, FR-032: after the move to the domain, a page's old address leads to the same
// page at the new one, in its language, and the old backend still takes Paymob's messages. The old
// names are stack.env's OLD_SITE_HOST and OLD_BACKEND_HOST.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, inject, it } from "vitest";
import { compose, HTTPS_PORT, httpsGet, httpsPost, stackEnv } from "./stack.ts";

const oldShop = `https://old-shop.localhost:${String(HTTPS_PORT)}`;
const oldBackend = `https://old-api.localhost:${String(HTTPS_PORT)}`;

describe("the addresses before the move", () => {
  it.each(["/", "/en", "/ar/products/nile-sofa?v=variant_1&x=%D9%83", "/en/help/returns"])(
    "lead to the same page for good: %s",
    async (path) => {
      const { status, headers } = await httpsGet(`${oldShop}${path}`, inject("caddyRootCa"));
      expect(status).toBe(308);
      expect(headers.location).toBe(`https://shop.localhost${path}`);
      // No browser keeps it for ever, so there is a way back.
      expect(headers["cache-control"]).toBe("max-age=3600");
    },
  );

  it("still take a payment's news, and send the team to the new back office", async () => {
    const ca = inject("caddyRootCa");
    // Without Paymob's signature it is refused, by the backend itself.
    const news = await httpsPost(`${oldBackend}/hooks/paymob`, ca, { type: "TRANSACTION" });
    const direct = await httpsPost(`https://api.localhost:${String(HTTPS_PORT)}/hooks/paymob`, ca, {
      type: "TRANSACTION",
    });
    expect(news.status).toBe(direct.status);
    expect(news.body).toBe(direct.body);
    expect((await httpsGet(`${oldBackend}/health`, ca)).status).toBe(200);
    for (const [path, to] of [
      ["/", "/app"],
      ["/app", "/app"],
      ["/app/orders/order_1?x=1", "/app/orders/order_1?x=1"],
    ]) {
      const { status, headers } = await httpsGet(`${oldBackend}${path as string}`, ca);
      expect(status).toBe(308);
      expect(headers.location).toBe(`https://api.localhost${to as string}`);
      expect(headers["cache-control"]).toBe("max-age=3600");
    }
  });

  it("are names of this machine alone, without a certificate, while there are none", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "casamia-env-")), "no-old.env");
    const settings = Object.entries({ ...stackEnv(), OLD_SITE_HOST: "", OLD_BACKEND_HOST: "" });
    writeFileSync(file, settings.map(([name, value]) => `${name}=${value}\n`).join(""));
    const { stdout } = await compose(["config", "--format", "json"], file);
    const { caddy } = (JSON.parse(stdout) as { services: { caddy: { environment: object } } })
      .services;
    expect(caddy.environment).toMatchObject({
      OLD_SITE_HOST: "http://old-site.localhost",
      OLD_BACKEND_HOST: "http://old-backend.localhost",
    });
  });
});

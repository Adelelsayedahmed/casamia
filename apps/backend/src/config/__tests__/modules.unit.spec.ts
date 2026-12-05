import { describe, expect, it } from "@jest/globals";
import { buildMedusaConfig, type Env } from "../modules";

// research R9, FR-010, FR-046, contracts/environment.md.
const required: Env = {
  DATABASE_URL: "postgres://casamia:casamia@localhost:5432/casamia",
  JWT_SECRET: "jwt-secret",
  COOKIE_SECRET: "cookie-secret",
  STORE_CORS: "http://localhost:3000",
  ADMIN_CORS: "http://localhost:9000",
  AUTH_CORS: "http://localhost:9000,http://localhost:3000",
};

const resolves = (env: Env) => buildMedusaConfig(env).modules.map((m) => m.resolve);

describe("buildMedusaConfig", () => {
  it("passes the required settings through to Medusa", () => {
    const { projectConfig } = buildMedusaConfig(required);
    expect(projectConfig).toMatchObject({
      databaseUrl: required.DATABASE_URL,
      http: {
        jwtSecret: "jwt-secret",
        cookieSecret: "cookie-secret",
        storeCors: "http://localhost:3000",
        adminCors: "http://localhost:9000",
        authCors: "http://localhost:9000,http://localhost:3000",
      },
    });
  });

  it.each(Object.keys(required))("stops with a message naming %s when it is missing", (name) => {
    expect(() => buildMedusaConfig({ ...required, [name]: undefined })).toThrow(name);
    expect(() => buildMedusaConfig({ ...required, [name]: "  " })).toThrow(name);
  });

  it("names every missing setting at once", () => {
    expect(() => buildMedusaConfig({})).toThrow(
      "Missing required settings: DATABASE_URL, JWT_SECRET, COOKIE_SECRET, STORE_CORS, ADMIN_CORS, AUTH_CORS",
    );
  });

  describe("with REDIS_URL", () => {
    const redisUrl = "redis://localhost:6379";
    const config = buildMedusaConfig({ ...required, REDIS_URL: redisUrl });

    it("registers the Redis event bus, workflow engine, locking and cache modules", () => {
      expect(resolves({ ...required, REDIS_URL: redisUrl })).toEqual([
        "@medusajs/medusa/cache-redis",
        "@medusajs/medusa/event-bus-redis",
        "@medusajs/medusa/workflow-engine-redis",
        "@medusajs/medusa/locking",
      ]);
    });

    it("points every module at the Redis URL", () => {
      const { modules } = config;
      expect(modules[0]?.options).toEqual({ redisUrl });
      expect(modules[1]?.options).toEqual({ redisUrl });
      expect(modules[2]?.options).toEqual({ redis: { redisUrl } });
      expect(modules[3]?.options).toEqual({
        providers: [
          {
            resolve: "@medusajs/medusa/locking-redis",
            id: "locking-redis",
            is_default: true,
            options: { redisUrl },
          },
        ],
      });
      expect(config.projectConfig.redisUrl).toBe(redisUrl);
    });
  });

  it("registers none of them without REDIS_URL, so Medusa uses its in-memory modules", () => {
    expect(resolves(required)).toEqual([]);
    expect(resolves({ ...required, REDIS_URL: "" })).toEqual([]);
    expect(buildMedusaConfig(required).projectConfig.redisUrl).toBeUndefined();
  });

  it.each(["shared", "server", "worker"] as const)("maps WORKER_MODE=%s to workerMode", (mode) => {
    const env = { ...required, REDIS_URL: "redis://localhost:6379", WORKER_MODE: mode };
    expect(buildMedusaConfig(env).projectConfig.workerMode).toBe(mode);
  });

  it.each(["server", "worker"])("refuses WORKER_MODE=%s without REDIS_URL", (mode) => {
    for (const redis of [undefined, " "]) {
      expect(() => buildMedusaConfig({ ...required, WORKER_MODE: mode, REDIS_URL: redis })).toThrow(
        `WORKER_MODE=${mode} needs REDIS_URL`,
      );
    }
  });

  it("runs shared mode without Redis", () => {
    expect(buildMedusaConfig({ ...required, WORKER_MODE: "shared" }).projectConfig.workerMode).toBe(
      "shared",
    );
  });

  it("defaults workerMode to shared", () => {
    expect(buildMedusaConfig(required).projectConfig.workerMode).toBe("shared");
  });

  it("refuses an unknown WORKER_MODE, naming the setting", () => {
    expect(() => buildMedusaConfig({ ...required, WORKER_MODE: "both" })).toThrow(
      'WORKER_MODE must be one of shared, server, worker (got "both")',
    );
  });

  it("maps ADMIN_DISABLED=true to admin.disable", () => {
    expect(buildMedusaConfig({ ...required, ADMIN_DISABLED: "true" }).admin.disable).toBe(true);
    expect(buildMedusaConfig({ ...required, ADMIN_DISABLED: "false" }).admin.disable).toBe(false);
    expect(buildMedusaConfig(required).admin.disable).toBe(false);
  });

  it.each(["TRUE", "1", "yes", "off"])("refuses ADMIN_DISABLED=%s instead of guessing", (value) => {
    expect(() => buildMedusaConfig({ ...required, ADMIN_DISABLED: value })).toThrow(
      `ADMIN_DISABLED must be true or false (got "${value}")`,
    );
  });

  it("serves the admin from MEDUSA_BACKEND_URL, or the same origin when unset", () => {
    const url = "https://api.example.test";
    expect(buildMedusaConfig({ ...required, MEDUSA_BACKEND_URL: url }).admin.backendUrl).toBe(url);
    expect(buildMedusaConfig(required).admin.backendUrl).toBe("/");
  });
});

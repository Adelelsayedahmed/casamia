import { describe, expect, it } from "@jest/globals";
import type { ConfigModule } from "@medusajs/framework/types";
import { buildMedusaConfig, type Env, photoStorage, withoutDraftOrders } from "../modules";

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

const CATEGORY_MEDIA = "./src/modules/category-media";
const PRODUCT_DETAIL = "./src/modules/product-detail";
const CUSTOM_SIZE = "./src/modules/custom-size";
const LOOK = "./src/modules/look";
const REVIEW = "./src/modules/review";
const CANCEL_REQUEST = "./src/modules/cancel-request";
const WISHLIST = "./src/modules/wishlist";
const NEWSLETTER = "./src/modules/newsletter";
// Feature 004 D31: the payments the team asks for.
const PAYMENT_REQUEST = "./src/modules/payment-request";
const ORDER_REFUND = "./src/modules/order-refund";
// Feature 005 D36, D38: the people of the back office, and who did what.
const STAFF = "./src/modules/staff";
const TEAM_CHANGE = "./src/modules/team-change";
// Feature 005 D41: the homepage's content.
const SITE_CONTENT = "./src/modules/site-content";
/** Feature 005 D37: each order's stage and due day. */
const ORDER_PROGRESS = "./src/modules/order-progress";
// Feature 005 D40: the free consultations.
const CONSULTATION = "./src/modules/consultation";
/** Feature 005 D42: the returns. */
const RETURN_REQUEST = "./src/modules/return-request";
/** Medusa's notification module, with its providers (feature 003, research R9). */
const NOTIFICATION = "@medusajs/medusa/notification";
/** The custom modules, registered after Medusa's own. */
const CUSTOM = [
  CATEGORY_MEDIA,
  PRODUCT_DETAIL,
  CUSTOM_SIZE,
  LOOK,
  REVIEW,
  CANCEL_REQUEST,
  WISHLIST,
  NEWSLETTER,
  PAYMENT_REQUEST,
  ORDER_REFUND,
  STAFF,
  TEAM_CHANGE,
  SITE_CONTENT,
  ORDER_PROGRESS,
  CONSULTATION,
  RETURN_REQUEST,
];
/** Medusa's auth module, with the password and email-link providers (research R10). */
const AUTH = "@medusajs/medusa/auth";
/** Medusa's user module, with the invitations' 7 days (feature 005, research R3). */
const USER = "@medusajs/medusa/user";
/** Medusa's payment module, with the Paymob provider (feature 004, research R1). */
const PAYMENT = "@medusajs/medusa/payment";
/** The modules every configuration has: notifications, sign-in, payments, then the custom ones. */
const ALWAYS = [NOTIFICATION, AUTH, USER, PAYMENT, ...CUSTOM];

// Cloudflare R2 through Medusa's S3 file provider (D2, contracts/environment.md).
const s3: Env = {
  S3_ENDPOINT: "https://account-id.r2.cloudflarestorage.com",
  S3_BUCKET: "casamia-files",
  S3_REGION: "auto",
  S3_ACCESS_KEY_ID: "access-key-id",
  S3_SECRET_ACCESS_KEY: "secret-access-key",
  S3_FILE_URL: "https://files.example.test",
};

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

  it("signs customers in with an emailed link for 30 days, and the team with a password", () => {
    const { projectConfig, modules } = buildMedusaConfig(required);
    expect(projectConfig.http).toMatchObject({
      jwtExpiresIn: "30d",
      authMethodsPerActor: { user: ["emailpass"], customer: ["email-link"] },
    });
    expect(modules.find((m) => m.resolve === AUTH)?.options).toEqual({
      providers: [
        { resolve: "@medusajs/medusa/auth-emailpass", id: "emailpass" },
        { resolve: "./src/modules/email-link-auth", id: "email-link" },
      ],
    });
  });

  it("keeps an invitation to the back office for 7 days (feature 005, FR-020)", () => {
    const { modules } = buildMedusaConfig(required);
    expect(modules.find((m) => m.resolve === USER)?.options).toEqual({
      jwt_secret: "jwt-secret",
      valid_duration: 604_800,
    });
  });

  describe("paying online (feature 004, research R1)", () => {
    const paymob: Env = {
      PAYMOB_BASE_URL: "http://localhost:8030/",
      PAYMOB_SECRET_KEY: "sk_test",
      PAYMOB_PUBLIC_KEY: "pk_test",
      PAYMOB_HMAC_SECRET: "hmac-secret",
      PAYMOB_API_KEY: "ak_test",
      PAYMOB_INTEGRATION_IDS: "card:1001,wallet:1003",
    };
    const providers = (env: Env) =>
      buildMedusaConfig(env).modules.find((m) => m.resolve === PAYMENT)?.options;

    it("registers the Paymob provider whether paying online is on or off", () => {
      const registered = { providers: [{ resolve: "./src/modules/paymob", id: "paymob" }] };
      expect(providers({ ...required, ...paymob })).toEqual(registered);
      expect(providers(required)).toEqual(registered);
    });

    it("stops at start when PAYMOB_SECRET_KEY comes without the other settings", () => {
      expect(() => buildMedusaConfig({ ...required, PAYMOB_SECRET_KEY: "sk_test" })).toThrow(
        "Paying online needs these settings with PAYMOB_SECRET_KEY",
      );
    });
  });

  // Medusa 2.23.2 reads ssl_mode=disable for its own connection only; the migration lock and the
  // modules' connections would try SSL with the deploy's Postgres, which has none.
  it("turns SSL off for every database connection when the URL says ssl_mode=disable", () => {
    for (const query of [
      "?ssl_mode=disable",
      "?application_name=x&ssl_mode=false",
      "?sslmode=disable",
    ]) {
      const { projectConfig } = buildMedusaConfig({
        ...required,
        DATABASE_URL: `postgres://casamia:casamia@postgres:5432/casamia${query}`,
      });
      expect(projectConfig.databaseDriverOptions).toEqual({ connection: { ssl: false } });
    }
  });

  it("leaves SSL to Medusa when the URL does not turn it off", () => {
    for (const url of [
      required.DATABASE_URL,
      "postgres://casamia:casamia@db.example.test:5432/casamia?ssl_mode=require",
      "postgres://casamia:casamia@db.example.test:5432/ssl_mode=disable",
    ]) {
      const { projectConfig } = buildMedusaConfig({ ...required, DATABASE_URL: url });
      expect(projectConfig.databaseDriverOptions).toBeUndefined();
    }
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
        ...ALWAYS,
      ]);
    });

    it("points every module at the Redis URL", () => {
      const { modules } = config;
      expect(modules[0]?.options).toEqual({ redisUrl });
      // An event that failed comes again, about 15 seconds in all.
      const again = { attempts: 5, backoff: { type: "exponential", delay: 1_000 } };
      expect(modules[1]?.options).toEqual({
        ...{ redisUrl, jobOptions: { ...again, removeOnFail: 100 } },
      });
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
    expect(resolves(required)).toEqual(ALWAYS);
    expect(resolves({ ...required, REDIS_URL: "" })).toEqual(ALWAYS);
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

  it("registers the category photo module (D2) and the product detail module (002 D7)", () => {
    expect(resolves(required)).toEqual(expect.arrayContaining(CUSTOM));
    expect(resolves({ ...required, ...s3 })).toEqual(expect.arrayContaining(CUSTOM));
  });

  describe("file storage", () => {
    it("stores files in the S3 bucket (R2) when every S3 setting is given", () => {
      const file = buildMedusaConfig({ ...required, ...s3 }).modules.find(
        (m) => m.resolve === "@medusajs/medusa/file",
      );
      expect(file?.options).toEqual({
        providers: [
          {
            resolve: "@medusajs/medusa/file-s3",
            id: "s3",
            options: {
              endpoint: "https://account-id.r2.cloudflarestorage.com",
              bucket: "casamia-files",
              region: "auto",
              access_key_id: "access-key-id",
              secret_access_key: "secret-access-key",
              file_url: "https://files.example.test",
              // R2 serves the bucket from its public address; it keeps no per-file permissions.
              acl: false,
              additional_client_config: { forcePathStyle: true },
            },
          },
        ],
      });
    });

    it("keeps Medusa's local file storage when no S3 setting is given", () => {
      expect(resolves(required)).not.toContain("@medusajs/medusa/file");
      const blank = Object.fromEntries(Object.keys(s3).map((name) => [name, " "]));
      expect(resolves({ ...required, ...blank })).not.toContain("@medusajs/medusa/file");
    });

    // Medusa writes localhost:9000 in every local photo's address, whatever port it listens on.
    it("tells the local storage its address when the server listens on another port", () => {
      const file = buildMedusaConfig({ ...required, PORT: "9200" }).modules.find(
        (m) => m.resolve === "@medusajs/medusa/file",
      );
      expect(file?.options).toEqual({
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: { backend_url: "http://localhost:9200/static" },
          },
        ],
      });
    });

    it("says where every photo of the shop is kept", () => {
      expect(photoStorage({ ...s3, PORT: "9200" })).toBe("https://files.example.test");
      expect(photoStorage({ S3_FILE_URL: "https://files.example.test/" })).toBe(
        "https://files.example.test",
      );
      expect(photoStorage({ PORT: "9200" })).toBe("http://localhost:9200/static");
      expect(photoStorage({ PORT: " " })).toBe("http://localhost:9000/static");
    });

    it.each(Object.keys(s3))("stops with a message naming %s when only it is missing", (name) => {
      expect(() => buildMedusaConfig({ ...required, ...s3, [name]: undefined })).toThrow(
        `S3 file storage needs every S3 setting; missing: ${name}.`,
      );
      expect(() => buildMedusaConfig({ ...required, ...s3, [name]: " " })).toThrow(
        `missing: ${name}.`,
      );
    });

    it("names every missing S3 setting at once", () => {
      expect(() => buildMedusaConfig({ ...required, S3_BUCKET: "casamia-files" })).toThrow(
        "missing: S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_FILE_URL.",
      );
    });
  });

  it("serves the admin from MEDUSA_BACKEND_URL, or the same origin when unset", () => {
    const url = "https://api.example.test";
    expect(buildMedusaConfig({ ...required, MEDUSA_BACKEND_URL: url }).admin.backendUrl).toBe(url);
    expect(buildMedusaConfig(required).admin.backendUrl).toBe("/");
  });

  // Feature 003, research R9, contracts/environment.md.
  describe("emails", () => {
    const smtp: Env = {
      SMTP_HOST: "smtp.resend.com",
      SMTP_PORT: "587",
      SMTP_USER: "resend",
      SMTP_PASS: "re_key",
      EMAIL_FROM: "Casamia <orders@casamia.example>",
    };
    const providersOf = (env: Env) =>
      (
        buildMedusaConfig(env).modules.find((m) => m.resolve === NOTIFICATION)?.options as {
          providers: unknown[];
        }
      ).providers;
    const local = (channels: string[]) => ({
      resolve: "@medusajs/medusa/notification-local",
      id: "local",
      options: { channels },
    });

    it("sends through SMTP from EMAIL_FROM when SMTP_HOST is set; the feed stays local", () => {
      expect(providersOf({ ...required, ...smtp })).toEqual([
        local(["feed"]),
        {
          resolve: "./src/modules/smtp-email",
          id: "smtp",
          options: {
            channels: ["email"],
            host: "smtp.resend.com",
            port: 587,
            user: "resend",
            pass: "re_key",
            from: "Casamia <orders@casamia.example>",
          },
        },
      ]);
    });

    it("uses port 587 when SMTP_PORT is blank, and no sign-in without SMTP_USER (Mailpit)", () => {
      const mailpit = { SMTP_HOST: "localhost", SMTP_PORT: " ", EMAIL_FROM: "Casamia <o@c.test>" };
      expect(providersOf({ ...required, ...mailpit })[1]).toEqual({
        resolve: "./src/modules/smtp-email",
        id: "smtp",
        options: { channels: ["email"], host: "localhost", port: 587, from: "Casamia <o@c.test>" },
      });
      expect(providersOf({ ...required, ...smtp, SMTP_PASS: undefined })[1]).toMatchObject({
        options: { user: "resend", pass: "" },
      });
    });

    it("writes emails to the log with Medusa's local provider without SMTP_HOST", () => {
      expect(providersOf(required)).toEqual([local(["feed", "email"])]);
      expect(providersOf({ ...required, ...smtp, SMTP_HOST: " " })).toEqual([
        local(["feed", "email"]),
      ]);
    });

    it("stops when SMTP_HOST has no EMAIL_FROM, or SMTP_PORT is not a port", () => {
      expect(() => buildMedusaConfig({ ...required, ...smtp, EMAIL_FROM: "" })).toThrow(
        "SMTP_HOST needs EMAIL_FROM",
      );
      expect(() => buildMedusaConfig({ ...required, ...smtp, SMTP_PORT: "smtp" })).toThrow(
        'SMTP_PORT must be a port number (got "smtp")',
      );
    });
  });

  it("takes Medusa's draft orders out, however they are listed, and nothing else", () => {
    const cloud = { resolve: "@medusajs/cloud", options: {} };
    const plugins = ["@medusajs/draft-order", cloud, "@medusajs/other"];
    const config = { admin: { path: "/app" }, plugins } as unknown as ConfigModule;
    expect(withoutDraftOrders(config)).toEqual({ ...config, plugins: [cloud, "@medusajs/other"] });
    const listed = { ...config, plugins: [{ resolve: "@medusajs/draft-order", options: {} }] };
    expect(withoutDraftOrders(listed).plugins).toEqual([]);
  });
});

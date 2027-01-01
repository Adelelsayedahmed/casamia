// Builds Medusa's configuration from the environment (research R9, contracts/environment.md).
// Pure: medusa-config.ts calls it with process.env; tests call it with plain objects.
import type { ConfigModule, InputConfig } from "@medusajs/framework/types";
import { paymobSettings } from "../modules/paymob/settings";
import type { SmtpOptions } from "../modules/smtp-email/service";

export type Env = Readonly<Record<string, string | undefined>>;

export const REQUIRED_SETTINGS = [
  "DATABASE_URL",
  "JWT_SECRET",
  "COOKIE_SECRET",
  "STORE_CORS",
  "ADMIN_CORS",
  "AUTH_CORS",
] as const;

/** Cloudflare R2 through Medusa's S3 file provider (D2): all of them, or none. */
export const S3_SETTINGS = [
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_FILE_URL",
] as const;

const WORKER_MODES = ["shared", "server", "worker"] as const;
type WorkerMode = (typeof WORKER_MODES)[number];

/** A setting's value, or undefined when it is unset or blank. */
function read(env: Env, name: string): string | undefined {
  const value = env[name]?.trim();
  return value === "" ? undefined : value;
}

function workerMode(env: Env): WorkerMode {
  const value = read(env, "WORKER_MODE") ?? "shared";
  const mode = WORKER_MODES.find((m) => m === value);
  if (!mode) {
    throw new Error(`WORKER_MODE must be one of ${WORKER_MODES.join(", ")} (got "${value}")`);
  }
  return mode;
}

/** ADMIN_DISABLED: "true" or "false" (unset means false). Any other value is refused. */
function adminDisabled(env: Env): boolean {
  const value = read(env, "ADMIN_DISABLED") ?? "false";
  if (value !== "true" && value !== "false") {
    throw new Error(`ADMIN_DISABLED must be true or false (got "${value}")`);
  }
  return value === "true";
}

interface ModuleEntry {
  resolve: string;
  options?: Record<string, unknown>;
}

/**
 * An event whose emails or changes could not be made, as when the database is away for a moment, comes
 * again: 5 times in about 15 seconds. Medusa gives each event once unless it is asked for more. Only
 * what failed is done again, and an email has a key, so none is sent twice; one that was made but not
 * taken by the mail server is sent again later by jobs/resend-failed-emails.ts. The last 100 that never
 * worked are kept, to look at.
 */
const EVENT_TRIES = {
  attempts: 5,
  backoff: { type: "exponential", delay: 1_000 },
  removeOnFail: 100,
};

/**
 * The Redis-backed event bus, workflow engine, locking and cache (FR-010). Without a Redis URL
 * Medusa uses its in-memory modules, which is enough for local development.
 */
function redisModules(redisUrl: string | undefined): ModuleEntry[] {
  if (!redisUrl) return [];
  return [
    { resolve: "@medusajs/medusa/cache-redis", options: { redisUrl } },
    {
      resolve: "@medusajs/medusa/event-bus-redis",
      options: { redisUrl, jobOptions: EVENT_TRIES },
    },
    { resolve: "@medusajs/medusa/workflow-engine-redis", options: { redis: { redisUrl } } },
    {
      resolve: "@medusajs/medusa/locking",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/locking-redis",
            id: "locking-redis",
            is_default: true,
            options: { redisUrl },
          },
        ],
      },
    },
  ];
}

/** Where an uploaded photo's address starts: the bucket's, or this server's own in development. */
export const photoStorage = (env: Env): string =>
  read(env, "S3_FILE_URL")?.replace(/\/$/, "") ??
  `http://localhost:${read(env, "PORT") ?? "9000"}/static`;

/**
 * Uploaded photos go to the S3 bucket when the S3 settings are given. Without any, Medusa keeps
 * its local file storage, which is enough for development; it is told the port when the server
 * listens on another than 9000, or its photos' addresses would point at the wrong server.
 */
function fileModules(env: Env): ModuleEntry[] {
  const missing = S3_SETTINGS.filter((name) => read(env, name) === undefined);
  if (missing.length === S3_SETTINGS.length) {
    if (read(env, "PORT") === undefined) return [];
    const options = { backend_url: photoStorage(env) };
    return [
      {
        resolve: "@medusajs/medusa/file",
        options: {
          providers: [{ resolve: "@medusajs/medusa/file-local", id: "local", options }],
        },
      },
    ];
  }
  if (missing.length > 0) {
    throw new Error(
      `S3 file storage needs every S3 setting; missing: ${missing.join(", ")}. See apps/backend/.env.example.`,
    );
  }
  const s3 = (name: (typeof S3_SETTINGS)[number]) => read(env, name) as string;
  return [
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-s3",
            id: "s3",
            options: {
              endpoint: s3("S3_ENDPOINT"),
              bucket: s3("S3_BUCKET"),
              region: s3("S3_REGION"),
              access_key_id: s3("S3_ACCESS_KEY_ID"),
              secret_access_key: s3("S3_SECRET_ACCESS_KEY"),
              file_url: s3("S3_FILE_URL"),
              // R2 serves the bucket from its public address; it keeps no per-file permissions.
              acl: false,
              // The bucket in the path (endpoint/bucket/file), not in the host name, which R2
              // accepts and an S3 server inside Docker needs (s3:9000, not media.s3:9000).
              additional_client_config: { forcePathStyle: true },
            },
          },
        ],
      },
    },
  ];
}

/** The email service's settings, or null without SMTP_HOST. */
export function smtpSettings(env: Env): SmtpOptions | null {
  const host = read(env, "SMTP_HOST");
  if (host === undefined) return null;
  const from = read(env, "EMAIL_FROM");
  if (from === undefined) {
    throw new Error(
      "SMTP_HOST needs EMAIL_FROM, the emails' sender. See apps/backend/.env.example.",
    );
  }
  const port = read(env, "SMTP_PORT") ?? "587";
  if (!/^\d{1,5}$/.test(port)) {
    throw new Error(`SMTP_PORT must be a port number (got "${port}")`);
  }
  const user = read(env, "SMTP_USER");
  return {
    host,
    port: Number(port),
    ...(user === undefined ? {} : { user, pass: read(env, "SMTP_PASS") ?? "" }),
    from,
  };
}

/**
 * Emails (feature 003, research R9): with SMTP_HOST, sent through SMTP (Resend in production,
 * Mailpit in development and tests) from EMAIL_FROM; without it, Medusa's local provider writes
 * them to the log, so a developer needs nothing. The local provider also keeps the admin's feed.
 */
function notificationModule(env: Env): ModuleEntry {
  const local = (channels: string[]) => ({
    resolve: "@medusajs/medusa/notification-local",
    id: "local",
    options: { channels },
  });
  const settings = smtpSettings(env);
  if (settings === null) {
    return {
      resolve: "@medusajs/medusa/notification",
      options: { providers: [local(["feed", "email"])] },
    };
  }
  return {
    resolve: "@medusajs/medusa/notification",
    options: {
      providers: [
        local(["feed"]),
        {
          resolve: "./src/modules/smtp-email",
          id: "smtp",
          options: { channels: ["email"], ...settings },
        },
      ],
    },
  };
}

/**
 * Signing in (feature 003, research R10): the owner and team with their password, as Medusa's own
 * default, and customers with a link the shop emails. Listing the auth module replaces Medusa's
 * default entry, so its password provider is listed again here.
 */
const AUTH_MODULE: ModuleEntry = {
  resolve: "@medusajs/medusa/auth",
  options: {
    providers: [
      { resolve: "@medusajs/medusa/auth-emailpass", id: "emailpass" },
      { resolve: "./src/modules/email-link-auth", id: "email-link" },
    ],
  },
};

/**
 * The team's accounts (feature 005, research R3): an invitation to the back office works for 7 days
 * (FR-020). Listing the user module replaces Medusa's default entry; its secret still comes from
 * JWT_SECRET.
 */
const USER_MODULE = (jwtSecret: string): ModuleEntry => ({
  resolve: "@medusajs/medusa/user",
  options: { jwt_secret: jwtSecret, valid_duration: 7 * 24 * 60 * 60 },
});

/**
 * Payments (feature 004, research R1): Medusa's built-in cash on delivery (`pp_system_default`,
 * always there) and the Paymob provider (`pp_paymob_paymob`). The provider is always registered,
 * so the region keeps it; Paymob's settings are read at each use (lib/paymob-now.ts), and without
 * PAYMOB_SECRET_KEY checkout offers cash on delivery only. PAYMOB_SECRET_KEY without the other
 * settings stops the backend here.
 */
function paymentModule(env: Env): ModuleEntry {
  paymobSettings(env);
  return {
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: [{ resolve: "./src/modules/paymob", id: "paymob" }],
    },
  };
}

/**
 * Whether the database URL turns SSL off (`ssl_mode=disable` or `false`, or libpq's
 * `sslmode=disable`). Medusa 2.23.2 reads it for its own connection but not for the migration
 * lock and the modules' connections, which then try SSL with any host other than localhost; the
 * deploy's Postgres runs beside the backend without SSL. So the choice is also passed on as
 * Medusa's own driver option.
 */
function sslDisabled(databaseUrl: string): boolean {
  return /[?&](?:ssl_mode=(?:disable|false)|sslmode=disable)(?:&|$)/i.test(databaseUrl);
}

export function buildMedusaConfig(env: Env) {
  const missing = REQUIRED_SETTINGS.filter((name) => read(env, name) === undefined);
  if (missing.length > 0) {
    throw new Error(
      `Missing required settings: ${missing.join(", ")}. See apps/backend/.env.example.`,
    );
  }
  const setting = (name: (typeof REQUIRED_SETTINGS)[number]) => read(env, name) as string;
  const redisUrl = read(env, "REDIS_URL");
  const mode = workerMode(env);
  // A separate server and worker share events, jobs and locks only through Redis; in-memory
  // modules would leave each process with its own, and jobs would never reach the worker.
  if (mode !== "shared" && !redisUrl) {
    throw new Error(
      `WORKER_MODE=${mode} needs REDIS_URL: the server and worker share events and jobs through Redis.`,
    );
  }

  return {
    projectConfig: {
      databaseUrl: setting("DATABASE_URL"),
      ...(sslDisabled(setting("DATABASE_URL"))
        ? { databaseDriverOptions: { connection: { ssl: false } } }
        : {}),
      redisUrl,
      workerMode: mode,
      http: {
        storeCors: setting("STORE_CORS"),
        adminCors: setting("ADMIN_CORS"),
        authCors: setting("AUTH_CORS"),
        jwtSecret: setting("JWT_SECRET"),
        cookieSecret: setting("COOKIE_SECRET"),
        // Customers stay signed in for 30 days (research R10); Medusa's default is a day.
        jwtExpiresIn: "30d",
        // Customers sign in only with an emailed link, the team only with a password.
        authMethodsPerActor: { user: ["emailpass"], customer: ["email-link"] },
      },
    },
    admin: {
      // The worker container serves no dashboard (FR-046).
      disable: adminDisabled(env),
      backendUrl: read(env, "MEDUSA_BACKEND_URL") ?? "/",
    },
    modules: [
      ...redisModules(redisUrl),
      ...fileModules(env),
      notificationModule(env),
      AUTH_MODULE,
      USER_MODULE(setting("JWT_SECRET")),
      paymentModule(env),
      // Category photos (data-model.md D2), also fabric photos (feature 002 D9).
      { resolve: "./src/modules/category-media" },
      // A product's lead time, delivery class and care notes (feature 002 D7).
      { resolve: "./src/modules/product-detail" },
      // Custom size rules and the price of a custom size (feature 002, US4).
      { resolve: "./src/modules/custom-size" },
      // Room photos with a pin on each piece, "Shop the look" (feature 002 D14).
      { resolve: "./src/modules/look" },
      // Customers' reviews, approved in the back office (feature 002 D15).
      { resolve: "./src/modules/review" },
      // Customers' requests to cancel an order, answered by the team (feature 003 D20).
      { resolve: "./src/modules/cancel-request" },
      // The pieces signed-in customers save to their wishlist (feature 003 D22).
      { resolve: "./src/modules/wishlist" },
      // The addresses signed up for the newsletter from the footer (feature 003 D23).
      { resolve: "./src/modules/newsletter" },
      // The payments the team asks for on an order (feature 004 D31).
      { resolve: "./src/modules/payment-request" },
      // The refunds the team makes on an order (feature 004 D32).
      { resolve: "./src/modules/order-refund" },
      // The people of the back office and their roles (feature 005 D36).
      { resolve: "./src/modules/staff" },
      // Who did what in the back office, and when (feature 005 D38).
      { resolve: "./src/modules/team-change" },
      // The homepage's words, photos and links, each part as last saved (feature 005 D41).
      { resolve: "./src/modules/site-content" },
      // Each order's stage and due day (feature 005 D37).
      { resolve: "./src/modules/order-progress" },
      // The free consultations booked on the site or added by the team (feature 005 D40).
      { resolve: "./src/modules/consultation" },
      // What customers ask to return, and what became of it (feature 005 D42).
      { resolve: "./src/modules/return-request" },
    ],
  } satisfies InputConfig;
}

/**
 * Medusa adds its draft orders' pages to every back office. They are taken out again: a draft knows
 * nothing of the shop's delivery fees, custom sizes, stock and languages, so an order for a customer
 * who called is placed on the site (feature 005, T132; lib/access.ts closes the routes).
 */
export const withoutDraftOrders = (config: ConfigModule): ConfigModule => ({
  ...config,
  plugins: config.plugins.filter(
    (plugin) => (typeof plugin === "string" ? plugin : plugin.resolve) !== "@medusajs/draft-order",
  ),
});

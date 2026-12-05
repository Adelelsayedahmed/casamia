// Builds Medusa's configuration from the environment (research R9, contracts/environment.md).
// Pure: medusa-config.ts calls it with process.env; tests call it with plain objects.
import type { InputConfig } from "@medusajs/framework/types";

export type Env = Readonly<Record<string, string | undefined>>;

export const REQUIRED_SETTINGS = [
  "DATABASE_URL",
  "JWT_SECRET",
  "COOKIE_SECRET",
  "STORE_CORS",
  "ADMIN_CORS",
  "AUTH_CORS",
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

/**
 * The Redis-backed event bus, workflow engine, locking and cache (FR-010). Without a Redis URL
 * Medusa uses its in-memory modules, which is enough for local development.
 */
function redisModules(redisUrl: string | undefined) {
  if (!redisUrl) return [];
  return [
    { resolve: "@medusajs/medusa/cache-redis", options: { redisUrl } },
    { resolve: "@medusajs/medusa/event-bus-redis", options: { redisUrl } },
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

export function buildMedusaConfig(env: Env) {
  const missing = REQUIRED_SETTINGS.filter((name) => read(env, name) === undefined);
  if (missing.length > 0) {
    throw new Error(
      `Missing required settings: ${missing.join(", ")}. See apps/backend/.env.example.`,
    );
  }
  const setting = (name: (typeof REQUIRED_SETTINGS)[number]) => read(env, name) as string;
  const redisUrl = read(env, "REDIS_URL");

  return {
    projectConfig: {
      databaseUrl: setting("DATABASE_URL"),
      redisUrl,
      workerMode: workerMode(env),
      http: {
        storeCors: setting("STORE_CORS"),
        adminCors: setting("ADMIN_CORS"),
        authCors: setting("AUTH_CORS"),
        jwtSecret: setting("JWT_SECRET"),
        cookieSecret: setting("COOKIE_SECRET"),
      },
    },
    admin: {
      // The worker container serves no dashboard (FR-046).
      disable: read(env, "ADMIN_DISABLED") === "true",
      backendUrl: read(env, "MEDUSA_BACKEND_URL") ?? "/",
    },
    modules: redisModules(redisUrl),
  } satisfies InputConfig;
}

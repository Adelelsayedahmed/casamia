import { defineConfig, loadEnv } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

const env = (name: string): string | undefined => process.env[name]?.trim() || undefined;
const production = process.env.NODE_ENV === "production";

/** Secrets must be set in production; development and tests get a throwaway value. */
function secret(name: string): string {
  const value = env(name);
  if (value) return value;
  if (production) throw new Error(`${name} must be set (see .env.example).`);
  return "dev-only-secret";
}

const redisUrl = env("REDIS_URL");
const workerMode = (env("MEDUSA_WORKER_MODE") ?? "shared") as "shared" | "worker" | "server";

// Redis-backed modules (research.md R11). Without REDIS_URL (tests, quick local runs) Medusa
// uses its in-memory defaults. Medusa's newer "caching" module is still a work-in-progress
// feature flag in 2.23.2, so the stable Redis cache module is used.
const redisModules = redisUrl
  ? [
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
    ]
  : [];

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: env("DATABASE_URL"),
    redisUrl,
    workerMode,
    http: {
      storeCors: env("STORE_CORS") ?? "",
      adminCors: env("ADMIN_CORS") ?? "",
      authCors: env("AUTH_CORS") ?? "",
      jwtSecret: secret("JWT_SECRET"),
      cookieSecret: secret("COOKIE_SECRET"),
    },
  },
  admin: {
    // The worker runs no dashboard; the server serves it at admin.SITE_HOST/app.
    disable: env("DISABLE_MEDUSA_ADMIN") === "true",
    // Same origin as the dashboard, so one image works on any host.
    backendUrl: "/",
  },
  modules: [
    ...redisModules,
    {
      // Uploads always go to S3-compatible storage (Cloudflare R2), never the server
      // (Constitution VI). It only contacts storage on upload, so fake development values work.
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-s3",
            id: "s3",
            options: {
              file_url: env("S3_MEDIA_PUBLIC_URL") ?? "http://localhost:9999/dev-media",
              access_key_id: env("S3_ACCESS_KEY_ID") ?? "dev",
              secret_access_key: env("S3_SECRET_ACCESS_KEY") ?? "dev",
              region: env("S3_REGION") ?? "auto",
              bucket: env("S3_MEDIA_BUCKET") ?? "dev-media",
              endpoint: env("S3_ENDPOINT") ?? "http://localhost:9999",
              additional_client_config: { forcePathStyle: true },
            },
          },
        ],
      },
    },
  ],
});

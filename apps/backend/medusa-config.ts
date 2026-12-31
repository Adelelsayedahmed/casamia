import { defineConfig, loadEnv } from "@medusajs/framework/utils";
import { buildMedusaConfig, withoutDraftOrders } from "./src/config/modules";

loadEnv(process.env.NODE_ENV ?? "development", process.cwd());

module.exports = withoutDraftOrders(defineConfig(buildMedusaConfig(process.env)));

import { defineConfig, loadEnv } from "@medusajs/framework/utils";
import { buildMedusaConfig } from "./src/config/modules";

loadEnv(process.env.NODE_ENV ?? "development", process.cwd());

module.exports = defineConfig(buildMedusaConfig(process.env));

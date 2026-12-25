// @ts-check
// Starts the stand-in from its settings (docker-compose.dev.yml, CI). Never used with real money.
import { settingsFromEnv, startStandIn } from "./server.mjs";

export const standIn = await startStandIn(settingsFromEnv(process.env));
// Test drivers wait for this line (apps/backend/integration-tests/paymob.ts).
console.log(`Paymob stand-in on ${standIn.url}`);

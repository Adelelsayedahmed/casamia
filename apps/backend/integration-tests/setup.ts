// Runs before every backend test file. Test settings live in apps/backend/.env.test.
import { TextEncoder } from "node:util";
import { MetadataStorage } from "@medusajs/framework/mikro-orm/core";

// Medusa's test runner keeps ORM metadata between files unless it is cleared (research R5).
MetadataStorage.clear();

// Every browser has it, but the browser-like page of the admin's tests (jsdom) doesn't, and the
// dashboard's router (react-router-dom) needs it as it loads.
Object.assign(globalThis, { TextEncoder });

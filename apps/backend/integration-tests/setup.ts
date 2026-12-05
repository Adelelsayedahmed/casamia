// Runs before every backend test file. Test settings live in apps/backend/.env.test.
import { MetadataStorage } from "@medusajs/framework/mikro-orm/core";

// Medusa's test runner keeps ORM metadata between files unless it is cleared (research R5).
MetadataStorage.clear();

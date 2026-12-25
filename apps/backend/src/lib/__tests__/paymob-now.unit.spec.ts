import { describe, expect, it } from "@jest/globals";
import { paymobNow } from "../paymob-now";

// Paymob as the settings stand at each use (feature 004).
const env = {
  PAYMOB_BASE_URL: "http://localhost:8031",
  PAYMOB_SECRET_KEY: "sk",
  PAYMOB_PUBLIC_KEY: "pk",
  PAYMOB_HMAC_SECRET: "h",
  PAYMOB_API_KEY: "ak",
  PAYMOB_INTEGRATION_IDS: "card:1001",
};

describe("paymobNow", () => {
  it("is off without a secret key", () => {
    expect(paymobNow({ ...env, PAYMOB_SECRET_KEY: "" })).toBeNull();
  });

  it("keeps one client while the settings stay, and a new one when they change", () => {
    const first = paymobNow(env);
    expect(first?.settings.publicKey).toBe("pk");
    expect(paymobNow({ ...env })?.client).toBe(first?.client);
    const changed = paymobNow({ ...env, PAYMOB_PUBLIC_KEY: "pk2" });
    expect(changed?.settings.publicKey).toBe("pk2");
    expect(changed?.client).not.toBe(first?.client);
  });

  it("reads the process's settings by default", () => {
    const saved = process.env.PAYMOB_SECRET_KEY;
    delete process.env.PAYMOB_SECRET_KEY;
    try {
      expect(paymobNow()).toBeNull();
    } finally {
      if (saved !== undefined) process.env.PAYMOB_SECRET_KEY = saved;
    }
  });
});

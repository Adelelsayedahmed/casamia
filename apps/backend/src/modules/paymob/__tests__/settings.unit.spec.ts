import { describe, expect, it } from "@jest/globals";
import { methodFor, paymobSettings, waysOn } from "../settings";

// T009/T010: the Paymob settings (contracts/paymob.md "Settings", research R1). Without the secret
// key, paying online is off; with it, every other setting is needed, so a half-filled .env stops
// the backend at start, naming what is missing.
const full = {
  PAYMOB_BASE_URL: "http://localhost:8031/",
  PAYMOB_SECRET_KEY: "sk_test",
  PAYMOB_PUBLIC_KEY: "pk_test",
  PAYMOB_HMAC_SECRET: "hmac",
  PAYMOB_API_KEY: "ak_test",
  PAYMOB_INTEGRATION_IDS: " card:1001, wallet:1003 ,seven:1006",
};

describe("paymobSettings", () => {
  it("reads every setting, the address without its trailing slash", () => {
    expect(paymobSettings(full)).toEqual({
      baseUrl: "http://localhost:8031",
      secretKey: "sk_test",
      publicKey: "pk_test",
      hmacSecret: "hmac",
      apiKey: "ak_test",
      integrations: [
        { method: "card", id: 1001 },
        { method: "wallet", id: 1003 },
        { method: "seven", id: 1006 },
      ],
    });
  });

  it("goes to Paymob itself when no address is given", () => {
    expect(paymobSettings({ ...full, PAYMOB_BASE_URL: " " })?.baseUrl).toBe(
      "https://accept.paymob.com",
    );
    expect(paymobSettings({ ...full, PAYMOB_BASE_URL: undefined })?.baseUrl).toBe(
      "https://accept.paymob.com",
    );
  });

  it("is off without the secret key, whatever else is set", () => {
    expect(paymobSettings({ ...full, PAYMOB_SECRET_KEY: "  " })).toBeNull();
    expect(paymobSettings({})).toBeNull();
  });

  it("stops at start when the secret key comes without the other settings", () => {
    expect(() => paymobSettings({ PAYMOB_SECRET_KEY: "sk" })).toThrow(
      "Paying online needs these settings with PAYMOB_SECRET_KEY: PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET, PAYMOB_API_KEY, PAYMOB_INTEGRATION_IDS. See apps/backend/.env.example.",
    );
  });

  it("stops at start on an address that is not one, or an integration list it can't read", () => {
    expect(() => paymobSettings({ ...full, PAYMOB_BASE_URL: "accept.paymob.com" })).toThrow(
      'PAYMOB_BASE_URL must be an http or https address (got "accept.paymob.com")',
    );
    expect(() => paymobSettings({ ...full, PAYMOB_BASE_URL: "ftp://x" })).toThrow(
      "PAYMOB_BASE_URL",
    );
    for (const bad of [
      "card",
      "card:x",
      "card:0",
      "cheque:12",
      "card:1,card:2",
      "card:1,,wallet:3",
      "card:1.5",
    ]) {
      expect(() => paymobSettings({ ...full, PAYMOB_INTEGRATION_IDS: bad })).toThrow(
        "PAYMOB_INTEGRATION_IDS must list each way once as way:id, the ways card, apple_pay, wallet, valu, souhoola, seven",
      );
    }
  });
});

// T022: the ways checkout offers under "Pay online", in the shop's order whatever the setting's,
// and none when paying online is off.
describe("waysOn", () => {
  it("lists the ways switched on in the shop's order", () => {
    const settings = paymobSettings({
      ...full,
      PAYMOB_INTEGRATION_IDS: "seven:1006,card:1001,valu:1004,apple_pay:1002",
    });
    expect(waysOn(settings)).toEqual(["card", "apple_pay", "valu", "seven"]);
  });

  it("lists none when paying online is off", () => {
    expect(waysOn(null)).toEqual([]);
  });
});

describe("methodFor", () => {
  const settings = paymobSettings(full);
  if (settings === null) throw new Error("expected settings");

  it("names the way a transaction was paid by its integration id", () => {
    expect(methodFor(settings, 1003)).toBe("wallet");
    expect(methodFor(settings, 1006)).toBe("seven");
  });

  it("calls an integration it doesn't know a card", () => {
    expect(methodFor(settings, 42)).toBe("card");
  });
});

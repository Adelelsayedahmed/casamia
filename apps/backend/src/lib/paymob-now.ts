// Paymob as the settings stand now (feature 004): read from the environment at each use, so paying
// online switches off with PAYMOB_SECRET_KEY emptied, and one client (with its inquiry token) per
// set of settings.
import { PaymobClient } from "../modules/paymob/client";
import { type Env, type PaymobSettings, paymobSettings } from "../modules/paymob/settings";

export interface Paymob {
  settings: PaymobSettings;
  client: PaymobClient;
}

let kept: { key: string; paymob: Paymob } | null = null;

/** Paymob's settings and client, or null when paying online is off. */
export function paymobNow(env: Env = process.env): Paymob | null {
  const settings = paymobSettings(env);
  if (settings === null) return null;
  const key = JSON.stringify(settings);
  if (kept?.key !== key) kept = { key, paymob: { settings, client: new PaymobClient(settings) } };
  return kept.paymob;
}

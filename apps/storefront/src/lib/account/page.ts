// What the account's pages share (feature 003, contracts/routes.md): the session's token, and a
// visit without one, or with one that has ended, goes to sign in and back.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/locales";
import type { Read } from "./backend";
import { signInAddress } from "./paths";
import { SESSION_COOKIE } from "./session";

/** The session's token; signed out, the sign-in page with `here` to come back to. */
export async function sessionToken(locale: Locale, here: string): Promise<string> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token === undefined) redirect(signInAddress(locale, here));
  return token;
}

/** What was read, or null when the shop could not answer; an ended session goes to sign in. */
export function stillSignedIn<T>(read: Read<T>, locale: Locale, here: string): T | null {
  if (read === "signed_out") redirect(signInAddress(locale, here));
  return read;
}

import { createHash, randomUUID } from "node:crypto";
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../lib/bag-answers";
import { countTry, forgetTries } from "../../lib/sign-in-pause";
import { staffEmail, staffService } from "../../lib/staff";
import { letOn } from "./answered";

/** How long a try waits for another with the same email, in seconds. */
const TRY_WAIT = 10;

/** The lock of an address's tries: by its hash, like the count. */
export const tryLock = (email: string) =>
  `casamia-team-sign-in:${createHash("sha256").update(staffEmail(email)).digest("hex")}`;

/** Answered in full, and with success: a person who hangs up half way was not signed in. */
const wentWell = (res: MedusaResponse) => res.writableFinished && res.statusCode === 200;

/**
 * Signing in to the back office pauses for 15 minutes after five wrong passwords in a row for one
 * address, with or without an account (feature 005, research R3, FR-020). Tries for one address go
 * one at a time. For an account that is switched off no password is right: Medusa looks at a
 * made-up one, so neither its words nor its time tell that the account is there.
 */
export function pauseSignIn(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): void {
  const body = req.body as { email?: unknown; password?: unknown } | undefined;
  const email = body?.email;
  if (body === undefined || typeof email !== "string") {
    next();
    return;
  }
  const cache = req.scope.resolve(Modules.CACHE);
  const trying = async () => {
    // Hung up while it waited its turn: not a try.
    if (res.closed) return;
    if (!(await countTry(cache, email))) {
      refuse(res, "sign_in_paused");
      return;
    }
    const [person] = await staffService(req.scope).listStaffMembers({ email: staffEmail(email) });
    if (person?.status === "off" && typeof body.password === "string") {
      body.password = randomUUID();
    }
    await letOn(res, next);
    if (wentWell(res)) await forgetTries(cache, email);
  };
  req.scope
    .resolve(Modules.LOCKING)
    .execute(tryLock(email), trying, { timeout: TRY_WAIT })
    .catch(next);
}

/** A new password chosen with the emailed link opens signing in at once. */
export function endPause(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction): void {
  res.once("close", () => {
    // Medusa's own check of the link names whose password it is.
    const { reset_password_entity_id: email } = req as { reset_password_entity_id?: string };
    if (email === undefined || !wentWell(res)) return;
    void forgetTries(req.scope.resolve(Modules.CACHE), email);
  });
  next();
}

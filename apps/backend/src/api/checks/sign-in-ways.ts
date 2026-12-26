import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../lib/bag-answers";
import { oneSignInAtATime } from "./one-sign-in";
import { pauseSignIn } from "./sign-in-pause";

/** The two kinds of people who sign in; Medusa knows which way is whose (config/modules.ts). */
const PEOPLE = ["user", "customer"];
/** The team's password, and a customer's emailed link. */
const WAYS = ["emailpass", "email-link"];

/**
 * Every address that signs someone in (feature 005, research R3). Medusa answers each way for any kind
 * of person it was not told about, and by `GET` too, which would let passwords be tried without the
 * pause; its route that makes a back-office account by itself is closed with them. Mounted with the
 * address's parts as parameters, which Express gives decoded, and without `methods`: it sees every
 * method, and the addresses below (`…/register`, `…/update`).
 */
export function signInWays(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const { actor_type, auth_provider } = req.params as { actor_type: string; auth_provider: string };
  const way = WAYS.includes(auth_provider);
  const signingIn = way && req.path === "/";
  if (
    WAYS.includes(actor_type) ||
    (way && !PEOPLE.includes(actor_type)) ||
    (signingIn && req.method !== "POST")
  ) {
    res.status(404).json({ code: "not_found", message: "Not found" });
    return;
  }
  if (!signingIn) {
    next();
    return;
  }
  (auth_provider === "emailpass" ? pauseSignIn : oneSignInAtATime)(req, res, next);
}

/**
 * A password for the back office is chosen first by someone invited, with the address the invitation
 * went to. Medusa takes one from anybody for any address: a stranger could take an address before its
 * owner is invited, and learn from the answer who has an account.
 */
export async function invitedOnly(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const { email } = (req.body ?? {}) as { email?: unknown };
  const [invite] =
    typeof email === "string" ? await req.scope.resolve(Modules.USER).listInvites({ email }) : [];
  if (invite === undefined || new Date(invite.expires_at).getTime() <= Date.now()) {
    refuse(res, "no_invitation");
    return;
  }
  next();
}

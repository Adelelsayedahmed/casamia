// One sign-in with a link at a time for each email (research R10, FR-033): Medusa's
// `POST /auth/customer/email-link` asks the provider, which clears the link's hash once it is
// used. Two requests with the same link at once could both read it before it is cleared; this
// holds the email's lock until the first one has answered, so the second finds it used.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { emailId } from "../../lib/sign-in-links";

/** How long a sign-in waits for another with the same email, in seconds. */
const SIGN_IN_WAIT = 10;

export function oneSignInAtATime(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): void {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  if (typeof email !== "string") {
    next();
    return;
  }
  req.scope
    .resolve(Modules.LOCKING)
    .execute(
      `casamia-email-link-sign-in:${emailId(email)}`,
      () =>
        new Promise<void>((answered) => {
          res.once("close", answered);
          next();
        }),
      { timeout: SIGN_IN_WAIT },
    )
    .catch(next);
}

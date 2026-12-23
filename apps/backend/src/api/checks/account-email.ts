// An account is made with the email that signed in (research R10, FR-033): Medusa's
// `POST /store/customers` takes the email from the body, so without this check someone signed in
// as one email could make an account with another and see its guest orders.
import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../lib/bag-answers";
import { EMAIL_LINK } from "../../lib/sign-in-links";

/** Runs after Medusa's `authenticate`, so the request carries who signed in. */
export async function accountEmail(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const { auth_context } = req as AuthenticatedMedusaRequest;
  const identity = await req.scope
    .resolve(Modules.AUTH)
    .retrieveAuthIdentity(auth_context.auth_identity_id, {
      relations: ["provider_identities"],
    });
  const signedIn = identity.provider_identities?.find((p) => p.provider === EMAIL_LINK)?.entity_id;
  if (signedIn === undefined || (req.body as { email?: unknown }).email !== signedIn) {
    refuse(res, "not_signed_in_email");
    return;
  }
  next();
}

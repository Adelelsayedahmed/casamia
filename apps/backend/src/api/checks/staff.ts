import {
  type AuthenticatedMedusaRequest,
  isTokenIssuedBeforeCredentialsUpdate,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refusedTo } from "../../lib/access";
import { refuse } from "../../lib/bag-answers";
import { type StaffRecord, staffOf } from "../../lib/staff";

/**
 * Every route of the back office asks here first (feature 005, contracts/access.md, research R1):
 * who the signed-in person is and whether their role may do it, read again each time (FR-018,
 * FR-019). Mounted on `/admin*` without `methods`: after Medusa has checked who is signed in, and
 * before any other check or route.
 */
export async function staff(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const { auth_context } = req as Partial<AuthenticatedMedusaRequest>;
  const address = `${req.baseUrl}${req.path}`;
  // Medusa asks for no sign-in here: the invited person has no account yet (the invitation is
  // their proof), and which features are on is no secret.
  if (auth_context === undefined && OPEN.test(`${req.method} ${address}`)) {
    next();
    return;
  }
  // A secret API key is nobody (nothing uses one), and a customer is not the team.
  const person =
    auth_context?.actor_type === "user" ? await staffOf(req.scope, auth_context.actor_id) : null;
  if (person === null || (await beforeNewPassword(req as AuthenticatedMedusaRequest))) {
    refuse(res, "signed_out");
    return;
  }
  const why = refusedTo(person.role, { method: req.method, address, body: req.body });
  if (why !== null) {
    refuse(res, why);
    return;
  }
  (req as MedusaRequest & { staff: StaffRecord }).staff = person;
  next();
}

/**
 * A new password ends every older sign-in (FR-020). Medusa sees to it for the dashboard's sessions;
 * a token sent in the request's header would stay good for 30 days.
 */
async function beforeNewPassword({
  scope,
  headers,
  auth_context,
}: AuthenticatedMedusaRequest): Promise<boolean> {
  if (headers.authorization === undefined) return false;
  const { auth_identity_id, auth_provider: provider } = auth_context;
  const auth = scope.resolve(Modules.AUTH);
  const [providerIdentity] = await auth.listProviderIdentities({ auth_identity_id, provider });
  return isTokenIssuedBeforeCredentialsUpdate(auth, {
    authContext: auth_context,
    authProvider: provider,
    providerIdentity,
  });
}

/** Asked for with nobody signed in. */
const OPEN = /^(?:POST \/admin\/invites\/accept|(?:GET|HEAD) \/admin\/feature-flags)\/?$/i;

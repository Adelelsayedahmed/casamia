// Signing in with an emailed link (research R10, FR-033): Medusa's `POST /auth/customer/email-link`
// with `{ email, key }` asks this provider, then gives the token itself, so refreshing and signing
// out stay Medusa's. The key works only while the identity keeps its hash and expiry
// (data-model.md D25); using it clears them, so it works once. The route that sends links
// (src/api/store/sign-in-links) makes the identities; this provider never does.
import type {
  AuthenticationInput,
  AuthenticationResponse,
  AuthIdentityDTO,
  AuthIdentityProviderService,
} from "@medusajs/framework/types";
import { AbstractAuthModuleProvider, MedusaError } from "@medusajs/framework/utils";
import { EMAIL_LINK, emailId, LINK_REFUSED, linkWorks, USED_LINK } from "../../lib/sign-in-links";

const refused: AuthenticationResponse = { success: false, error: LINK_REFUSED };

class EmailLinkAuthService extends AbstractAuthModuleProvider {
  static override identifier = EMAIL_LINK;
  static override DISPLAY_NAME = "Email link";

  async authenticate(
    data: AuthenticationInput,
    identities: AuthIdentityProviderService,
  ): Promise<AuthenticationResponse> {
    const { email, key } = (data.body ?? {}) as Record<string, unknown>;
    if (typeof email !== "string" || typeof key !== "string" || key === "") return refused;
    const entityId = emailId(email);
    let identity: AuthIdentityDTO;
    try {
      identity = await identities.retrieve({ entity_id: entityId });
    } catch (error) {
      if (error instanceof MedusaError && error.type === MedusaError.Types.NOT_FOUND)
        return refused;
      return { success: false, error: (error as Error).message };
    }
    const kept = identity.provider_identities?.find((p) => p.provider === EMAIL_LINK);
    if (!linkWorks(kept?.provider_metadata, key)) return refused;
    // Used: the hash goes, so the same link signs nobody in again.
    const used = await identities.update(entityId, { provider_metadata: { ...USED_LINK } });
    return { success: true, authIdentity: used };
  }

  override register(): Promise<AuthenticationResponse> {
    return Promise.resolve({
      success: false,
      error: "Customers sign in with a link the shop emails",
    });
  }
}

export default EmailLinkAuthService;

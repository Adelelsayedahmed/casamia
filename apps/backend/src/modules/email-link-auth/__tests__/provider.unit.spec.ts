import { describe, expect, it } from "@jest/globals";
import type { AuthIdentityDTO, AuthIdentityProviderService } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import { keyHash } from "../../../lib/order-key";
import { LINK_REFUSED, linkMetadata } from "../../../lib/sign-in-links";
import EmailLinkAuthService from "../service";

// T103, research R10, FR-033, data-model.md D25 `ProviderIdentity.provider_metadata`
// `{ key_hash, expires_at }`: a link signs in only with the same key's hash, an expiry still ahead
// and a key not used; using it clears the hash, so it works once. A wrong, expired or used key, or
// an email without a link, is refused with one message.
const EMAIL = "mona@example.com";
const KEY = "k".repeat(43);

/** Medusa's identity store for the provider, holding one customer's identity in memory. */
function identities(metadata: object | null) {
  let kept = metadata;
  const identity = (): AuthIdentityDTO =>
    ({
      id: "authid_1",
      app_metadata: { customer_id: "cus_1" },
      provider_identities: [
        {
          id: "provid_1",
          provider: "email-link",
          entity_id: EMAIL,
          provider_metadata: kept,
          user_metadata: null,
        },
      ],
    }) as unknown as AuthIdentityDTO;
  const store = {
    retrieve: ({ entity_id }: { entity_id: string }) =>
      entity_id === EMAIL
        ? Promise.resolve(identity())
        : Promise.reject(
            new MedusaError(MedusaError.Types.NOT_FOUND, `AuthIdentity with entity_id not found`),
          ),
    // Like Medusa's, an update merges the new fields into the kept ones.
    update: (_entityId: string, data: { provider_metadata?: object }) => {
      kept = { ...kept, ...data.provider_metadata };
      return Promise.resolve(identity());
    },
  };
  return { store: store as unknown as AuthIdentityProviderService, kept: () => kept };
}

const provider = new EmailLinkAuthService();
const signIn = (store: AuthIdentityProviderService, body: Record<string, unknown>) =>
  provider.authenticate({ body: body as Record<string, string> }, store);
const refused = { success: false, error: LINK_REFUSED };

describe("the email-link auth provider", () => {
  it("signs in with the link's key, once: using it clears the hash", async () => {
    const { store, kept } = identities(linkMetadata(KEY));
    const first = await signIn(store, { email: EMAIL, key: KEY });
    expect(first).toMatchObject({ success: true, authIdentity: { id: "authid_1" } });
    expect(kept()).toEqual({ key_hash: null, expires_at: null });
    expect(await signIn(store, { email: EMAIL, key: KEY })).toEqual(refused);
  });

  it("finds the identity by the email in lower case, and never answers the hash", async () => {
    const { store } = identities(linkMetadata(KEY));
    const answer = await signIn(store, { email: "  Mona@Example.COM ", key: KEY });
    expect(answer.success).toBe(true);
    expect(JSON.stringify(answer)).not.toContain(keyHash(KEY));
  });

  it("refuses a wrong key and keeps the link working", async () => {
    const metadata = linkMetadata(KEY);
    const { store, kept } = identities(metadata);
    expect(await signIn(store, { email: EMAIL, key: "x".repeat(43) })).toEqual(refused);
    expect(kept()).toEqual(metadata);
    expect((await signIn(store, { email: EMAIL, key: KEY })).success).toBe(true);
  });

  it("refuses an expired key", async () => {
    const { store } = identities(linkMetadata(KEY, Date.now() - 30 * 60_000 - 1));
    expect(await signIn(store, { email: EMAIL, key: KEY })).toEqual(refused);
  });

  it("refuses an email without a link, or another email, with the same message", async () => {
    expect(await signIn(identities({}).store, { email: EMAIL, key: KEY })).toEqual(refused);
    expect(await signIn(identities(null).store, { email: EMAIL, key: KEY })).toEqual(refused);
    const { store } = identities(linkMetadata(KEY));
    expect(await signIn(store, { email: "someone@example.com", key: KEY })).toEqual(refused);
  });

  it("refuses a request without an email or a key", async () => {
    const { store } = identities(linkMetadata(KEY));
    for (const body of [
      {},
      { email: EMAIL },
      { key: KEY },
      { email: EMAIL, key: "" },
      { email: 1, key: KEY },
    ]) {
      expect(await signIn(store, body)).toEqual(refused);
    }
    expect(await provider.authenticate({}, store)).toEqual(refused);
  });

  it("answers another failure of the identity store as it is", async () => {
    const store = {
      retrieve: () => Promise.reject(new Error("The database is not answering")),
    } as unknown as AuthIdentityProviderService;
    expect(await signIn(store, { email: EMAIL, key: KEY })).toEqual({
      success: false,
      error: "The database is not answering",
    });
  });

  it("makes no identity itself: a link is asked for on the shop's own route", async () => {
    expect(await provider.register()).toEqual({
      success: false,
      error: "Customers sign in with a link the shop emails",
    });
  });
});

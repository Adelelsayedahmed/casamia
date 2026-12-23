import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../lib/bag-answers";
import { isEmail } from "../../../lib/checkout-details";
import { allows, record, SIGN_IN_LINKS_ADDRESS, SIGN_IN_LINKS_EMAIL } from "../../../lib/limits";
import {
  EMAIL_LINK,
  emailId,
  linkMetadata,
  newLinkKey,
  pathOnSite,
  productIdOf,
  SIGN_IN_LINK_EVENT,
} from "../../../lib/sign-in-links";
import { clientAddress } from "../carts/[id]/answer-bag";
import { AskSignInLink } from "./validators";

/** How long asking waits for another link to the same email, in seconds. */
const LINK_WAIT = 10;

/**
 * The email's `email-link` identity keeps the new key's hash and expiry, replacing the last
 * link's; an email asked for the first time gets an identity (research R10).
 */
async function keepLink(container: MedusaContainer, email: string, key: string): Promise<void> {
  const auth = container.resolve(Modules.AUTH);
  const provider_metadata = { ...linkMetadata(key) };
  const [kept] = await auth.listProviderIdentities({ provider: EMAIL_LINK, entity_id: email });
  if (kept === undefined) {
    await auth.createAuthIdentities({
      provider_identities: [{ provider: EMAIL_LINK, entity_id: email, provider_metadata }],
    });
  } else {
    await auth.updateProviderIdentities({ id: kept.id, provider_metadata });
  }
}

/**
 * Emails a sign-in link (contracts/store-api.md "Accounts", research R10, FR-033): it works once,
 * for 30 minutes, and replaces the last one. The answer is the same whether the email has an
 * account or not, so nobody learns who does; past 5 links an hour for one email or 20 from one
 * address it is `too_many`. The link's own email is sent by the worker
 * (subscribers/sign-in-link.ts).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = AskSignInLink.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const email = emailId(body.data.email);
  if (!isEmail(email)) {
    refuse(res, "bad_email");
    return;
  }
  const cache = req.scope.resolve(Modules.CACHE);
  const address = clientAddress(req);
  const allowed =
    (await allows(cache, SIGN_IN_LINKS_EMAIL, email)) &&
    (await allows(cache, SIGN_IN_LINKS_ADDRESS, address));
  if (!allowed) {
    refuse(res, "too_many_links");
    return;
  }
  await record(cache, SIGN_IN_LINKS_EMAIL, email);
  await record(cache, SIGN_IN_LINKS_ADDRESS, address);
  const key = newLinkKey();
  // Two asks at once for one email would both make its identity.
  await req.scope
    .resolve(Modules.LOCKING)
    .execute(`casamia-sign-in-link:${email}`, () => keepLink(req.scope, email, key), {
      timeout: LINK_WAIT,
    });
  await req.scope.resolve(Modules.EVENT_BUS).emit({
    name: SIGN_IN_LINK_EVENT,
    data: {
      email,
      locale: body.data.locale,
      key,
      next: pathOnSite(body.data.next),
      save: productIdOf(body.data.save),
    },
  });
  res.status(202).json({});
}

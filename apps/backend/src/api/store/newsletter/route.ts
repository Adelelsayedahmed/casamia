import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../lib/bag-answers";
import { isEmail } from "../../../lib/checkout-details";
import { allows, NEWSLETTER_SIGN_UPS, record } from "../../../lib/limits";
import { NEWSLETTER_EVENT, signUp } from "../../../lib/newsletter";
import { emailId } from "../../../lib/sign-in-links";
import { clientAddress } from "../carts/[id]/answer-bag";
import { SignUp } from "./validators";

/**
 * Signs an address up from the footer (contracts/store-api.md "Newsletter", FR-038): the answer
 * is the same for a new and a known address, so nobody learns who is on the list. A new address,
 * or one that had unsubscribed, is welcomed by the worker (subscribers/newsletter-signed-up.ts).
 * Past 10 sign-ups an hour from one address it is `too_many`.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = SignUp.safeParse(req.body);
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
  if (!(await allows(cache, NEWSLETTER_SIGN_UPS, address))) {
    refuse(res, "too_many_sign_ups");
    return;
  }
  await record(cache, NEWSLETTER_SIGN_UPS, address);
  const key = await signUp(req.scope, email, body.data.locale);
  if (key !== null) {
    await req.scope.resolve(Modules.EVENT_BUS).emit({
      name: NEWSLETTER_EVENT,
      data: { email, locale: body.data.locale, key },
    });
  }
  res.status(200).json({});
}

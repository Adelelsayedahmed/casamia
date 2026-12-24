import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { refuse } from "../../../../lib/bag-answers";
import { unsubscribe } from "../../../../lib/newsletter";
import { emailId } from "../../../../lib/sign-in-links";
import { Unsubscribe } from "../validators";

/**
 * Takes an address off the list (contracts/store-api.md "Newsletter", FR-039), sent by the
 * unsubscribe page from the browser as it opens, so a mail scanner opening the link unsubscribes
 * nobody. Opening it again answers the same; a wrong key or address is `not_found`.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = Unsubscribe.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  if (!(await unsubscribe(req.scope, emailId(body.data.email), body.data.key))) {
    refuse(res, "no_sign_up");
    return;
  }
  res.status(200).json({});
}

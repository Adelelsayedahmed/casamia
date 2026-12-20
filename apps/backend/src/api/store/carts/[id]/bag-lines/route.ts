import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { addBagLineWorkflow } from "../../../../../workflows/add-bag-line";
import { answerBag } from "../answer-bag";
import { AddBagLine } from "./validators";

/**
 * Adds a piece to the bag, the only way to (contracts/store-api.md "bag-lines", research R3), and
 * answers the bag. Refusals answer `{ code, message }` and change nothing.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const body = AddBagLine.safeParse(req.body);
  if (!body.success) {
    refuse(
      res,
      body.error.issues.some((issue) => issue.path[0] === "quantity") ? "quantity" : "invalid",
    );
    return;
  }
  const { variant_id, quantity, custom_size } = body.data;
  const { result } = await addBagLineWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id as string,
      variant_id,
      quantity,
      custom_size:
        custom_size === undefined
          ? null
          : {
              lengthCm: custom_size.length_cm,
              widthCm: custom_size.width_cm,
              heightCm: custom_size.height_cm ?? null,
            },
    },
  });
  if (result.refused !== null) {
    refuse(res, result.refused);
    return;
  }
  await answerBag(req, res);
}

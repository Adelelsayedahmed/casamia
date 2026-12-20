// Adds a piece to the bag (feature 003, contracts/routes.md): the choice, how many and a custom
// size's measurements go to the backend, never a price (SC-003).
import type { NextRequest } from "next/server";
import { z } from "zod";
import { addToBag, type NewLine } from "@/lib/bag/backend";
import { answer, localeOf, withBag } from "@/lib/bag/handler";

const asked = z.object({
  variantId: z.string().min(1).max(100),
  // Its limits (1–99) are the backend's to check, and to name.
  quantity: z.number().optional(),
  customSize: z
    .object({
      lengthCm: z.number(),
      widthCm: z.number(),
      heightCm: z.number().nullable(),
    })
    .optional(),
});

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer({ refused: "invalid", status: 400 });
  const { variantId, quantity, customSize } = body.data;
  const line: NewLine = {
    variant_id: variantId,
    ...(quantity === undefined ? {} : { quantity }),
    ...(customSize === undefined
      ? {}
      : {
          custom_size: {
            length_cm: customSize.lengthCm,
            width_cm: customSize.widthCm,
            ...(customSize.heightCm === null ? {} : { height_cm: customSize.heightCm }),
          },
        }),
  };
  const locale = localeOf(request);
  return answer(await withBag(request, (id) => addToBag(id, line, locale)));
}

// The price of a custom size, for the product page's sliders: the browser asks here, and this asks
// the backend (POST /store/custom-size-prices, contracts/store-api.md), whose address and key stay
// on the server. Never cached: a price is worked out anew for each size (FR-018, FR-021).
import Medusa, { FetchError } from "@medusajs/js-sdk";
import { z } from "zod";
import type { SizePrice } from "@/lib/catalog/custom-size";
import { timed } from "@/lib/catalog/pages";
import { customSizePriceSchema } from "@/lib/catalog/schema";
import { readEnv } from "@/lib/env";

const asked = z.object({
  productId: z.string().min(1).max(100),
  choiceId: z.string().min(1).max(100),
  lengthCm: z.number().int(),
  widthCm: z.number().int(),
  heightCm: z.number().int().nullable(),
});

const reply = (price: SizePrice, status = 200) =>
  Response.json(price, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply({ status: "failed" }, 400);
  const { productId, choiceId, lengthCm, widthCm, heightCm } = body.data;
  const env = readEnv(process.env);
  const sdk = new Medusa({
    baseUrl: env.medusaBackendUrl,
    publishableKey: env.medusaPublishableKey,
  });
  try {
    const answer = await timed((signal) =>
      sdk.client.fetch<unknown>("/store/custom-size-prices", {
        method: "POST",
        body: {
          product_id: productId,
          variant_id: choiceId,
          length_cm: lengthCm,
          width_cm: widthCm,
          ...(heightCm === null ? {} : { height_cm: heightCm }),
        },
        signal,
      }),
    );
    return reply(customSizePriceSchema.parse(answer));
  } catch (error) {
    // The product, or its rule, is gone since the page was read: the sliders hide.
    if (error instanceof FetchError && error.status === 404) return reply({ status: "no_rule" });
    console.error("The price of a custom size could not be read from the backend:", error);
    return reply({ status: "failed" }, 503);
  }
}

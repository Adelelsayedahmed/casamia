// A review as the order pages send it (feature 003, FR-041, contracts/routes.md). Lengths are the
// backend's to check, once trimmed; these only cap the request.
import { z } from "zod";

export const reviewBody = z.object({
  productId: z.string().max(100),
  displayName: z.string().max(1_000),
  body: z.string().max(10_000),
});

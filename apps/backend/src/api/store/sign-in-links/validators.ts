import { z } from "@medusajs/framework/zod";

/** Asking for a sign-in link (contracts/store-api.md "Accounts", research R10). */
export const AskSignInLink = z.object({
  email: z.string(),
  locale: z.enum(["en", "ar"]),
  /** The page to go to after signing in; kept only when it is on this site. */
  next: z.string().optional(),
  /** A piece a guest asked to save to the wishlist (FR-036). */
  save: z.string().optional(),
});

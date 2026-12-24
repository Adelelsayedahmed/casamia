import { z } from "@medusajs/framework/zod";

/** The footer's sign-up (contracts/store-api.md "Newsletter", FR-038). */
export const SignUp = z.object({
  email: z.string(),
  locale: z.enum(["en", "ar"]),
});

/** The unsubscribe page's request, with the email and key from the welcome's link (FR-039). */
export const Unsubscribe = z.object({
  email: z.string().max(254),
  key: z.string().max(100),
});

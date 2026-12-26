import { z } from "@medusajs/framework/zod";
import { ROLES } from "../../../lib/access";
import { isEmail } from "../../../lib/checkout-details";
import { staffEmail } from "../../../lib/staff";

/** A person added: an email, kept trimmed and in lower case, and one role (D36). */
export const AddPerson = z
  .object({
    email: z.string().transform(staffEmail).refine(isEmail),
    role: z.enum(ROLES),
  })
  .strict();

/** A person changed: another role, switched off or on, or both. */
export const ChangePerson = z
  .object({ role: z.enum(ROLES).optional(), status: z.enum(["active", "off"]).optional() })
  .strict();

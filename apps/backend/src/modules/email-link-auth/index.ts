// The `email-link` auth provider (research R10): customers sign in with a link the shop emails,
// never a password. Registered for customers in src/config/modules.ts.
import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import EmailLinkAuthService from "./service";

export default ModuleProvider(Modules.AUTH, { services: [EmailLinkAuthService] });

// The `paymob` payment provider (research R1), Medusa's `pp_paymob_paymob`. Registered with the
// payment module in src/config/modules.ts and on the Egypt region beside cash on delivery.
import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import PaymobProviderService from "./service";

export default ModuleProvider(Modules.PAYMENT, { services: [PaymobProviderService] });

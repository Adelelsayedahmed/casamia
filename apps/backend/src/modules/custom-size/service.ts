import { MedusaService } from "@medusajs/framework/utils";
import { CustomSizeRule } from "./models/custom-size-rule";

/** Create, read, update and delete custom size rules (Medusa's generated methods). */
class CustomSizeModuleService extends MedusaService({ CustomSizeRule }) {}

export default CustomSizeModuleService;

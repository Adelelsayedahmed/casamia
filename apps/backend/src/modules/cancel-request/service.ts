import { MedusaService } from "@medusajs/framework/utils";
import { CancelRequest } from "./models/cancel-request";

class CancelRequestModuleService extends MedusaService({ CancelRequest }) {}

export default CancelRequestModuleService;

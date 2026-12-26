import { MedusaService } from "@medusajs/framework/utils";
import { OrderProgress } from "./models/order-progress";

class OrderProgressModuleService extends MedusaService({ OrderProgress }) {}

export default OrderProgressModuleService;

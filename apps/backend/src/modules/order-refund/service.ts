import { MedusaService } from "@medusajs/framework/utils";
import { OrderRefund } from "./models/order-refund";

class OrderRefundModuleService extends MedusaService({ OrderRefund }) {}

export default OrderRefundModuleService;

import { MedusaService } from "@medusajs/framework/utils";
import { ProductDetail } from "./models/product-detail";

/** Create, read, update and delete product details (Medusa's generated methods). */
class ProductDetailModuleService extends MedusaService({ ProductDetail }) {}

export default ProductDetailModuleService;

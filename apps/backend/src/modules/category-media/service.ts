import { MedusaService } from "@medusajs/framework/utils";
import { CategoryImage } from "./models/category-image";

/** Create, read, update and delete category photos (Medusa's generated methods). */
class CategoryMediaModuleService extends MedusaService({ CategoryImage }) {}

export default CategoryMediaModuleService;

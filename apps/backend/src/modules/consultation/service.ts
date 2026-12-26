import { MedusaService } from "@medusajs/framework/utils";
import { Consultation } from "./models/consultation";

class ConsultationModuleService extends MedusaService({ Consultation }) {}

export default ConsultationModuleService;

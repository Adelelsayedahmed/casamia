import { MedusaService } from "@medusajs/framework/utils";
import { NewsletterSignup } from "./models/newsletter-signup";

class NewsletterModuleService extends MedusaService({ NewsletterSignup }) {}

export default NewsletterModuleService;

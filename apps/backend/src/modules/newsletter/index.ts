// The newsletter module (data-model.md D23): the addresses signed up from the footer (FR-038 to
// FR-040), apart from the shop's customers.
import { Module } from "@medusajs/framework/utils";
import NewsletterModuleService from "./service";

export const NEWSLETTER_MODULE = "newsletter";

export default Module(NEWSLETTER_MODULE, { service: NewsletterModuleService });

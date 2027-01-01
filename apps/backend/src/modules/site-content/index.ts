// The site_content module (feature 005, data-model.md D41; feature 006, D44): the words, photos and
// links of the homepage, the shop's nine pages and the seller's details as the owner last saved
// them, one row for each part. What a part may hold, and what it says before it is ever saved, is in
// packages/site-content. Written by src/workflows/site-content.
import { Module } from "@medusajs/framework/utils";
import SiteContentModuleService from "./service";

export const SITE_CONTENT_MODULE = "site_content";

export default Module(SITE_CONTENT_MODULE, { service: SiteContentModuleService });

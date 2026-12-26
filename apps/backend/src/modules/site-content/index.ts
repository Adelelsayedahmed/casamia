// The site_content module (feature 005, data-model.md D41): the homepage's words, photos and links
// as the owner last saved them, one row for each of its twelve parts. What a part may hold, and what
// it says before it is ever saved, is in packages/site-content. Written by
// src/workflows/site-content.
import { Module } from "@medusajs/framework/utils";
import SiteContentModuleService from "./service";

export const SITE_CONTENT_MODULE = "site_content";

export default Module(SITE_CONTENT_MODULE, { service: SiteContentModuleService });

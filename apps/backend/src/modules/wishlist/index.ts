// The wishlist module (data-model.md D22): the pieces a signed-in customer saved (FR-036).
import { Module } from "@medusajs/framework/utils";
import WishlistModuleService from "./service";

export const WISHLIST_MODULE = "wishlist";

export default Module(WISHLIST_MODULE, { service: WishlistModuleService });

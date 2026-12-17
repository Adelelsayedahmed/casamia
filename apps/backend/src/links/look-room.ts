// The room (category) a look belongs to, if any (data-model.md D14): many looks to one room. It
// shows nowhere yet: looks have a page of their own (Adel, 17 Dec 2026).
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import LookModule from "../modules/look";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the category the
// type defineLink expects.
const room = ProductModule.linkable.productCategory as Parameters<typeof defineLink>[0];

export default defineLink({ linkable: LookModule.linkable.look, isList: true }, room);

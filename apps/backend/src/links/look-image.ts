// A look's photo (data-model.md D14): a record of the category photo module, as category,
// collection and fabric photos are. A look has at most one; `deleteCascade` sits on the photo, so
// deleting the look removes the link and the photo record with it.
import { defineLink } from "@medusajs/framework/utils";
import CategoryMediaModule from "../modules/category-media";
import LookModule from "../modules/look";

export default defineLink(LookModule.linkable.look, {
  linkable: CategoryMediaModule.linkable.categoryImage,
  deleteCascade: true,
});

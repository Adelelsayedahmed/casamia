// Extra fields Medusa's Store API may return, and the checks on our admin routes
// (contracts/store-api.md, data-model.md D2).
import { allowFields, defineMiddlewares, validateAndTransformBody } from "@medusajs/framework/http";
import { SetCategoryImage } from "./admin/category-images/validators";

export default defineMiddlewares({
  routes: [
    {
      // The Store API answers only the fields a route allows; the category photo comes from our
      // module link. No `methods`: Medusa then mounts it before its own route middlewares,
      // which check the fields.
      matcher: "/store/product-categories",
      middlewares: [
        allowFields("category_image.url", "category_image.alt_en", "category_image.alt_ar"),
      ],
    },
    {
      matcher: "/admin/category-images",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetCategoryImage)],
    },
  ],
});

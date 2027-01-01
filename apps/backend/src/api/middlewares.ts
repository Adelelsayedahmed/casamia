// Extra fields Medusa's Store API may return, the checks on admin routes, and the store routes the
// shop closes or checks (contracts/store-api.md, contracts/admin-api.md, data-model.md D2, D7, D8,
// D9, D11 to D15; feature 003 contracts/store-api.md).
import {
  allowFields,
  authenticate,
  defineMiddlewares,
  validateAndTransformBody,
} from "@medusajs/framework/http";
import { SetCasamiaSettings } from "./admin/casamia-settings/validators";
import { SetCategoryImage } from "./admin/category-images/validators";
import { ChangeCouponCode, NewCouponCode } from "./admin/coupon-codes/validators";
import { SetCustomSizeRule } from "./admin/custom-size-rules/validators";
import { SetDeliveryFees } from "./admin/delivery-fees/validators";
import { ChangeDeliveryOffer, NewDeliveryOffer } from "./admin/delivery-offers/validators";
import { SetLook, SetLookOrder } from "./admin/looks/validators";
import { SetPercentOff } from "./admin/price-lists/[id]/percent-off/validators";
import { PickCustomSizeRule } from "./admin/products/[id]/custom-size-rule/validators";
import { SetProductDetail } from "./admin/products/[id]/detail/validators";
import { SetImageTexts } from "./admin/products/[id]/image-texts/validators";
import { ChangeReview } from "./admin/reviews/validators";
import { SetShopOrder } from "./admin/shop-order/validators";
import { bagFields } from "./checks/bag-fields";
import { closed } from "./checks/closed";
import { accountEmail } from "./checks/account-email";
import { guestEmail } from "./checks/guest-email";
import { invitedEmail } from "./checks/invited-email";
import { lineQuantity } from "./checks/line-quantity";
import { menuByRole } from "./checks/menu-by-role";
import { savedAddress } from "./checks/saved-address";
import { paymentOpen } from "./checks/payment-open";
import { orderDetails } from "./checks/order-details";
import { beginEdit, orderEdit } from "./checks/order-edit";
import { publishExisting, publishNew } from "./checks/publish";
import { endPause } from "./checks/sign-in-pause";
import { invitedOnly, signInWays } from "./checks/sign-in-ways";
import { staff } from "./checks/staff";
import { cancelPaidOnPanel, useCasamiaPanel } from "./checks/use-casamia-panel";
import { wholePoundFields, wholePounds } from "./checks/whole-pounds";
import { AskCustomSizePrice } from "./store/custom-size-prices/validators";

export default defineMiddlewares({
  routes: [
    // Who may do what in the back office (feature 005, contracts/access.md): before everything
    // else on its routes, each time.
    { matcher: "/admin*", middlewares: [staff] },
    { matcher: "/admin/modules", middlewares: [menuByRole] },
    // The team signs in with a password: invited people with the invited email only, and with a
    // pause after five wrong ones; a customer's emailed link works once, even opened twice at once
    // (003 research R10). Nobody signs in any other way (research R3).
    {
      matcher: "/admin/invites/accept",
      methods: ["POST"],
      middlewares: [
        authenticate("user", ["session", "bearer"], { allowUnregistered: true }),
        invitedEmail,
      ],
    },
    { matcher: "/auth/:actor_type/:auth_provider", middlewares: [signInWays] },
    { matcher: "/auth/user/emailpass/register", methods: ["POST"], middlewares: [invitedOnly] },
    { matcher: "/auth/user/emailpass/update", methods: ["POST"], middlewares: [endPause] },
    // Medusa's store routes the shop does not use (feature 003, contracts/store-api.md). No
    // `methods`, so they answer before Medusa checks the body; `closed` checks the method.
    { matcher: "/store/carts/:id/line-items", middlewares: [closed("POST")] },
    { matcher: "/store/carts/:id/promotions", middlewares: [closed("POST", "DELETE")] },
    { matcher: "/store/carts/:id/complete", middlewares: [closed("POST")] },
    { matcher: "/store/orders/:id", middlewares: [closed("GET")] },
    // Payments start only through `place` and `pay`, after their checks (feature 004, research R4).
    { matcher: "/store/payment-collections", middlewares: [closed("POST")] },
    { matcher: "/store/payment-collections/:id/payment-sessions", middlewares: [closed("POST")] },
    {
      matcher: "/store/payment-collections/:id/payment-sessions/:session_id",
      middlewares: [closed("POST")],
    },
    // Medusa's own money buttons: payments and refunds are made on the "Casamia order" panel, and
    // an order money was paid on is cancelled there (feature 004).
    { matcher: "/admin/payments/:id/capture", middlewares: [useCasamiaPanel] },
    { matcher: "/admin/payment-collections", middlewares: [useCasamiaPanel] },
    {
      matcher: "/admin/payment-collections/:id/mark-as-paid",
      middlewares: [useCasamiaPanel],
    },
    { matcher: "/admin/payments/:id/refund", middlewares: [useCasamiaPanel] },
    { matcher: "/admin/orders/:id/cancel", middlewares: [cancelPaidOnPanel] },
    // What the team changes on Medusa's own order page is kept only as the shop can read it
    // (feature 005, T132). With `methods`, so Medusa has checked the body first.
    { matcher: "/admin/orders/:id", methods: ["POST"], middlewares: [orderDetails] },
    { matcher: "/admin/order-edits", methods: ["POST"], middlewares: [beginEdit] },
    { matcher: "/admin/order-edits/:id/request", methods: ["POST"], middlewares: [orderEdit] },
    { matcher: "/admin/order-edits/:id/confirm", methods: ["POST"], middlewares: [orderEdit] },
    // Runs any of Medusa's workflows by name, its refund and cancel ones too; no page uses it.
    {
      matcher: "/admin/workflows-executions/:workflow_id/run",
      middlewares: [useCasamiaPanel],
    },
    // A bag's codes and metadata are the shop's to set (data-model.md D27), and a guest's email
    // keeps their bag their own (research R11).
    { matcher: "/store/carts", middlewares: [bagFields, guestEmail] },
    // A bag being paid online is not changed (feature 004, data-model.md D33).
    { matcher: "/store/carts/:id", middlewares: [paymentOpen, bagFields, guestEmail] },
    // Paymob's notices: at most 64 KB (contracts/paymob.md "The notice coming in").
    {
      matcher: "/hooks/paymob",
      methods: ["POST"],
      bodyParser: { sizeLimit: "64kb" },
      middlewares: [],
    },
    // A page of 30 parts at their longest, in both languages: about 900 KB (feature 006, D44).
    {
      matcher: "/admin/site-content/:part",
      methods: ["POST"],
      bodyParser: { sizeLimit: "1mb" },
      middlewares: [],
    },
    // An account is made with the email that signed in (research R10).
    {
      matcher: "/store/customers",
      methods: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnregistered: true }),
        accountEmail,
      ],
    },
    // A saved address follows checkout's rules (data-model.md D17).
    { matcher: "/store/customers/me/addresses", methods: ["POST"], middlewares: [savedAddress] },
    {
      matcher: "/store/customers/me/addresses/:address_id",
      methods: ["POST"],
      middlewares: [savedAddress],
    },
    // A line's quantity: whole numbers 0–99 (feature 003, data-model.md `LineItem.quantity`).
    { matcher: "/store/carts/:id/line-items/:line_id", middlewares: [lineQuantity] },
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
      // A collection's photo (feature 002 D12, contracts/store-api.md "Collections").
      matcher: "/store/collections",
      middlewares: [
        allowFields("category_image.url", "category_image.alt_en", "category_image.alt_ar"),
      ],
    },
    {
      // A product's Casamia details (D7) and the sides and limits of its custom size rule, read
      // by the catalogue snapshot. The rule's name is for the back office only.
      matcher: "/store/products",
      middlewares: [
        allowFields(
          "product_detail.lead_time_weeks",
          "product_detail.delivery_class",
          "product_detail.care_notes",
          "custom_size_rule.measure",
          "custom_size_rule.width_min_cm",
          "custom_size_rule.width_max_cm",
          "custom_size_rule.length_min_cm",
          "custom_size_rule.length_max_cm",
          "custom_size_rule.height_min_cm",
          "custom_size_rule.height_max_cm",
        ),
      ],
    },
    {
      matcher: "/store/custom-size-prices",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(AskCustomSizePrice)],
    },
    {
      matcher: "/admin/custom-size-rules",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetCustomSizeRule)],
    },
    {
      matcher: "/admin/custom-size-rules/:id",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetCustomSizeRule)],
    },
    {
      matcher: "/admin/products/:id/custom-size-rule",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PickCustomSizeRule)],
    },
    {
      matcher: "/admin/category-images",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetCategoryImage)],
    },
    {
      matcher: "/admin/products/:id/detail",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetProductDetail)],
    },
    {
      matcher: "/admin/products/:id/image-texts",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetImageTexts)],
    },
    {
      matcher: "/admin/shop-order",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetShopOrder)],
    },
    {
      matcher: "/admin/look-order",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetLookOrder)],
    },
    {
      matcher: "/admin/looks",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetLook)],
    },
    {
      matcher: "/admin/looks/:id",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetLook)],
    },
    {
      matcher: "/admin/reviews/:id",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(ChangeReview)],
    },
    {
      // The team's address for new orders (feature 003 D24).
      matcher: "/admin/casamia-settings",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetCasamiaSettings)],
    },
    {
      // The governorates' delivery fees (feature 003 D18): whole pounds, 0 to 100,000, or none.
      matcher: "/admin/delivery-fees",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetDeliveryFees)],
    },
    {
      // Coupon codes and free-delivery offers (feature 003 D19, D26): amounts in whole pounds.
      matcher: "/admin/coupon-codes",
      methods: ["POST"],
      middlewares: [wholePoundFields, validateAndTransformBody(NewCouponCode)],
    },
    {
      matcher: "/admin/coupon-codes/:id",
      methods: ["POST"],
      middlewares: [wholePoundFields, validateAndTransformBody(ChangeCouponCode)],
    },
    {
      matcher: "/admin/delivery-offers",
      methods: ["POST"],
      middlewares: [wholePoundFields, validateAndTransformBody(NewDeliveryOffer)],
    },
    {
      matcher: "/admin/delivery-offers/:id",
      methods: ["POST"],
      middlewares: [wholePoundFields, validateAndTransformBody(ChangeDeliveryOffer)],
    },
    {
      matcher: "/admin/price-lists/:id/percent-off",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SetPercentOff)],
    },
    {
      // Whole pounds on every admin write of a price (FR-003, research R5): products, their
      // variants and batches, and price lists with their prices.
      matcher: "/admin/products*",
      methods: ["POST"],
      middlewares: [wholePounds],
    },
    {
      matcher: "/admin/price-lists*",
      methods: ["POST"],
      middlewares: [wholePounds],
    },
    {
      // A product is shown only with a photo, an English name and a price on every choice
      // (FR-005).
      matcher: "/admin/products",
      methods: ["POST"],
      middlewares: [publishNew],
    },
    {
      matcher: "/admin/products/:id",
      methods: ["POST"],
      middlewares: [publishExisting],
    },
  ],
});

// Every address of the back office with who it answers, written from specs/005-back-office/
// contracts/access.md and never from src/lib/access.ts, so that the two are checked against each
// other (T009, SC-004). A new route fails the test until it is written on one of these lists. `:id`
// stands for any part of the address that changes.

/** What the dashboard's own frame asks for. */
export const EVERYONE = `
/admin/feature-flags GET
/admin/layouts/:id/configuration GET
/admin/layouts/configurations GET
/admin/modules GET
/admin/plugins GET
/admin/stores GET
/admin/users/me GET POST`;

/** All three roles: the orders to make and their stages (feature 005 phase 2). */
export const MAKING = `
/admin/orders/:id/stage POST
/admin/workshop GET
/admin/workshop/:id GET`;

/** Sales and the Owner. */
export const SALES = `
/admin/cancel-requests/:id/accept POST
/admin/cancel-requests/:id/decline POST
/admin/claims GET
/admin/collections GET
/admin/collections/:id GET
/admin/customers GET
/admin/customers/:id GET POST
/admin/customers/:id/addresses GET
/admin/customers/:id/addresses/:id GET POST
/admin/deliveries GET
/admin/exchanges GET
/admin/inventory-items GET
/admin/inventory-items/:id GET
/admin/inventory-items/:id/location-levels GET
/admin/inventory-items/:id/location-levels/:id POST
/admin/order-stages GET
/admin/orders GET
/admin/orders/:id GET POST
/admin/orders/:id/cancel POST
/admin/orders/:id/cancel-paid POST
/admin/orders/:id/casamia GET
/admin/orders/:id/changes GET
/admin/orders/:id/delivery POST
/admin/orders/:id/line-items GET
/admin/orders/:id/mark-delivered POST
/admin/orders/:id/payment-requests POST
/admin/orders/:id/payments POST
/admin/orders/:id/preview GET
/admin/orders/:id/returns POST
/admin/orders/:id/returns/quote POST
/admin/payments GET
/admin/payments/:id GET
/admin/product-categories GET
/admin/product-categories/:id GET
/admin/product-tags GET
/admin/product-types GET
/admin/product-variants GET
/admin/products GET
/admin/products/:id GET
/admin/products/:id/options GET
/admin/products/:id/variants GET
/admin/products/:id/variants/:id GET
/admin/regions GET
/admin/reservations GET
/admin/return-requests GET
/admin/return-requests/:id/accept POST
/admin/return-requests/:id/decline POST
/admin/return-requests/:id/receive POST
/admin/returns GET
/admin/reviews GET
/admin/reviews/:id POST
/admin/consultations GET POST
/admin/consultations/:id POST
/admin/consultations/:id/cancel POST
/admin/consultations/:id/confirm POST
/admin/consultations/:id/done POST
/admin/sales-channels GET
/admin/site-content/versions/:id GET
/admin/stock-locations GET`;

/** The Owner only. */
export const OWNER = `
/admin/api-keys GET POST
/admin/api-keys/:id GET POST DELETE
/admin/api-keys/:id/revoke POST
/admin/api-keys/:id/sales-channels POST
/admin/campaigns GET POST
/admin/campaigns/:id GET POST DELETE
/admin/campaigns/:id/promotions POST
/admin/casamia-settings GET POST
/admin/category-images POST
/admin/category-images/:id DELETE
/admin/claims/:id GET
/admin/cloud/announcement-preferences GET POST
/admin/cloud/announcements GET
/admin/collections POST
/admin/collections/:id POST DELETE
/admin/collections/:id/products POST
/admin/coupon-codes GET POST
/admin/coupon-codes/:id POST DELETE
/admin/coupon-codes/:id/end POST
/admin/currencies GET
/admin/currencies/:id GET
/admin/custom-size-rules GET POST
/admin/custom-size-rules/:id POST DELETE
/admin/customer-groups GET POST
/admin/customer-groups/:id GET POST DELETE
/admin/customer-groups/:id/customers POST
/admin/customers POST
/admin/customers/:id DELETE
/admin/customers/:id/addresses POST
/admin/customers/:id/addresses/:id DELETE
/admin/customers/:id/customer-groups POST
/admin/customers/export POST
/admin/delivery-fees GET POST
/admin/delivery-offers GET POST
/admin/delivery-offers/:id POST DELETE
/admin/delivery-offers/:id/end POST
/admin/draft-orders GET
/admin/draft-orders/:id GET
/admin/exchanges/:id GET
/admin/fulfillment-providers GET
/admin/fulfillment-providers/:id/options GET
/admin/fulfillment-sets/:id DELETE
/admin/fulfillment-sets/:id/service-zones POST
/admin/fulfillment-sets/:id/service-zones/:id GET POST DELETE
/admin/index/details GET
/admin/index/sync POST
/admin/inventory-items POST
/admin/inventory-items/:id POST DELETE
/admin/inventory-items/:id/location-levels POST
/admin/inventory-items/:id/location-levels/:id DELETE
/admin/inventory-items/:id/location-levels/batch POST
/admin/inventory-items/batch POST
/admin/inventory-items/export POST
/admin/inventory-items/location-levels/batch POST
/admin/invites GET
/admin/invites/:id GET
/admin/layouts/:id/configuration POST DELETE
/admin/locales GET
/admin/locales/:id GET
/admin/look-order POST
/admin/looks GET POST
/admin/looks/:id POST DELETE
/admin/newsletter GET
/admin/newsletter/export GET
/admin/notifications GET
/admin/notifications/:id GET
/admin/order-changes/:id POST
/admin/order-edits POST
/admin/order-edits/:id DELETE
/admin/order-edits/:id/confirm POST
/admin/order-edits/:id/items POST
/admin/order-edits/:id/items/:id POST DELETE
/admin/order-edits/:id/items/item/:id POST
/admin/order-edits/:id/request POST
/admin/order-edits/:id/shipping-method/:id DELETE
/admin/orders/:id/archive POST
/admin/orders/:id/complete POST
/admin/orders/:id/fulfillments/:id/cancel POST
/admin/orders/:id/fulfillments/:id/mark-as-delivered POST
/admin/orders/:id/credit-lines POST
/admin/orders/:id/payment-sessions/authorize POST
/admin/orders/:id/payments/:id DELETE
/admin/orders/:id/refunds POST
/admin/orders/:id/refunds/:id/retry POST
/admin/orders/:id/refunds/:id/sent POST
/admin/orders/:id/shipping-options GET
/admin/orders/:id/transfer POST
/admin/orders/:id/transfer/cancel POST
/admin/orders/:id/transfer/guest POST
/admin/orders/export POST
/admin/payment-collections/:id DELETE
/admin/payment-collections/:id/payment-sessions POST
/admin/payments/payment-providers GET
/admin/price-lists GET POST
/admin/price-lists/:id GET POST DELETE
/admin/price-lists/:id/percent-off POST
/admin/price-lists/:id/prices GET
/admin/price-lists/:id/prices/batch POST
/admin/price-lists/:id/products POST
/admin/price-preferences GET POST
/admin/price-preferences/:id GET POST DELETE
/admin/product-categories POST
/admin/product-categories/:id POST DELETE
/admin/product-categories/:id/products POST
/admin/product-options GET POST
/admin/product-options/:id GET POST DELETE
/admin/product-options/:id/values GET
/admin/product-options/:id/values/:id GET POST DELETE
/admin/product-tags POST
/admin/product-tags/:id GET POST DELETE
/admin/product-types POST
/admin/product-types/:id GET POST DELETE
/admin/products POST
/admin/products/:id POST DELETE
/admin/products/:id/custom-size-rule POST
/admin/products/:id/detail POST
/admin/products/:id/image-texts POST
/admin/products/:id/images/:id/variants/batch POST
/admin/products/:id/options/batch POST
/admin/products/:id/variants POST
/admin/products/:id/variants/:id POST DELETE
/admin/products/:id/variants/:id/images/batch POST
/admin/products/:id/variants/:id/inventory-items POST
/admin/products/:id/variants/:id/inventory-items/:id POST DELETE
/admin/products/:id/variants/batch POST
/admin/products/:id/variants/inventory-items/batch POST
/admin/products/batch POST
/admin/products/export POST
/admin/products/import POST
/admin/products/import/:id/confirm POST
/admin/products/imports POST
/admin/products/imports/:id/confirm POST
/admin/promotions GET POST
/admin/promotions/:id GET POST DELETE
/admin/promotions/:id/:id GET
/admin/promotions/:id/buy-rules/batch POST
/admin/promotions/:id/rules/batch POST
/admin/promotions/:id/target-rules/batch POST
/admin/promotions/rule-attribute-options/:id GET
/admin/promotions/rule-value-options/:id/:id GET
/admin/property-labels GET POST
/admin/property-labels/:id GET POST DELETE
/admin/property-labels/batch POST
/admin/refund-reasons GET POST
/admin/refund-reasons/:id GET POST DELETE
/admin/regions POST
/admin/regions/:id GET POST DELETE
/admin/reports GET
/admin/reports/export GET
/admin/reservations POST
/admin/reservations/:id GET POST DELETE
/admin/return-reasons GET POST
/admin/return-reasons/:id GET POST DELETE
/admin/return-requests/:id/settle POST
/admin/returns/:id GET
/admin/sales-channels POST
/admin/sales-channels/:id GET POST DELETE
/admin/sales-channels/:id/products POST
/admin/search GET
/admin/search-indexes GET
/admin/search-indexes/:id DELETE
/admin/search-indexes/:id/reindex POST
/admin/shipping-option-types GET POST
/admin/shipping-option-types/:id GET POST DELETE
/admin/shipping-options GET POST
/admin/shipping-options/:id GET POST DELETE
/admin/shipping-options/:id/rules/batch POST
/admin/shipping-profiles GET POST
/admin/shipping-profiles/:id GET POST DELETE
/admin/shop-order GET POST
/admin/site-content GET
/admin/site-content/:id POST
/admin/site-content/photos POST
/admin/stock-locations POST
/admin/stock-locations/:id GET POST DELETE
/admin/stock-locations/:id/fulfillment-providers POST
/admin/stock-locations/:id/fulfillment-sets POST
/admin/stock-locations/:id/sales-channels POST
/admin/stores/:id GET POST
/admin/tax-providers GET
/admin/tax-rates GET POST
/admin/tax-rates/:id GET POST DELETE
/admin/tax-rates/:id/rules POST
/admin/tax-rates/:id/rules/:id DELETE
/admin/tax-regions GET POST
/admin/tax-regions/:id GET POST DELETE
/admin/team GET POST
/admin/team/:id POST
/admin/team/:id/invite POST
/admin/translations GET
/admin/translations/batch POST
/admin/translations/entities GET
/admin/translations/settings GET
/admin/translations/settings/batch POST
/admin/translations/statistics GET
/admin/uploads POST
/admin/uploads/:id GET DELETE
/admin/uploads/presigned-urls POST
/admin/users GET
/admin/users/:id GET
/admin/users/:id/auth-providers GET
/admin/users/:id/reset-password POST
/admin/views/:id/columns GET
/admin/views/:id/configurations GET POST
/admin/views/:id/configurations/:id GET POST DELETE
/admin/views/:id/configurations/active GET POST
/admin/views/entities GET
/admin/workflows-executions GET
/admin/workflows-executions/:id GET
/admin/workflows-executions/:id/:id GET
/admin/workflows-executions/:id/:id/subscribe GET
/admin/workflows-executions/:id/steps/failure POST
/admin/workflows-executions/:id/steps/success POST
/admin/workflows-executions/:id/subscribe GET`;

/** Closed for everyone: the Team page does it. */
export const TEAM_PAGE = `
/admin/invites POST
/admin/invites/:id DELETE
/admin/invites/:id/resend POST
/admin/users/:id POST DELETE`;

/** Closed for everyone: the "Casamia order" panel does it. */
export const PANEL = `
/admin/claims POST
/admin/claims/:id DELETE
/admin/claims/:id/cancel POST
/admin/claims/:id/claim-items POST
/admin/claims/:id/claim-items/:id POST DELETE
/admin/claims/:id/inbound/items POST
/admin/claims/:id/inbound/items/:id POST DELETE
/admin/claims/:id/inbound/shipping-method POST
/admin/claims/:id/inbound/shipping-method/:id POST DELETE
/admin/claims/:id/outbound/items POST
/admin/claims/:id/outbound/items/:id POST DELETE
/admin/claims/:id/outbound/shipping-method POST
/admin/claims/:id/outbound/shipping-method/:id POST DELETE
/admin/claims/:id/request POST DELETE
/admin/exchanges POST
/admin/exchanges/:id DELETE
/admin/exchanges/:id/cancel POST
/admin/exchanges/:id/inbound/items POST
/admin/exchanges/:id/inbound/items/:id POST DELETE
/admin/exchanges/:id/inbound/shipping-method POST
/admin/exchanges/:id/inbound/shipping-method/:id POST DELETE
/admin/exchanges/:id/outbound/items POST
/admin/exchanges/:id/outbound/items/:id POST DELETE
/admin/exchanges/:id/outbound/shipping-method POST
/admin/exchanges/:id/outbound/shipping-method/:id POST DELETE
/admin/exchanges/:id/request POST DELETE
/admin/fulfillments POST
/admin/fulfillments/:id/cancel POST
/admin/fulfillments/:id/shipment POST
/admin/order-edits/:id/shipping-method POST
/admin/order-edits/:id/shipping-method/:id POST
/admin/orders/:id/fulfillments POST
/admin/orders/:id/fulfillments/:id/shipments POST
/admin/returns POST
/admin/returns/:id POST
/admin/returns/:id/cancel POST
/admin/returns/:id/dismiss-items POST
/admin/returns/:id/dismiss-items/:id POST DELETE
/admin/returns/:id/receive POST DELETE
/admin/returns/:id/receive-items POST
/admin/returns/:id/receive-items/:id POST DELETE
/admin/returns/:id/receive/confirm POST
/admin/returns/:id/request POST DELETE
/admin/returns/:id/request-items POST
/admin/returns/:id/request-items/:id POST DELETE
/admin/returns/:id/shipping-method POST
/admin/returns/:id/shipping-method/:id POST DELETE`;

/** Closed for everyone: an order for a customer who called is placed on the site (T132). */
export const ON_THE_SITE = `
/admin/draft-orders POST
/admin/draft-orders/:id POST DELETE
/admin/draft-orders/:id/convert-to-order POST
/admin/draft-orders/:id/edit POST DELETE
/admin/draft-orders/:id/edit/confirm POST
/admin/draft-orders/:id/edit/items POST
/admin/draft-orders/:id/edit/items/:id POST DELETE
/admin/draft-orders/:id/edit/items/item/:id POST
/admin/draft-orders/:id/edit/promotions POST DELETE
/admin/draft-orders/:id/edit/request POST
/admin/draft-orders/:id/edit/shipping-methods POST
/admin/draft-orders/:id/edit/shipping-methods/:id POST DELETE
/admin/draft-orders/:id/edit/shipping-methods/method/:id POST DELETE`;

/** Medusa's money buttons, closed for the Owner too (feature 004); others are refused before. */
export const MONEY = `
/admin/payment-collections POST
/admin/payment-collections/:id/mark-as-paid POST
/admin/payments/:id/capture POST
/admin/payments/:id/refund POST
/admin/workflows-executions/:id/run POST`;

/** The one address outside the check: the person has no account yet. */
export const INVITED = `
/admin/invites/accept POST`;

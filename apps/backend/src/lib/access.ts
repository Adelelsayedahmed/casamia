// Who may do what in the back office (feature 005, contracts/access.md, FR-013 to FR-018): one list
// of addresses for each role, read on every request by src/api/checks/staff.ts. Closed by default:
// a new route is the Owner's only until it is written here. The menu's names below only decide what
// the dashboard shows; they protect nothing.
export const ROLES = ["owner", "sales", "workshop"] as const;
export type Role = (typeof ROLES)[number];

/**
 * A method and an address: `:id` is one record's id, which always starts with its kind
 * (`order_01J…`), so it never takes a word such as `export` for one; `:any` is any one word, and a
 * closing `/**` is the address itself with everything under it.
 */
type Rule = `${"GET" | "POST" | "DELETE"} /${string}`;

/** What the dashboard's own frame asks for on every page. None of it is about a customer. */
const EVERYONE: Rule[] = [
  "GET /admin/users/me",
  "POST /admin/users/me",
  "GET /admin/stores",
  "GET /admin/feature-flags",
  "GET /admin/modules",
  "GET /admin/plugins",
  "GET /admin/layouts/configurations",
  "GET /admin/layouts/:any/configuration",
];

const SALES: Rule[] = [
  // Orders, with their stages, payments and requests to cancel (FR-015). Cancelling one with money
  // paid is refused where it is cancelled (lib/cancel-order.ts, FR-016).
  "GET /admin/orders",
  "GET /admin/orders/:id",
  "POST /admin/orders/:id",
  "GET /admin/orders/:id/casamia",
  "GET /admin/orders/:id/changes",
  "GET /admin/orders/:id/line-items",
  "GET /admin/orders/:id/preview",
  "POST /admin/orders/:id/cancel",
  "POST /admin/orders/:id/cancel-paid",
  "POST /admin/orders/:id/delivery",
  "POST /admin/orders/:id/mark-delivered",
  "POST /admin/orders/:id/payment-requests",
  "POST /admin/orders/:id/payments",
  "POST /admin/orders/:id/returns",
  "POST /admin/orders/:id/returns/quote",
  "POST /admin/orders/:id/stage",
  "POST /admin/cancel-requests/:id/accept",
  "POST /admin/cancel-requests/:id/decline",
  "GET /admin/payments",
  "GET /admin/payments/:id",
  "GET /admin/deliveries",
  "GET /admin/order-stages",
  // The terms an order was placed under, in the words of that day (feature 006, FR-012).
  "GET /admin/site-content/versions/:id",
  // Returns, all but settling one (FR-037, FR-039).
  "GET /admin/return-requests",
  "POST /admin/return-requests/:id/accept",
  "POST /admin/return-requests/:id/decline",
  "POST /admin/return-requests/:id/receive",
  "GET /admin/workshop",
  "GET /admin/workshop/:id",
  // Medusa's order page and list read these too; nothing makes one any more.
  "GET /admin/claims",
  "GET /admin/exchanges",
  "GET /admin/returns",
  "GET /admin/regions",
  "GET /admin/sales-channels",
  "GET /admin/customers",
  "GET /admin/customers/:id",
  "POST /admin/customers/:id",
  "GET /admin/customers/:id/addresses",
  "GET /admin/customers/:id/addresses/:id",
  "POST /admin/customers/:id/addresses/:id",
  // Products and prices are read, never changed; only how many are in stock.
  "GET /admin/products",
  "GET /admin/products/:id",
  "GET /admin/products/:id/options",
  "GET /admin/products/:id/variants",
  "GET /admin/products/:id/variants/:id",
  "GET /admin/product-variants",
  "GET /admin/product-types",
  "GET /admin/product-tags",
  "GET /admin/product-categories",
  "GET /admin/product-categories/:id",
  "GET /admin/collections",
  "GET /admin/collections/:id",
  "GET /admin/inventory-items",
  "GET /admin/inventory-items/:id",
  "GET /admin/inventory-items/:id/location-levels",
  "POST /admin/inventory-items/:id/location-levels/:id",
  "GET /admin/reservations",
  "GET /admin/stock-locations",
  "GET /admin/reviews",
  "POST /admin/reviews/:id",
  // Consultations, all but how many can be held at the same time (FR-025, FR-026).
  "GET /admin/consultations",
  "POST /admin/consultations",
  "POST /admin/consultations/:id",
  "POST /admin/consultations/:id/confirm",
  "POST /admin/consultations/:id/cancel",
  "POST /admin/consultations/:id/done",
];

/** The orders to make and their stages, with nothing about the customer or money (FR-017). */
const WORKSHOP: Rule[] = [
  "GET /admin/workshop",
  "GET /admin/workshop/:id",
  "POST /admin/orders/:id/stage",
];

/** What Sales may send where Medusa's route takes more: the rest is the Owner's. */
const SALES_FIELDS: Record<Rule, string[]> = {
  // An order's metadata holds money too, such as what was kept of a cancelled one.
  "POST /admin/orders/:id": ["email", "shipping_address", "billing_address"],
  "POST /admin/inventory-items/:id/location-levels/:id": ["stocked_quantity"],
};

/**
 * Medusa's own routes closed for everyone, the Owner too: people are added and switched off on the
 * Team page, which keeps their role and invitation together and always one Owner; an order is
 * delivered once, with "Mark delivered"; and an exchange is a return and a new order. An order sent
 * with Medusa's own button before it was closed is still finished, or taken back, by the Owner. An
 * order for a customer who called is placed on the site: Medusa's draft orders know nothing of its
 * delivery fees, custom sizes, stock and languages.
 */
const CLOSED = {
  use_team_page: [
    "POST /admin/invites",
    "POST /admin/invites/:any/resend",
    "DELETE /admin/invites/:any",
    "POST /admin/users/:any",
    "DELETE /admin/users/:any",
  ],
  use_casamia_panel: [
    "POST /admin/orders/:any/fulfillments",
    "POST /admin/orders/:any/fulfillments/:any/shipments",
    "POST /admin/fulfillments/**",
    "POST /admin/returns/**",
    "DELETE /admin/returns/**",
    "POST /admin/exchanges/**",
    "DELETE /admin/exchanges/**",
    "POST /admin/claims/**",
    "DELETE /admin/claims/**",
    // An order has the one delivery it was placed with; a second one would be left out of its total.
    "POST /admin/order-edits/:any/shipping-method/**",
  ],
  order_on_the_site: ["POST /admin/draft-orders/**", "DELETE /admin/draft-orders/**"],
} satisfies Record<string, Rule[]>;

const ID = "[a-z]+(?:_[a-z]+)*_[0-9a-z]+";

/** As Express matches an address: in capitals or not, and with a slash at its end or not. */
const pattern = (rule: Rule) =>
  new RegExp(
    `^${rule
      .replace(/\/\*\*$/, "(?:/.*)?")
      .replaceAll(":id", ID)
      .replaceAll(":any", "[^/]+")}/?$`,
    "i",
  );
const patterns = (rules: Rule[]) => rules.map(pattern);

const FRAME = patterns(EVERYONE);
const ALLOWED = { sales: patterns(SALES), workshop: patterns(WORKSHOP) };
const FIELDS = Object.entries(SALES_FIELDS).map(([rule, fields]) => ({
  route: pattern(rule as Rule),
  fields,
}));
const SHUT = (["use_team_page", "use_casamia_panel", "order_on_the_site"] as const).map((why) => ({
  why,
  routes: patterns(CLOSED[why]),
}));

export type NotAllowed = keyof typeof CLOSED | "not_your_role";

/** Why this role may not do it, or null when it may. The address is without its `?…`. */
export function refusedTo(
  role: Role,
  { method, address, body }: { method: string; address: string; body: unknown },
): NotAllowed | null {
  // Express answers HEAD with the GET route.
  const asked = `${method === "HEAD" ? "GET" : method} ${address}`;
  const on = (routes: RegExp[]) => routes.some((route) => route.test(asked));
  if (on(FRAME)) return null;
  const shut = SHUT.find(({ routes }) => on(routes));
  if (shut !== undefined) return shut.why;
  if (role === "owner") return null;
  if (!on(ALLOWED[role])) return "not_your_role";
  const only = FIELDS.find(({ route }) => route.test(asked));
  return only === undefined || Object.keys(body ?? {}).every((name) => only.fields.includes(name))
    ? null
    : "not_your_role";
}

/** What the dashboard's pages and buttons can ask to do to a kind of record. */
const DO = ["read", "create", "update", "delete"] as const;

/** Every kind of record the dashboard names, less those in NO_ONE. */
const OWNER_ALL = [
  "api_key",
  "campaign",
  "currency",
  "customer",
  "customer_address",
  "customer_group",
  "file",
  "fulfillment_provider",
  "fulfillment_set",
  "inventory_item",
  "inventory_level",
  "layout_configuration",
  "notification",
  "order",
  "order_address",
  "order_change",
  "order_credit_line",
  "price",
  "price_list",
  "price_preference",
  "product",
  "product_category",
  "product_collection",
  "product_option",
  "product_option_value",
  "product_tag",
  "product_type",
  "product_variant",
  "promotion",
  "property_label",
  "refund_reason",
  "region",
  "reservation_item",
  "return_reason",
  "sales_channel",
  "search_index",
  "search_index_sync",
  "service_zone",
  "shipping_option",
  "shipping_option_type",
  "shipping_profile",
  "stock_location",
  "store",
  "store_locale",
  "tax_rate",
  "tax_region",
  "translation",
  "translation_setting",
  "view_configuration",
  "workflow_execution",
];

/** Read only, even for the Owner: Medusa's buttons that change them are closed (above, and 004). */
const OWNER_READS = [
  "capture",
  "fulfillment",
  "order_claim",
  "order_exchange",
  "payment",
  "payment_collection",
  "refund",
  "return",
];

/** Medusa's Users, Roles, Policies and Audit pages, which the Team page stands in for. */
export const NO_ONE = [
  "audit_log",
  "invite",
  "rbac_policy",
  "rbac_role",
  "rbac_role_assignment",
  "user",
];

/** The names each role has in the dashboard's menu, pages and buttons (research R2). */
export const MENU: Record<Role, string[]> = {
  owner: [
    ...OWNER_ALL.flatMap((record) => DO.map((what) => `${record}:${what}`)),
    ...OWNER_READS.map((record) => `${record}:read`),
    // Finishes an order sent with Medusa's button before it was closed.
    "fulfillment:update",
    "casamia_consultations:read",
    "casamia_reviews:read",
    "casamia_shop:read",
    "casamia_team:read",
    "casamia_content:read",
    "casamia_workshop:read",
    "casamia_deliveries:read",
    "casamia_reports:read",
    "casamia_returns:read",
  ],
  sales: [
    "order:read",
    "order:update",
    "order_address:update",
    "customer:read",
    "customer:update",
    "customer_address:read",
    "product:read",
    "product_variant:read",
    "price:read",
    "inventory_item:read",
    "inventory_level:read",
    "inventory_level:update",
    "payment:read",
    "refund:read",
    "fulfillment:read",
    "casamia_consultations:read",
    "casamia_reviews:read",
    "casamia_workshop:read",
    "casamia_deliveries:read",
    "casamia_returns:read",
  ],
  workshop: ["casamia_workshop:read"],
};

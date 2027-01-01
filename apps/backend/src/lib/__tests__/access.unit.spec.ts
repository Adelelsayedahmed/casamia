import { describe, expect, it } from "@jest/globals";
import { MENU, NO_ONE, refusedTo, type Role, ROLES } from "../access";

// T008, US3, contracts/access.md, FR-013 to FR-018: who may do what, for each kind of address. The
// whole list is checked on the running server (integration-tests/http/admin-access.spec.ts).
const ask = (role: Role, line: string, body?: unknown) => {
  const [method, address] = line.split(" ") as [string, string];
  return refusedTo(role, { method, address, body });
};
/** What each role is answered: Owner, Sales, Workshop. */
const all = (line: string, body?: unknown) => ROLES.map((role) => ask(role, line, body));
const OWNER_ONLY = [null, "not_your_role", "not_your_role"];
const SALES_TOO = [null, null, "not_your_role"];

describe("who may do what", () => {
  it("has three roles", () => {
    expect(ROLES).toEqual(["owner", "sales", "workshop"]);
  });

  it("opens the dashboard's frame to everyone", () => {
    for (const line of [
      "GET /admin/users/me",
      "POST /admin/users/me",
      "GET /admin/stores",
      "GET /admin/modules",
      "GET /admin/layouts/order.details/configuration",
    ]) {
      expect(all(line)).toEqual([null, null, null]);
    }
    expect(all("POST /admin/layouts/order.details/configuration")).toEqual(OWNER_ONLY);
  });

  it("opens orders, customers, products to read and reviews to Sales", () => {
    for (const line of [
      "GET /admin/orders",
      "GET /admin/orders/order_01J",
      "POST /admin/orders/order_01J/payments",
      "GET /admin/customers/cus_01J/addresses/cuaddr_01J",
      "GET /admin/products/prod_01J/variants/variant_01J",
      "POST /admin/reviews/rev_01J",
      // The terms an order was placed under (feature 006); changing a page is the Owner's.
      "GET /admin/site-content/versions/contv_01J",
    ]) {
      expect(all(line)).toEqual(SALES_TOO);
    }
  });

  it("keeps the rest for the Owner, and what nobody wrote down", () => {
    for (const line of [
      "POST /admin/orders/order_01J/refunds",
      "DELETE /admin/orders/order_01J/payments/pay_col_01J",
      "POST /admin/products/prod_01J",
      "GET /admin/newsletter",
      "GET /admin/site-content",
      "POST /admin/site-content/page_terms",
      "GET /admin/team",
      "GET /admin/a-route-made-tomorrow",
      "DELETE /admin/orders/order_01J",
      // Under an address on the list, or before it.
      "GET /admin/orders/order_01J/secrets",
      "GET /x/admin/orders",
    ]) {
      expect(all(line)).toEqual(OWNER_ONLY);
    }
  });

  it("opens the workshop's list, its orders and the stages it moves to everyone", () => {
    for (const line of [
      "GET /admin/workshop",
      "GET /admin/workshop/order_01J",
      "POST /admin/orders/order_01J/stage",
    ]) {
      expect(all(line)).toEqual([null, null, null]);
    }
    // The orders' own list has customers in it.
    expect(all("GET /admin/order-stages")).toEqual(SALES_TOO);
  });

  it("never takes a word for a record's id", () => {
    for (const line of [
      "POST /admin/orders/export",
      "GET /admin/payments/payment-providers",
      "POST /admin/customers/export",
      "GET /admin/orders/order_01J%2Frefunds",
      "GET /admin/orders/order_",
      "GET /admin/orders/_01J",
    ]) {
      expect(all(line)).toEqual(OWNER_ONLY);
    }
    // A payment collection's kind has two words.
    expect(ask("sales", "GET /admin/orders/pay_col_01J")).toBeNull();
  });

  it("reads an address as the server does: capitals, a closing slash, HEAD as GET", () => {
    expect(ask("sales", "GET /Admin/ORDERS/order_01J/")).toBeNull();
    expect(ask("sales", "HEAD /admin/orders")).toBeNull();
    expect(ask("sales", "HEAD /admin/newsletter")).toBe("not_your_role");
    expect(ask("sales", "GET /admin/newsletter/")).toBe("not_your_role");
    expect(ask("sales", "GET /admin/orders//")).toBe("not_your_role");
    expect(ask("sales", "OPTIONS /admin/orders")).toBe("not_your_role");
  });

  it("lets Sales correct an order's email and addresses, and how many are in stock", () => {
    const order = "POST /admin/orders/order_01J";
    const level = "POST /admin/inventory-items/iitem_01J/location-levels/sloc_01J";
    expect(ask("sales", order, { email: "mona@example.com", shipping_address: {} })).toBeNull();
    expect(ask("sales", order, { billing_address: {} })).toBeNull();
    expect(ask("sales", order, { email: "mona@example.com", metadata: {} })).toBe("not_your_role");
    expect(ask("sales", level, { stocked_quantity: 4 })).toBeNull();
    expect(ask("sales", level, { incoming_quantity: 4 })).toBe("not_your_role");
    expect(ask("sales", order, null)).toBeNull();
    expect(ask("owner", order, { metadata: {} })).toBeNull();
    expect(ask("workshop", order, { email: "mona@example.com" })).toBe("not_your_role");
  });

  it("closes Medusa's own invitations, users, deliveries, returns, exchanges and drafts for everyone", () => {
    for (const line of [
      "POST /admin/invites",
      "POST /admin/invites/invite_01J/resend",
      "DELETE /admin/invites/invite_01J",
      "POST /admin/users/user_01J",
      "DELETE /admin/users/user_01J",
      // An id written another way is not a way around.
      "DELETE /admin/users/%75ser_01J",
    ]) {
      expect(all(line)).toEqual(Array(3).fill("use_team_page"));
    }
    for (const line of [
      "POST /admin/orders/order_01J/fulfillments",
      "POST /admin/orders/order_01J/fulfillments/ful_01J/shipments",
      "POST /admin/fulfillments",
      "POST /admin/fulfillments/ful_01J/shipment",
      "POST /admin/returns",
      "DELETE /admin/returns/return_01J/request",
      "POST /admin/exchanges/oexc_01J/request/",
      "DELETE /admin/claims/claim_01J",
      "POST /admin/order-edits/order_01J/shipping-method",
    ]) {
      expect(all(line)).toEqual(Array(3).fill("use_casamia_panel"));
    }
    for (const line of [
      "POST /admin/draft-orders",
      "POST /admin/draft-orders/order_01J/convert-to-order",
      "DELETE /admin/draft-orders/order_01J",
    ]) {
      expect(all(line)).toEqual(Array(3).fill("order_on_the_site"));
    }
    expect(all("GET /admin/draft-orders")).toEqual(OWNER_ONLY);
    // One sent with Medusa's button before is finished, or taken back, by the Owner.
    expect(all("POST /admin/orders/order_01J/fulfillments/ful_01J/mark-as-delivered")).toEqual(
      OWNER_ONLY,
    );
    expect(all("GET /admin/returns")).toEqual(SALES_TOO);
    expect(all("POST /admin/returns-made-up")).toEqual(OWNER_ONLY);
  });
});

describe("the menu of each role", () => {
  it("is Medusa's all for the Owner, less its users and roles pages", () => {
    expect(MENU.owner).toEqual(
      expect.arrayContaining(["store:update", "price_list:create", "product:delete"]),
    );
    expect(new Set(MENU.owner).size).toBe(MENU.owner.length);
    for (const record of NO_ONE) {
      expect(MENU.owner.filter((name) => name.startsWith(`${record}:`))).toEqual([]);
    }
  });

  it("offers nobody the buttons that are closed", () => {
    for (const role of ROLES) {
      for (const record of ["refund", "capture", "return", "fulfillment", "order_exchange"]) {
        expect(MENU[role].filter((name) => name.startsWith(`${record}:`))).not.toContain(
          `${record}:create`,
        );
      }
    }
  });

  it("is what contracts/access.md lists for Sales, and only its own page for the Workshop", () => {
    expect([...MENU.sales].sort()).toEqual([
      "casamia_consultations:read",
      "casamia_deliveries:read",
      "casamia_returns:read",
      "casamia_reviews:read",
      "casamia_workshop:read",
      "customer:read",
      "customer:update",
      "customer_address:read",
      "fulfillment:read",
      "inventory_item:read",
      "inventory_level:read",
      "inventory_level:update",
      "order:read",
      "order:update",
      "order_address:update",
      "payment:read",
      "price:read",
      "product:read",
      "product_variant:read",
      "refund:read",
    ]);
    expect(MENU.workshop).toEqual(["casamia_workshop:read"]);
  });

  it("gives the Owner every page of Casamia's", () => {
    expect(MENU.owner.filter((name) => name.startsWith("casamia_"))).toEqual([
      "casamia_consultations:read",
      "casamia_reviews:read",
      "casamia_shop:read",
      "casamia_team:read",
      "casamia_content:read",
      "casamia_workshop:read",
      "casamia_deliveries:read",
      "casamia_reports:read",
      "casamia_returns:read",
    ]);
  });
});

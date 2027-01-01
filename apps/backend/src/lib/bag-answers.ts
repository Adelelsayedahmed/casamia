// The shop's refusals (feature 003, contracts/store-api.md; the team's payments, feature 004,
// contracts/admin-api.md): `{ code, message }`, the code a word the storefront turns into the
// page's language.
import type { MedusaResponse } from "@medusajs/framework/http";

export const REFUSALS = {
  no_bag: { status: 404, code: "no_bag", message: "This bag was not found" },
  not_found: { status: 404, code: "not_found", message: "This piece is not in the shop" },
  invalid: { status: 400, code: "invalid", message: "The request is not of the expected shape" },
  quantity: {
    status: 400,
    code: "quantity",
    message: "The quantity must be a whole number from 1 to 99",
  },
  line_full: { status: 400, code: "quantity", message: "A line holds at most 99 pieces" },
  sold_out: { status: 400, code: "sold_out", message: "This piece is sold out" },
  no_rule: { status: 400, code: "no_rule", message: "This piece is not made to custom sizes" },
  outside_limits: {
    status: 400,
    code: "outside_limits",
    message: "This size is outside the piece's limits",
  },
  // An order's page (contracts/store-api.md "Orders"): a wrong id and a wrong key alike.
  no_order: { status: 404, code: "not_found", message: "This order was not found" },
  // Asking to cancel it (contracts/store-api.md "Orders", research R15).
  delivered: { status: 409, code: "delivered", message: "This order is already delivered" },
  cancelled: { status: 409, code: "cancelled", message: "This order is cancelled" },
  already_waiting: {
    status: 409,
    code: "already_waiting",
    message: "A request to cancel this order is already waiting",
  },
  // Placing the bag (contracts/store-api.md "Checkout").
  unavailable: {
    status: 409,
    code: "unavailable",
    message: "A piece in the bag can no longer be ordered",
  },
  details: { status: 400, code: "details", message: "Some details are missing or wrong" },
  no_delivery: {
    status: 400,
    code: "no_delivery",
    message: "Delivery to this governorate can't be booked online",
  },
  changed: { status: 409, code: "changed", message: "The total has changed" },
  // Paying online (feature 004, contracts/store-api.md "The bag while a payment is open").
  payment_open: {
    status: 409,
    code: "payment_open",
    message: "A payment is open for this bag; finish it or let go of it first",
  },
  online_unavailable: {
    status: 503,
    code: "online_unavailable",
    message: "Paying online is not available right now",
  },
  too_many_asks: {
    status: 429,
    code: "too_many",
    message: "Too many questions about this payment; please try again later",
  },
  // A code (contracts/store-api.md "coupon", FR-031): the bag is left as it was.
  unknown: { status: 400, code: "unknown", message: "This code isn't valid" },
  ended: { status: 400, code: "ended", message: "This code has ended" },
  used_up: { status: 400, code: "used_up", message: "This code has reached its limit of uses" },
  below_minimum: {
    status: 400,
    code: "below_minimum",
    message: "This code needs a larger order",
  },
  too_many: {
    status: 429,
    code: "too_many",
    message: "Too many orders from this address; please try again later",
  },
  bad_email: { status: 400, code: "email", message: "This is not an email address" },
  not_signed_in_email: {
    status: 400,
    code: "email",
    message: "An account is made with the email that signed in",
  },
  too_many_links: {
    status: 429,
    code: "too_many",
    message: "Too many sign-in links asked for; please try again later",
  },
  too_many_tries: {
    status: 429,
    code: "too_many_tries",
    message: "Too many codes tried; please wait a few minutes",
  },
  // The newsletter (contracts/store-api.md "Newsletter").
  too_many_sign_ups: {
    status: 429,
    code: "too_many",
    message: "Too many sign-ups from here; please try again later",
  },
  no_sign_up: { status: 404, code: "not_found", message: "This sign-up was not found" },
  // Writing a review from a delivered order (contracts/store-api.md "Orders", FR-041).
  not_delivered: {
    status: 409,
    code: "not_delivered",
    message: "A piece can be reviewed once its order is delivered",
  },
  not_in_order: { status: 400, code: "not_in_order", message: "This piece is not in the order" },
  already_reviewed: {
    status: 409,
    code: "already_reviewed",
    message: "This piece was already reviewed from this order",
  },
  display_name: {
    status: 400,
    code: "display_name",
    message: "The name to show is 1 to 60 characters",
  },
  review_body: { status: 400, code: "body", message: "A review is 10 to 2,000 characters" },
  // The payments the team records on the "Casamia order" panel (feature 004,
  // contracts/admin-api.md).
  nothing_to_pay: {
    status: 409,
    code: "nothing_to_pay",
    message: "Nothing is left to pay on this order",
  },
  too_much: { status: 409, code: "too_much", message: "This is more than is still to pay" },
  online_order: {
    status: 409,
    code: "online_order",
    message: "This order was paid online in full",
  },
  no_request_waiting: {
    status: 409,
    code: "request_ended",
    message: "This payment request is no longer waiting",
  },
  // A payment request's page (contracts/store-api.md "Payment requests"): a wrong id and a wrong
  // key alike.
  no_request: { status: 404, code: "not_found", message: "This payment link was not found" },
  link_ended: { status: 409, code: "ended", message: "This payment link no longer works" },
  too_many_payments: {
    status: 429,
    code: "too_many",
    message: "Too many payments started from this link; please try again later",
  },
  no_payment: { status: 404, code: "not_found", message: "This payment was not found" },
  online_payment: {
    status: 409,
    code: "online_payment",
    message: "A payment made online can't be removed",
  },
  already_removed: {
    status: 409,
    code: "already_removed",
    message: "This payment was already removed",
  },
  collected: {
    status: 400,
    code: "collected",
    message: "The cash collected must be what is still to pay",
  },
  has_refunds: {
    status: 409,
    code: "has_refunds",
    message: "Money from this payment has gone back, or is on its way back",
  },
  // The refunds the team makes (feature 004 phase 4, contracts/admin-api.md).
  nothing_to_refund: {
    status: 409,
    code: "nothing_to_refund",
    message: "Nothing can go back this way",
  },
  money_moved: {
    status: 409,
    code: "money_moved",
    message: "The money on this order has moved since you opened this. Check its refunds first",
  },
  too_much_back: {
    status: 409,
    code: "too_much",
    message: "This is more than can go back this way",
  },
  whole_only: {
    status: 409,
    code: "whole_only",
    message: "A seven payment goes back whole or not at all",
  },
  no_refund: { status: 404, code: "not_found", message: "This refund was not found" },
  wrong_status: {
    status: 409,
    code: "wrong_status",
    message: "This refund has changed meanwhile",
  },
  too_much_kept: {
    status: 409,
    code: "too_much_kept",
    message: "At most 30% of the order's total can be kept, and never more than was paid",
  },
  // Medusa's own money buttons, closed: every payment goes through the panel (research R8).
  use_casamia_panel: {
    status: 403,
    code: "use_casamia_panel",
    message: "Use the Casamia order panel",
  },
  // The team's accounts (feature 005, contracts/access.md, contracts/admin-api.md "Team"). The
  // dashboard shows its sign-in page on a 401, and the message of any other answer.
  signed_out: { status: 401, code: "signed_out", message: "Sign in to the back office" },
  not_your_role: {
    status: 403,
    code: "not_your_role",
    message: "Your account can't do this. Ask the owner.",
  },
  use_team_page: {
    status: 403,
    code: "use_team_page",
    message: "People are added and changed on the Team page",
  },
  order_on_the_site: {
    status: 403,
    code: "order_on_the_site",
    message: "Place an order for a customer on the site, with their details",
  },
  // Changing an order on Medusa's own pages (feature 005, T132).
  edit_amounts: {
    status: 409,
    code: "edit_amounts",
    message:
      "An order can't be like this: 1 to 99 of each piece, prices in whole pounds, and a code that takes off no more than its pieces cost. Change it, then confirm again",
  },
  edit_delivered: {
    status: 409,
    code: "edit_delivered",
    message: "This order is already delivered. Place a new order for what is to be added",
  },
  already_there: {
    status: 409,
    code: "already_there",
    message: "This email is already on the team",
  },
  last_owner: {
    status: 409,
    code: "last_owner",
    message: "The team always has an owner. Make someone else an owner first",
  },
  not_invited: {
    status: 409,
    code: "not_invited",
    message: "This person isn't waiting for an invitation",
  },
  // An order's stages (feature 005 phase 2, contracts/admin-api.md "Stages").
  moved_meanwhile: {
    status: 409,
    code: "moved_meanwhile",
    message: "This order has moved since you opened it",
  },
  not_a_move: { status: 409, code: "not_a_move", message: "This order can't go there from here" },
  cancel_request_waiting: {
    status: 409,
    code: "cancel_request_waiting",
    message: "The customer asked to cancel this order. Answer that first",
  },
  payment_waiting: {
    status: 409,
    code: "payment_waiting",
    message: "A payment you asked for is not paid yet",
  },
  // Delivery days (feature 005 phase 3, contracts/admin-api.md "Deliveries").
  closed_order: {
    status: 409,
    code: "closed_order",
    message: "This order is already delivered or cancelled",
  },
  past_day: {
    status: 400,
    code: "past_day",
    message: "This day has passed. Pick today or a later one",
  },
  // Returns (feature 005 phase 6, contracts/store-api.md "Orders" and contracts/admin-api.md "Returns").
  not_returnable: {
    status: 409,
    code: "not_returnable",
    message: "These pieces can't be returned like this",
  },
  refund_changed: {
    status: 409,
    code: "refund_changed",
    message: "What comes back for these pieces has changed",
  },
  no_return: { status: 404, code: "not_found", message: "This return was not found" },
  return_answered: {
    status: 409,
    code: "answered",
    message: "This return was already answered. Reload the page to see it as it is",
  },
  return_not_accepted: {
    status: 409,
    code: "not_accepted",
    message: "Only an accepted return can be received. Reload the page to see it as it is",
  },
  return_not_received: {
    status: 409,
    code: "not_received",
    message: "Only a return whose pieces are back can be refunded. Reload the page to see it",
  },
  return_too_much: {
    status: 409,
    code: "too_much",
    message: "This is more than the order costs now",
  },
  no_person: { status: 404, code: "not_found", message: "This person was not found" },
  // Signing in (research R3).
  sign_in_paused: {
    status: 429,
    code: "paused",
    message:
      "Too many wrong passwords. Try again in 15 minutes, or choose a new password with “Reset”",
  },
  no_invitation: {
    status: 400,
    code: "no_invitation",
    message: "No invitation is waiting for this email. Ask the owner for one",
  },
  invited_email: {
    status: 400,
    code: "email",
    message: "Accept the invitation with the email it was sent to",
  },
  // The homepage's content (feature 005, contracts/admin-api.md "Homepage content"). The route
  // names each thing in its own message.
  no_part: { status: 404, code: "not_found", message: "The homepage has no such part" },
  // What an order was placed under (feature 006, contracts/pages.md).
  no_wording: { status: 404, code: "not_found", message: "No order was placed under these words" },
  content_missing: { status: 400, code: "invalid", message: "Something is missing or wrong" },
  no_such_page: { status: 400, code: "no_such_page", message: "A link doesn't open on the site" },
  delivery_changed: {
    status: 409,
    code: "changed_meanwhile",
    message:
      "Someone else changed the delivery while you had it open. Here it is as it is now: change it again if you still need to",
  },
  changed_meanwhile: {
    status: 409,
    code: "changed_meanwhile",
    message: "Someone else saved this while you had it open",
  },
  not_a_photo: {
    status: 400,
    code: "not_a_photo",
    message: "This file isn't a photo the site can show. Choose a JPEG, PNG or WebP",
  },
  too_heavy: {
    status: 400,
    code: "too_heavy",
    message: "This photo is over 10 MB. Save a lighter copy of it and choose that",
  },
  too_small: { status: 400, code: "too_small", message: "This photo is too small for its place" },
  // Consultations (feature 005 phase 4, contracts/store-api.md and contracts/admin-api.md
  // "Consultations").
  time_full: { status: 409, code: "full", message: "No place is left at this time. Pick another" },
  not_offered: {
    status: 400,
    code: "not_offered",
    message: "Consultations are not offered at this day and time",
  },
  too_many_bookings: {
    status: 429,
    code: "too_many",
    message: "Too many bookings from here; please try again later",
  },
  bad_mobile: {
    status: 400,
    code: "mobile",
    message: "This is not a mobile number. One from abroad starts with + and the country code",
  },
  not_waiting: {
    status: 409,
    code: "not_waiting",
    message: "This consultation is no longer waiting. Reload the page to see it as it is",
  },
  not_confirmed: {
    status: 409,
    code: "not_confirmed",
    message: "Only a confirmed consultation can be marked as done",
  },
  closed_consultation: {
    status: 409,
    code: "closed",
    message: "This consultation is already done or cancelled",
  },
  no_consultation: { status: 404, code: "not_found", message: "This consultation was not found" },
} as const;

export type Refusal = keyof typeof REFUSALS;

/** Answers a refusal, with what the storefront needs to show it: nothing was changed. */
export function refuse(res: MedusaResponse, refusal: Refusal, extra: object = {}): void {
  const { status, code, message } = REFUSALS[refusal];
  res.status(status).json({ code, message, ...extra });
}

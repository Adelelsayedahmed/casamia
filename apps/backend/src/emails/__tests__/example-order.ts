// The order most email tests show: pricing example 1, the Nile sofa to Alexandria, EGP 69,500
// with VAT 8,535 (contracts/pricing.md), and how a test reads an email's words.
import type { OrderView, OrderViewLine } from "../../lib/order-view";

export const sofa: OrderViewLine = {
  id: "ordli_nile",
  productId: "prod_nile",
  handle: "nile-sofa",
  title: "Nile sofa",
  thumbnail: "http://localhost:9000/static/nile.jpg",
  options: [
    { name: "Size", value: "220 cm" },
    { name: "Fabric", value: "Linen" },
  ],
  customSize: null,
  quantity: 1,
  unitPrice: 68_000,
  lineTotal: 68_000,
  madeToOrder: true,
  leadTimeWeeks: 6,
  review: null,
};

export const example1: OrderView = {
  number: 1042,
  placedAt: "2026-12-22T10:00:00.000Z",
  locale: "en",
  status: "placed",
  statusAt: null,
  steps: [
    { key: "placed", state: "now", on: "2026-12-22T10:00:00.000Z" },
    { key: "in_production", state: "next", on: null },
    { key: "ready", state: "next", on: null },
    { key: "delivered", state: "next", on: null },
  ],
  together: null,
  delivery: null,
  cancelRequest: null,
  lines: [sofa],
  contact: { name: "Mona Hassan", mobile: "+201012345678", email: "mona@example.com" },
  address: {
    governorate: "eg-alx",
    city: "Smouha",
    street: "Fawzy Moaz Street",
    building: "12",
    floor: "4",
    apartment: "8",
    landmark: "Opposite Smouha Club",
  },
  pieces: 68_000,
  coupon: null,
  deliveryFee: 1_500,
  deliveryWaived: false,
  total: 69_500,
  vat: 8_535,
  payment: {
    method: "cash_on_delivery",
    payments: [],
    paid: 0,
    stillToPay: 69_500,
    refunds: [],
    refunded: 0,
    kept: null,
    request: null,
  },
  returns: { offer: null, requests: [] },
};

/** Delivered on 2 February 2027 at 00:30 in Egypt (22:30 the day before in UTC), and paid. */
export const delivered: OrderView = {
  ...example1,
  status: "delivered",
  statusAt: "2027-02-01T22:30:00.000Z",
  payment: {
    method: "cash_on_delivery",
    payments: [
      {
        way: "cash_on_delivery",
        online: null,
        amount: 69_500,
        paidOn: "2027-02-01T22:30:00.000Z",
        removed: false,
      },
    ],
    paid: 69_500,
    stillToPay: 0,
    refunds: [],
    refunded: 0,
    kept: null,
    request: null,
  },
};

/** Paid online by card on Paymob's page (feature 004), nothing left to pay. */
export const paidOnline: OrderView = {
  ...example1,
  payment: {
    method: "online",
    payments: [
      {
        way: "online",
        online: { method: "card", cardLast4: "4242" },
        amount: 69_500,
        paidOn: "2027-01-10T08:04:00.000Z",
        removed: false,
      },
    ],
    paid: 69_500,
    stillToPay: 0,
    refunds: [],
    refunded: 0,
    kept: null,
    request: null,
  },
};

/** An email's HTML as words: no tags, React's comment markers gone, spaces made one. */
export const wordsOf = (html: string) =>
  html
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");

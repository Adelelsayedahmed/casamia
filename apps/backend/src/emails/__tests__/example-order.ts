// The order most email tests show: pricing example 1, the Nile sofa to Alexandria, EGP 69,500
// with VAT 8,535 (contracts/pricing.md), and how a test reads an email's words.
import type { OrderView, OrderViewLine } from "../../lib/order-view";

export const sofa: OrderViewLine = {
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
  leadTimeWeeks: 6,
  review: null,
};

export const example1: OrderView = {
  number: 1042,
  placedAt: "2026-12-22T10:00:00.000Z",
  locale: "en",
  status: "placed",
  statusAt: null,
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
  payment: { method: "cash_on_delivery", paid: false, toPay: 69_500 },
};

/** Delivered on 2 February 2027 at 00:30 in Egypt (22:30 the day before in UTC), and paid. */
export const delivered: OrderView = {
  ...example1,
  status: "delivered",
  statusAt: "2027-02-01T22:30:00.000Z",
  payment: { method: "cash_on_delivery", paid: true, toPay: 0 },
};

/** An email's HTML as words: no tags, React's comment markers gone, spaces made one. */
export const wordsOf = (html: string) =>
  html
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");

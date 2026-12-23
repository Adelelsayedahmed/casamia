// The checkout's contact and address as the page sends them (feature 003, FR-009, FR-010, research
// R6), and the browser's own check of them before "Place order" asks the shop, which checks them
// again. The mobile is sent in E.164 ("+201012345678"), or "" while it is not a number.
import { z } from "zod";

export const DETAIL_FIELDS = [
  "name",
  "mobile",
  "email",
  "governorate",
  "city",
  "street",
  "building",
  "floor",
  "apartment",
  "landmark",
] as const;

export type DetailField = (typeof DETAIL_FIELDS)[number];
export type Details = Record<DetailField, string>;

/** Each part: text of up to 300 characters (the backend keeps up to 100, and says so). */
export const detailsSchema = z.object(
  Object.fromEntries(DETAIL_FIELDS.map((field) => [field, z.string().max(300)])) as Record<
    DetailField,
    z.ZodString
  >,
);

export const EMPTY_DETAILS: Details = Object.fromEntries(
  DETAIL_FIELDS.map((field) => [field, ""]),
) as Details;

const MOST = 100;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** An email the shop's cart takes: the backend's own pattern, and Medusa's stricter one. */
export const isOrderEmail = (text: string): boolean =>
  text.length <= 254 && EMAIL.test(text) && z.email().safeParse(text).success;

/**
 * The fields to fix, in the page's order, as the backend checks them: a name of 2 characters or
 * more, a mobile, an email, a governorate, then the city, street and building; the optional parts
 * up to 100 characters. The mobile is right when the page could make it E.164.
 */
export function wrongDetails(details: Details): DetailField[] {
  const wrong = new Set<DetailField>(wrongAddress(details));
  if (!isOrderEmail(details.email.trim())) wrong.add("email");
  return DETAIL_FIELDS.filter((field) => wrong.has(field));
}

/** A saved address's parts: the checkout's without the email (FR-035). */
export type AddressParts = Omit<Details, "email">;

/** The address's fields to fix, in the page's order, as `wrongDetails` checks them. */
export function wrongAddress(address: AddressParts): Exclude<DetailField, "email">[] {
  type Part = Exclude<DetailField, "email">;
  const text = (field: Part) => address[field].trim();
  const fits = (field: Part, least: number) =>
    text(field).length >= least && text(field).length <= MOST;
  const right: Record<Part, boolean> = {
    name: fits("name", 2),
    mobile: address.mobile !== "",
    governorate: address.governorate !== "",
    city: fits("city", 1),
    street: fits("street", 1),
    building: fits("building", 1),
    floor: fits("floor", 0),
    apartment: fits("apartment", 0),
    landmark: fits("landmark", 0),
  };
  return DETAIL_FIELDS.filter((field): field is Part => field !== "email" && !right[field]);
}

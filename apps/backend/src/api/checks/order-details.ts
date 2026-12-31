import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { toE164 } from "@casamia/phone";
import { refuse } from "../../lib/bag-answers";
import { type DetailField, type SavedAddress, wrongDetails } from "../../lib/checkout-details";
import { readOrder } from "../../lib/order-view";
import { unkeepable } from "../../lib/typed-text";
import { governorateNamed, provinceCode } from "../../scripts/seed-data/governorates";

/** Each detail in the words of Medusa's form, which the team sees when it is refused. */
const WORDS: Record<DetailField, string> = {
  name: "the first name",
  mobile: "the phone, a mobile number",
  email: "the email",
  governorate: "the state, a governorate's name such as Giza",
  city: "the city",
  street: "the address",
  building: "the building",
  floor: "the floor",
  apartment: "the apartment",
  landmark: "the landmark",
};

/** Medusa's form names its second box "Apartment, suite, etc.". */
type Typed = SavedAddress & { address_2?: string | null };

interface Changed {
  email?: string;
  shipping_address?: Typed;
}

/**
 * The address as checkout would have kept it: one name, a full mobile, the governorate's code, and the
 * apartment where ours is.
 */
async function asKept(address: Typed): Promise<Typed> {
  const typed = address.province ?? "";
  const governorate = governorateNamed(typed);
  const apartment = (address.address_2 ?? "").trim();
  return {
    ...address,
    first_name: `${address.first_name ?? ""} ${address.last_name ?? ""}`.trim(),
    last_name: "",
    phone: (await toE164(address.phone ?? "")) ?? address.phone,
    province: governorate === undefined ? typed : provinceCode(governorate.isoCode),
    address_2: "",
    ...(apartment === "" ? {} : { metadata: { ...address.metadata, apartment } }),
  };
}

/** What of the details was sent, so that nobody is stopped by what they can't change there. */
function wasSent({ email, shipping_address }: Changed): (field: DetailField) => boolean {
  return (field) => {
    if (field === "email") return email !== undefined;
    if (shipping_address === undefined) return false;
    // Medusa's form has no box for it, and an order made from a draft may have none.
    return field !== "building" || (shipping_address.metadata ?? null) !== null;
  };
}

/**
 * An order's email, name, mobile and address as the team changes them on Medusa's order page (feature
 * 005, T132): kept only as checkout keeps them, or the order's page, panel and emails would fail from
 * then on. Its form has a plain box for the governorate, taken by its name in either language; one for a
 * last name, kept with the first as the shop has one name; and one for the apartment, empty until it is
 * to change. Medusa's own check of the request runs first, so this reads and changes what it checked
 * (`validatedBody`).
 */
export async function orderDetails(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const body = req.validatedBody as Changed;
  const order = await readOrder(req.scope, req.params.id as string);
  // Medusa answers for an order that is not there.
  if (order === null) {
    next();
    return;
  }
  const sent = wasSent(body);
  if (body.shipping_address !== undefined) {
    body.shipping_address = await asKept({ ...order.shipping_address, ...body.shipping_address });
  }
  const address = body.shipping_address ?? order.shipping_address;
  const wrong = (await wrongDetails(body.email ?? order.email, address)).filter(sent);
  if (wrong.length > 0) {
    const message = `Not saved. Check ${wrong.map((field) => WORDS[field]).join("; ")}.`;
    refuse(res, "details", { message, fields: wrong });
    return;
  }
  // The rest of what it sends: a company, a postal code, notes of the Owner's own.
  if (unkeepable(body)) {
    const message = "Not saved. A text has a character that can't be kept: type it again.";
    refuse(res, "details", { message, fields: [] });
    return;
  }
  next();
}

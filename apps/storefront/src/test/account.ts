// An account's backend answers (contracts/store-api.md "Accounts"), for their tests: Mona's token,
// her saved addresses and wishlist.
import type { AddressInputWithDefault, SavedAddress, SavedPiece } from "@/lib/account/schema";

/** A token as Medusa signs one, carrying `actor_id` ("" before the account is made). */
export const testToken = (actorId = "cus_mona") =>
  `h.${Buffer.from(JSON.stringify({ actor_id: actorId })).toString("base64url")}.s`;

/** Mona's address in Alexandria, as the pages have it. */
export function testAddress(changes: Partial<SavedAddress> = {}): SavedAddress {
  return {
    id: "cuaddr_alx",
    name: "Mona Hassan",
    mobile: "+201012345678",
    governorate: "eg-alx",
    city: "Smouha",
    street: "Fawzy Moaz Street",
    building: "12",
    floor: "4",
    apartment: "8",
    landmark: "",
    isDefault: true,
    ...changes,
  };
}

/** An address as the pages send it: its parts and whether it is the default, without its id. */
export function addressInput(changes: Partial<SavedAddress> = {}): AddressInputWithDefault {
  const address = testAddress(changes);
  return {
    name: address.name,
    mobile: address.mobile,
    governorate: address.governorate,
    city: address.city,
    street: address.street,
    building: address.building,
    floor: address.floor,
    apartment: address.apartment,
    landmark: address.landmark,
    isDefault: address.isDefault,
  };
}

/** An address as Medusa answers it (data-model.md D17). */
export function medusaAddress(address: SavedAddress = testAddress()) {
  return {
    id: address.id,
    first_name: address.name,
    last_name: "",
    phone: address.mobile,
    country_code: "eg",
    province: address.governorate,
    city: address.city,
    address_1: address.street,
    is_default_shipping: address.isDefault,
    metadata: {
      building: address.building,
      floor: address.floor,
      apartment: address.apartment,
      landmark: address.landmark,
    },
  };
}

/** A saved piece at today's price. */
export function testPiece(changes: Partial<SavedPiece> = {}): SavedPiece {
  return {
    productId: "prod_sofa",
    handle: "nile-sofa",
    title: "Nile sofa",
    thumbnail: "https://files.example.test/nile.jpg",
    price: 68_000,
    regularPrice: 68_000,
    ...changes,
  };
}

import { describe, expect, it } from "@jest/globals";
import { addressView, type SavedAddress, wrongDetails } from "../checkout-details";

// T039, data-model.md "Validation rules" and D17: the checkout's contact and address, checked again
// by the backend before an order is placed (FR-009, FR-010).
const MONA: SavedAddress = {
  first_name: "Mona Hassan",
  last_name: "",
  phone: "+201012345678",
  country_code: "eg",
  province: "eg-alx",
  city: "Smouha",
  address_1: "Fawzy Moaz Street",
  metadata: { building: "12", floor: "4", apartment: "8", landmark: "Opposite Smouha Club" },
};
const EMAIL = "mona@example.com";
const meta = (changes: Record<string, unknown>) => ({ ...MONA.metadata, ...changes });

describe("wrongDetails", () => {
  it("finds nothing wrong in Mona's details", async () => {
    expect(await wrongDetails(EMAIL, MONA)).toEqual([]);
  });

  it("names every required field when nothing is saved, in the page's order", async () => {
    expect(await wrongDetails(null, null)).toEqual([
      "name",
      "mobile",
      "email",
      "governorate",
      "city",
      "street",
      "building",
    ]);
    expect(await wrongDetails("", { metadata: null })).toEqual([
      "name",
      "mobile",
      "email",
      "governorate",
      "city",
      "street",
      "building",
    ]);
  });

  it.each([
    ["a name of 2 to 100 letters", { first_name: "Mo" }, []],
    ["the longest name", { first_name: "x".repeat(100) }, []],
    ["a name of one letter", { first_name: " M " }, ["name"]],
    ["a name too long", { first_name: "x".repeat(101) }, ["name"]],
    ["a mobile from the UAE", { phone: "+971501234567" }, []],
    ["a mobile not in E.164", { phone: "01012345678" }, ["mobile"]],
    ["a wrong mobile", { phone: "+20123" }, ["mobile"]],
    ["each of the 27 governorates", { province: "eg-lx" }, []],
    ["an unknown governorate", { province: "eg-xx" }, ["governorate"]],
    ["no governorate", { province: null }, ["governorate"]],
    ["a governorate in capitals", { province: "EG-ALX" }, ["governorate"]],
    ["an address outside Egypt", { country_code: "ae" }, ["governorate"]],
    ["an empty city", { city: " " }, ["city"]],
    ["a street too long", { address_1: "x".repeat(101) }, ["street"]],
    ["the longest street", { address_1: "x".repeat(100) }, []],
    ["no building", { metadata: meta({ building: "" }) }, ["building"]],
    ["a building that is not text", { metadata: meta({ building: 12 }) }, ["building"]],
    [
      "no floor, apartment or landmark",
      { metadata: meta({ floor: "", apartment: null, landmark: undefined }) },
      [],
    ],
    ["a floor too long", { metadata: meta({ floor: "x".repeat(101) }) }, ["floor"]],
    ["an apartment that is not text", { metadata: meta({ apartment: 8 }) }, ["apartment"]],
    ["the longest landmark", { metadata: meta({ landmark: "x".repeat(100) }) }, []],
    ["a landmark too long", { metadata: meta({ landmark: "x".repeat(101) }) }, ["landmark"]],
    // The database can't keep NUL; the others would be there without anyone seeing them.
    ["a NUL in the name", { first_name: "Mona\u0000 Hassan" }, ["name"]],
    ["a control character in the city", { city: "Smo\u001buha" }, ["city"]],
    ["a pasted tab in the street", { address_1: "Fawzy\tMoaz" }, []],
    ["a street no one can see", { address_1: "\u200b\u200f" }, ["street"]],
    ["a name no one can see", { first_name: "\u200b\u2060\u3164" }, ["name"]],
    ["a building no one can see", { metadata: meta({ building: "\u200b" }) }, ["building"]],
    ["a NUL in the landmark", { metadata: meta({ landmark: "Club\u0000" }) }, ["landmark"]],
    ["a name joined by a half-space", { first_name: "مه\u200cرداد" }, []],
  ])("with %s, names %j", async (_, changes, fields) => {
    expect(await wrongDetails(EMAIL, { ...MONA, ...changes })).toEqual(fields);
  });

  it.each([
    ["mona@example.com", []],
    ["mona.hassan+orders@mail.example.eg", []],
    [`${"m".repeat(242)}@example.com`, []],
    [`${"m".repeat(243)}@example.com`, ["email"]],
    ["mona.example.com", ["email"]],
    ["mona@example", ["email"]],
    ["mona @example.com", ["email"]],
    ["@example.com", ["email"]],
    ["", ["email"]],
  ])("an email %j: %j", async (email, fields) => {
    expect(await wrongDetails(email, MONA)).toEqual(fields);
  });
});

describe("addressView", () => {
  it("answers the address's parts (contracts/store-api.md `Address`)", () => {
    expect(addressView(MONA)).toEqual({
      governorate: "eg-alx",
      city: "Smouha",
      street: "Fawzy Moaz Street",
      building: "12",
      floor: "4",
      apartment: "8",
      landmark: "Opposite Smouha Club",
    });
  });

  it("answers empty optional parts as null, and missing parts as empty text", () => {
    expect(addressView({ province: "eg-gz", metadata: { floor: "", apartment: 3 } })).toEqual({
      governorate: "eg-gz",
      city: "",
      street: "",
      building: "",
      floor: null,
      apartment: null,
      landmark: null,
    });
    expect(addressView({ metadata: null })).toMatchObject({ governorate: "", building: "" });
  });

  it("answers null without an address", () => {
    expect(addressView(null)).toBeNull();
  });
});

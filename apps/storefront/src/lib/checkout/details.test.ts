import { describe, expect, it } from "vitest";
import { type Details, EMPTY_DETAILS, isOrderEmail, wrongDetails } from "./details";

// T046, FR-009, FR-013: the browser's check of the details, as the backend checks them again.
const mona: Details = {
  name: "Mona Hassan",
  mobile: "+201012345678",
  email: "mona@example.com",
  governorate: "eg-alx",
  city: "Smouha",
  street: "Fawzy Moaz Street",
  building: "12",
  floor: "",
  apartment: "",
  landmark: "",
};

describe("wrongDetails", () => {
  it("finds nothing to fix in complete details, the optional parts left empty", () => {
    expect(wrongDetails(mona)).toEqual([]);
  });

  it("names every required part left empty, in the page's order", () => {
    expect(wrongDetails(EMPTY_DETAILS)).toEqual([
      "name",
      "mobile",
      "email",
      "governorate",
      "city",
      "street",
      "building",
    ]);
  });

  it("wants a name of two characters or more, and parts of 100 at most", () => {
    const long = "x".repeat(101);
    expect(wrongDetails({ ...mona, name: " M " })).toEqual(["name"]);
    expect(
      wrongDetails({
        ...mona,
        city: long,
        floor: long,
        apartment: "x".repeat(100),
        landmark: long,
      }),
    ).toEqual(["city", "floor", "landmark"]);
  });
});

describe("isOrderEmail", () => {
  it.each(["mona@example.com", "m.hassan+orders@mail.example.eg"])("takes %s", (email) => {
    expect(isOrderEmail(email)).toBe(true);
  });

  it.each([
    "mona",
    "mona@example",
    "mona @example.com",
    "a..b@example.com",
    `${"m".repeat(250)}@e.co`,
  ])("refuses %s", (email) => {
    expect(isOrderEmail(email)).toBe(false);
  });
});

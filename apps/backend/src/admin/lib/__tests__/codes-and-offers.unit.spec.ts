import { describe, expect, it } from "@jest/globals";
import {
  codeBody,
  codeDraftOf,
  type CodeRow,
  conditionsText,
  datesText,
  dayText,
  endsText,
  minimumText,
  offerBody,
  offerDraftOf,
  type OfferRow,
  ordersText,
  takesOff,
  toggled,
  usesText,
} from "../codes-and-offers";

// What the "Codes and offers" page's rows say, and what its forms send (contracts/admin-api.md).
const CODE: CodeRow = {
  id: "promo_1",
  code: "SHOWROOM10",
  kind: "percent",
  value: 10,
  endsOn: "2027-01-31",
  minOrder: null,
  limit: null,
  used: 0,
  status: "active",
};

const OFFER: OfferRow = {
  id: "promo_2",
  name: "Mattresses and Textiles from 20,000",
  code: null,
  minOrder: 20_000,
  governorates: ["eg-alx"],
  startsOn: "2027-01-01",
  endsOn: "2027-01-31",
  categoryIds: ["pcat_mattresses", "pcat_textiles"],
  collectionIds: ["pcol_nile"],
  groupsDeleted: false,
  used: 3,
  status: "active",
};

const NAMES = {
  categories: [
    { id: "pcat_mattresses", name: "Mattresses" },
    { id: "pcat_textiles", name: "Textiles" },
  ],
  collections: [{ id: "pcol_nile", name: "Nile" }],
  governorates: [{ id: "eg-alx", name: "Alexandria" }],
};

describe("a row's words", () => {
  it("a code takes off a percentage or pounds", () => {
    expect(takesOff(CODE)).toBe("10%");
    expect(takesOff({ kind: "amount", value: 1_500 })).toBe("EGP 1,500");
  });

  it("days, ends, minimums and uses", () => {
    expect(dayText("2027-01-31")).toBe("31 Jan 2027");
    expect(endsText(null)).toBe("No end");
    expect(endsText("2027-01-31")).toBe("31 Jan 2027");
    expect(minimumText(null)).toBe("None");
    expect(minimumText(0)).toBe("None");
    expect(minimumText(50_000)).toBe("EGP 50,000");
    expect(usesText({ used: 14, limit: 20 })).toBe("14 of 20");
    expect(usesText({ used: 1_204, limit: null })).toBe("1,204");
    expect(usesText({ used: 3 })).toBe("3");
    expect(ordersText(1)).toBe("1 order");
    expect(ordersText(14)).toBe("14 orders");
  });

  it("an offer's conditions in a line, or any order", () => {
    expect(conditionsText(OFFER, NAMES)).toBe(
      "From EGP 20,000 · Only Mattresses, Textiles, Nile · Alexandria",
    );
    const none = { ...OFFER, minOrder: null, governorates: [], categoryIds: [], collectionIds: [] };
    expect(conditionsText(none, NAMES)).toBe("Any order");
    // A name the page has not got shows its id.
    expect(conditionsText({ ...none, categoryIds: ["pcat_gone"] }, NAMES)).toBe("Only pcat_gone");
  });

  // Review of PR #34, finding 9: not "Any order" once all its categories and collections are gone.
  it("an offer whose categories and collections were all deleted fits no order", () => {
    const gone = { ...OFFER, categoryIds: [], collectionIds: [], groupsDeleted: true };
    expect(conditionsText(gone, NAMES)).toBe(
      "From EGP 20,000 · Its categories and collections were deleted: it fits no order · Alexandria",
    );
  });

  it("an offer's dates", () => {
    expect(datesText(OFFER)).toBe("1 Jan 2027 to 31 Jan 2027");
    expect(datesText({ startsOn: null, endsOn: null })).toBe("Always");
    expect(datesText({ startsOn: null, endsOn: "2027-01-31" })).toBe("Until 31 Jan 2027");
    expect(datesText({ startsOn: "2027-01-01", endsOn: null })).toBe("From 1 Jan 2027");
  });
});

describe("the forms", () => {
  it("a new code starts empty, as a percentage", () => {
    expect(codeDraftOf(null)).toEqual({
      row: null,
      code: "",
      kind: "percent",
      value: "",
      endsOn: "",
      minOrder: "",
      limit: "",
    });
  });

  it("sends a code's every field, empty ones as none", () => {
    const draft = { ...codeDraftOf(CODE), code: " showroom15 ", endsOn: "", limit: "5" };
    expect(codeBody(draft)).toEqual({
      code: "showroom15",
      kind: "percent",
      value: 10,
      endsOn: null,
      minOrder: null,
      limit: 5,
    });
  });

  it("sends only what a used code can still change", () => {
    const used = codeDraftOf({ ...CODE, used: 14, minOrder: 10_000, limit: 20 });
    expect(codeBody(used)).toEqual({ endsOn: "2027-01-31", minOrder: 10_000, limit: 20 });
  });

  it("an offer as typed and as sent", () => {
    const draft = offerDraftOf(OFFER);
    expect(draft).toMatchObject({ code: "", minOrder: "20000", startsOn: "2027-01-01" });
    expect(offerBody({ ...draft, name: " Beds ", code: " beds ", endsOn: "" })).toEqual({
      name: "Beds",
      code: "beds",
      minOrder: 20_000,
      categoryIds: ["pcat_mattresses", "pcat_textiles"],
      collectionIds: ["pcol_nile"],
      governorates: ["eg-alx"],
      startsOn: "2027-01-01",
      endsOn: null,
    });
    expect(offerBody(offerDraftOf(null))).toEqual({
      name: "",
      code: null,
      minOrder: null,
      categoryIds: [],
      collectionIds: [],
      governorates: [],
      startsOn: null,
      endsOn: null,
    });
  });

  it("an offer whose groups were deleted keeps them unless new ones are ticked", () => {
    const gone = { ...OFFER, categoryIds: [], collectionIds: [], groupsDeleted: true };
    const body = offerBody({ ...offerDraftOf(gone), name: "Beds" });
    expect(body).not.toHaveProperty("categoryIds");
    expect(body).not.toHaveProperty("collectionIds");
    expect(body).toMatchObject({ name: "Beds", governorates: ["eg-alx"] });
    expect(offerBody({ ...offerDraftOf(gone), categoryIds: ["pcat_textiles"] })).toMatchObject({
      categoryIds: ["pcat_textiles"],
      collectionIds: [],
    });
  });

  it("ticks add and take out", () => {
    expect(toggled(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggled(["a", "b"], "a", false)).toEqual(["b"]);
  });
});

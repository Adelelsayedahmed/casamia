import { describe, expect, it } from "@jest/globals";
import { PlanDelivery } from "../../api/admin/orders/[id]/delivery/validators";
import {
  type DeliveryPlan,
  isNewSlot,
  lastDay,
  planOf,
  recordOf,
  slotOf,
  slotText,
} from "../delivery-plan";
import { egyptDay } from "../egypt-days";

// T052, US2, data-model.md D37 "Validation rules" (approved by Adel, 26 Dec 2026), FR-008: a delivery
// day with hours if any, who brings it, a note for the driver, and a courier's name and link. And
// which changes the customer is told of (FR-012).
const wednesday: DeliveryPlan = {
  ...{ day: "2027-01-06", from: "10:00", to: "14:00", carrier: "casamia" },
  ...{ note: "Third floor, no lift", courierName: null, courierLink: null },
};
const noPlan = {
  ...{ delivery_day: null, delivery_from: null, delivery_to: null, carrier: null },
  ...{ delivery_note: null, courier_name: null, courier_link: null },
};

describe("the plan and its row", () => {
  it("goes into the order's row and comes back as it was", () => {
    expect(recordOf(wednesday)).toEqual({
      delivery_day: "2027-01-06",
      delivery_from: "10:00",
      delivery_to: "14:00",
      carrier: "casamia",
      delivery_note: "Third floor, no lift",
      courier_name: null,
      courier_link: null,
    });
    expect(planOf(recordOf(wednesday))).toEqual(wednesday);
  });

  it("is none without a day, or without a row", () => {
    expect(recordOf(null)).toEqual(noPlan);
    expect([planOf(noPlan), planOf(null), planOf(undefined)]).toEqual([null, null, null]);
  });
});

describe("the day and hours in the history", () => {
  it.each([
    ["2027-01-06 10:00-14:00", { day: "2027-01-06", from: "10:00", to: "14:00" }],
    ["2027-01-06", { day: "2027-01-06", from: null, to: null }],
  ])("%s", (text, slot) => {
    expect(slotText(slot)).toBe(text);
    expect(slotOf(text)).toEqual(slot);
  });

  it("is none when the day was removed", () => {
    expect(slotOf(null)).toBeNull();
  });
});

describe("what the customer is told of (FR-012)", () => {
  it.each([
    ["a first day", null, wednesday, true],
    ["another day", wednesday, { ...wednesday, day: "2027-01-07" }, true],
    ["another hour", wednesday, { ...wednesday, to: "15:00" }, true],
    ["no more hours", wednesday, { ...wednesday, from: null, to: null }, true],
    ["another note", wednesday, { ...wednesday, note: null }, false],
    ["someone else bringing it", wednesday, { ...wednesday, carrier: "freight" as const }, false],
    ["the same again", wednesday, { ...wednesday }, false],
    ["the day removed", wednesday, null, true],
    ["nothing", null, null, false],
  ])("%s: %#", (_, before, after, told) => {
    expect(isNewSlot(before, after)).toBe(told);
  });
});

describe("what the team may send", () => {
  /** Sent by a panel that showed no day, unless `body` says otherwise. */
  const read = (body: object) => {
    const answer = PlanDelivery.safeParse({ seen: null, ...body });
    if (!answer.success) return null;
    const { seen, ...plan } = answer.data;
    expect(seen).toEqual("seen" in body ? body.seen : null);
    return plan;
  };
  const day = "2027-01-06";
  const empty = {
    ...{ from: null, to: null, carrier: null, note: null },
    ...{ courierName: null, courierLink: null },
  };

  it("takes a day alone, with the rest empty", () => {
    expect(read({ day })).toEqual({ day, ...empty });
    expect(read({ day, from: "", to: "", note: "  ", courierName: "" })).toEqual({ day, ...empty });
  });

  it("takes everything, its texts trimmed", () => {
    expect(
      read({
        ...{ day, from: "09:30", to: "23:59", carrier: "courier", note: " Ring twice " },
        ...{ courierName: " Bosta ", courierLink: "https://bosta.example/track/7" },
      }),
    ).toEqual({
      ...{ day, from: "09:30", to: "23:59", carrier: "courier", note: "Ring twice" },
      ...{ courierName: "Bosta", courierLink: "https://bosta.example/track/7" },
    });
  });

  it("takes no day, to remove the plan, and then nothing else", () => {
    expect(read({ day: null })).toEqual({ day: null, ...empty });
    for (const extra of [
      { from: "10:00", to: "14:00" },
      { carrier: "casamia" },
      { note: "Third floor" },
    ]) {
      expect(read({ day: null, ...extra })).toBeNull();
    }
  });

  it("takes the plan the panel showed, whole, or none", () => {
    expect(read({ day, seen: wednesday })).toEqual({ day, ...empty });
    for (const seen of [undefined, {}, { day }, { ...wednesday, driver: "Hany" }]) {
      expect(read({ day, seen })).toBeNull();
    }
  });

  it("takes a day up to a year ahead", () => {
    const now = new Date("2026-12-26T22:30:00.000Z");
    // Already the 27th in Egypt.
    expect(lastDay(now)).toBe("2027-12-27");
    const last = lastDay(new Date());
    expect(read({ day: last })).toMatchObject({ day: last });
    expect(read({ day: egyptDay(new Date(Date.now() + 366 * 86_400_000)) })).toBeNull();
  });

  it.each([
    ["no day given", {}],
    ["a day the calendar has not", { day: "2027-02-30" }],
    ["a day in other words", { day: "6 January" }],
    ["one hour of two", { day, from: "10:00" }],
    ["the other of two", { day, to: "14:00" }],
    ["hours the wrong way round", { day, from: "14:00", to: "10:00" }],
    ["the same hour twice", { day, from: "10:00", to: "10:00" }],
    ["an hour the clock has not", { day, from: "10:00", to: "24:00" }],
    ["an hour in other words", { day, from: "10 am", to: "2 pm" }],
    ["someone unknown", { day, carrier: "pigeon" }],
    ["a note of 501 characters", { day, note: "n".repeat(501) }],
    ["a courier's name without a courier", { day, carrier: "freight", courierName: "Bosta" }],
    ["a courier's link without anyone", { day, courierLink: "https://bosta.example" }],
    [
      "a courier's name of 101 characters",
      { day, carrier: "courier", courierName: "b".repeat(101) },
    ],
    ["a link that is not https", { day, carrier: "courier", courierLink: "http://bosta.example" }],
    ["a link that runs a script", { day, carrier: "courier", courierLink: "javascript:alert(1)" }],
    [
      "a link with a password in it",
      { day, carrier: "courier", courierLink: "https://a:b@bosta.example" },
    ],
    ["something else", { day, driver: "Hany" }],
  ])("refuses %s", (_, body) => {
    expect(read(body)).toBeNull();
  });

  it("takes a note and a name of the most characters", () => {
    const most = { note: "n".repeat(500), carrier: "courier", courierName: "b".repeat(100) };
    expect(read({ day, ...most })).toMatchObject(most);
  });
});

import { describe, expect, it } from "vitest";
import { GOVERNORATES, provinceCode } from "../src/governorates";

// data-model.md `Governorates.Validation`, spec FR-022.
const SPEC_ORDER = [
  "Cairo",
  "Giza",
  "Alexandria",
  "Qalyubia",
  "Sharqia",
  "Dakahlia",
  "Gharbia",
  "Monufia",
  "Beheira",
  "Kafr El Sheikh",
  "Damietta",
  "Port Said",
  "Ismailia",
  "Suez",
  "North Sinai",
  "South Sinai",
  "Red Sea",
  "Faiyum",
  "Beni Suef",
  "Minya",
  "Asyut",
  "Sohag",
  "Qena",
  "Luxor",
  "Aswan",
  "New Valley",
  "Matrouh",
];

describe("governorates", () => {
  it("lists exactly 27", () => {
    expect(GOVERNORATES).toHaveLength(27);
  });

  it("uses unique ISO 3166-2:EG codes", () => {
    const codes = GOVERNORATES.map((g) => g.iso);
    expect(new Set(codes).size).toBe(27);
    for (const code of codes) expect(code).toMatch(/^EG-[A-Z]{1,3}$/);
  });

  it("names every governorate in Arabic", () => {
    for (const g of GOVERNORATES) expect(g.ar.trim(), g.iso).not.toBe("");
  });

  it("names them in English exactly as the spec does", () => {
    expect(GOVERNORATES.map((g) => g.en)).toEqual(SPEC_ORDER);
  });

  it("turns an ISO code into the lower-case province code", () => {
    expect(provinceCode("EG-C")).toBe("eg-c");
    expect(provinceCode("EG-ALX")).toBe("eg-alx");
  });
});

import { describe, expect, it } from "@jest/globals";
import { GOVERNORATES, provinceCode } from "../governorates";

// data-model.md "Governorates" (D4): ServiceZone.name, ServiceZone.metadata iso_code / name_ar,
// GeoZone.province_code.
describe("governorates", () => {
  it("lists all 27 governorates of Egypt", () => {
    expect(GOVERNORATES).toHaveLength(27);
  });

  it("uses unique ISO 3166-2:EG codes", () => {
    const codes = GOVERNORATES.map((g) => g.isoCode);
    expect(new Set(codes).size).toBe(27);
    for (const code of codes) expect(code).toMatch(/^EG-[A-Z]{1,3}$/);
  });

  it("has non-empty English and Arabic names, both unique", () => {
    for (const g of GOVERNORATES) {
      expect(g.name.trim()).not.toBe("");
      expect(g.nameAr).toMatch(/[؀-ۿ]/);
    }
    expect(new Set(GOVERNORATES.map((g) => g.name)).size).toBe(27);
    expect(new Set(GOVERNORATES.map((g) => g.nameAr)).size).toBe(27);
  });

  it.each([
    ["EG-C", "Cairo", "القاهرة"],
    ["EG-GZ", "Giza", "الجيزة"],
    ["EG-ALX", "Alexandria", "الإسكندرية"],
    ["EG-SUZ", "Suez", "السويس"],
    ["EG-ASN", "Aswan", "أسوان"],
  ])("includes %s %s %s", (isoCode, name, nameAr) => {
    expect(GOVERNORATES).toContainEqual({ isoCode, name, nameAr });
  });

  it("writes the geo zone province code as the lowercase ISO code", () => {
    expect(provinceCode("EG-C")).toBe("eg-c");
    expect(provinceCode("EG-ALX")).toBe("eg-alx");
  });
});

import { describe, expect, it } from "@jest/globals";
import { governorateNamed, GOVERNORATES, provinceCode } from "../governorates";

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

  // The full table, in ISO code order, so a typo in any code or name fails here.
  it("matches ISO 3166-2:EG with the agreed English and Arabic names", () => {
    const byCode = [...GOVERNORATES].sort((a, b) => a.isoCode.localeCompare(b.isoCode));
    expect(byCode.map((g) => [g.isoCode, g.name, g.nameAr])).toEqual([
      ["EG-ALX", "Alexandria", "الإسكندرية"],
      ["EG-ASN", "Aswan", "أسوان"],
      ["EG-AST", "Asyut", "أسيوط"],
      ["EG-BA", "Red Sea", "البحر الأحمر"],
      ["EG-BH", "Beheira", "البحيرة"],
      ["EG-BNS", "Beni Suef", "بني سويف"],
      ["EG-C", "Cairo", "القاهرة"],
      ["EG-DK", "Dakahlia", "الدقهلية"],
      ["EG-DT", "Damietta", "دمياط"],
      ["EG-FYM", "Faiyum", "الفيوم"],
      ["EG-GH", "Gharbia", "الغربية"],
      ["EG-GZ", "Giza", "الجيزة"],
      ["EG-IS", "Ismailia", "الإسماعيلية"],
      ["EG-JS", "South Sinai", "جنوب سيناء"],
      ["EG-KB", "Qalyubia", "القليوبية"],
      ["EG-KFS", "Kafr El Sheikh", "كفر الشيخ"],
      ["EG-KN", "Qena", "قنا"],
      ["EG-LX", "Luxor", "الأقصر"],
      ["EG-MN", "Minya", "المنيا"],
      ["EG-MNF", "Monufia", "المنوفية"],
      ["EG-MT", "Matrouh", "مطروح"],
      ["EG-PTS", "Port Said", "بورسعيد"],
      ["EG-SHG", "Sohag", "سوهاج"],
      ["EG-SHR", "Sharqia", "الشرقية"],
      ["EG-SIN", "North Sinai", "شمال سيناء"],
      ["EG-SUZ", "Suez", "السويس"],
      ["EG-WAD", "New Valley", "الوادي الجديد"],
    ]);
  });

  it("writes the geo zone province code as the lowercase ISO code", () => {
    expect(provinceCode("EG-C")).toBe("eg-c");
    expect(provinceCode("EG-ALX")).toBe("eg-alx");
  });

  it.each([
    ["Giza", "EG-GZ"],
    ["  port said ", "EG-PTS"],
    [" الجيزة ", "EG-GZ"],
    ["eg-alx", "EG-ALX"],
    ["EG-ALX", "EG-ALX"],
    // As people type them.
    ["الاسكندرية", "EG-ALX"],
    ["اسوان", "EG-ASN"],
    ["الجيزه", "EG-GZ"],
    ["بنى سويف", "EG-BNS"],
    ["Fayoum", "EG-FYM"],
    ["Faiyum", "EG-FYM"],
  ])("finds the one written %j", (typed, isoCode) => {
    expect(governorateNamed(typed)?.isoCode).toBe(isoCode);
  });

  it("still tells all 27 apart by each of their names", () => {
    for (const one of GOVERNORATES) {
      for (const name of [one.name, one.nameAr]) expect(governorateNamed(name)).toBe(one);
    }
  });

  it.each(["", "Gizah", "Egypt", "eg"])("finds none written %j", (typed) => {
    expect(governorateNamed(typed)).toBeUndefined();
  });
});

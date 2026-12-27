// Egypt's 27 governorates (data-model.md "Governorates", D4): ISO 3166-2:EG code, English and
// Arabic name. The seed makes one delivery zone per governorate. Cairo appears here only as
// address data, which is not brand copy (constitution IV).

export interface Governorate {
  /** ISO 3166-2:EG code, e.g. "EG-C" (ServiceZone.metadata.iso_code). */
  isoCode: string;
  /** English name (ServiceZone.name). */
  name: string;
  /** Arabic name (ServiceZone.metadata.name_ar). */
  nameAr: string;
}

const g = (isoCode: string, name: string, nameAr: string): Governorate => ({
  isoCode,
  name,
  nameAr,
});

export const GOVERNORATES: readonly Governorate[] = [
  g("EG-C", "Cairo", "القاهرة"),
  g("EG-GZ", "Giza", "الجيزة"),
  g("EG-ALX", "Alexandria", "الإسكندرية"),
  g("EG-KB", "Qalyubia", "القليوبية"),
  g("EG-SHR", "Sharqia", "الشرقية"),
  g("EG-DK", "Dakahlia", "الدقهلية"),
  g("EG-GH", "Gharbia", "الغربية"),
  g("EG-MNF", "Monufia", "المنوفية"),
  g("EG-BH", "Beheira", "البحيرة"),
  g("EG-KFS", "Kafr El Sheikh", "كفر الشيخ"),
  g("EG-DT", "Damietta", "دمياط"),
  g("EG-PTS", "Port Said", "بورسعيد"),
  g("EG-IS", "Ismailia", "الإسماعيلية"),
  g("EG-SUZ", "Suez", "السويس"),
  g("EG-SIN", "North Sinai", "شمال سيناء"),
  g("EG-JS", "South Sinai", "جنوب سيناء"),
  g("EG-BA", "Red Sea", "البحر الأحمر"),
  g("EG-FYM", "Faiyum", "الفيوم"),
  g("EG-BNS", "Beni Suef", "بني سويف"),
  g("EG-MN", "Minya", "المنيا"),
  g("EG-AST", "Asyut", "أسيوط"),
  g("EG-SHG", "Sohag", "سوهاج"),
  g("EG-KN", "Qena", "قنا"),
  g("EG-LX", "Luxor", "الأقصر"),
  g("EG-ASN", "Aswan", "أسوان"),
  g("EG-WAD", "New Valley", "الوادي الجديد"),
  g("EG-MT", "Matrouh", "مطروح"),
];

/** The geo zone's province code: the ISO code in lower case ("EG-C" → "eg-c"), as Medusa uses. */
export function provinceCode(isoCode: string): string {
  return isoCode.toLowerCase();
}

/** The one someone wrote by its name in either language, or by its province code. */
export function governorateNamed(typed: string): Governorate | undefined {
  const name = typed.trim().toLowerCase();
  return GOVERNORATES.find(
    (one) =>
      one.name.toLowerCase() === name || one.nameAr === name || provinceCode(one.isoCode) === name,
  );
}

/** The one with this province code ("eg-alx"). */
export const governorateOf = (code: string): Governorate | undefined =>
  GOVERNORATES.find(({ isoCode }) => provinceCode(isoCode) === code);

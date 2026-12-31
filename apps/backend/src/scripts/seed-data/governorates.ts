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

/** A name without what people write in more than one way: capitals, and أ/إ/آ, ة and ى. */
const plain = (name: string) =>
  name.trim().toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

/** Names people write that are neither of ours, by the ISO code. */
const ALSO: Partial<Record<string, string>> = { "EG-FYM": "Fayoum" };

/** The one someone wrote by its name in either language, or by its province code. */
export function governorateNamed(typed: string): Governorate | undefined {
  const name = plain(typed);
  return GOVERNORATES.find(({ isoCode, name: english, nameAr }) =>
    [english, nameAr, isoCode, ALSO[isoCode]].some(
      (one) => one !== undefined && plain(one) === name,
    ),
  );
}

/** The one with this province code ("eg-alx"). */
export const governorateOf = (code: string): Governorate | undefined =>
  GOVERNORATES.find(({ isoCode }) => provinceCode(isoCode) === code);

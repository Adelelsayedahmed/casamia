/**
 * Egypt's 27 governorates (data-model.md `Governorates`): ISO 3166-2:EG code, English name and
 * Arabic name (Arabic for Adel's review). The single source for the delivery zones now and the
 * address form later. "Cairo" here is address data, not brand copy (Constitution IV).
 */
export type Governorate = {
  /** ISO 3166-2:EG code, e.g. "EG-C". */
  iso: string;
  en: string;
  ar: string;
};

export const GOVERNORATES: readonly Governorate[] = [
  { iso: "EG-C", en: "Cairo", ar: "القاهرة" },
  { iso: "EG-GZ", en: "Giza", ar: "الجيزة" },
  { iso: "EG-ALX", en: "Alexandria", ar: "الإسكندرية" },
  { iso: "EG-KB", en: "Qalyubia", ar: "القليوبية" },
  { iso: "EG-SHR", en: "Sharqia", ar: "الشرقية" },
  { iso: "EG-DK", en: "Dakahlia", ar: "الدقهلية" },
  { iso: "EG-GH", en: "Gharbia", ar: "الغربية" },
  { iso: "EG-MNF", en: "Monufia", ar: "المنوفية" },
  { iso: "EG-BH", en: "Beheira", ar: "البحيرة" },
  { iso: "EG-KFS", en: "Kafr El Sheikh", ar: "كفر الشيخ" },
  { iso: "EG-DT", en: "Damietta", ar: "دمياط" },
  { iso: "EG-PTS", en: "Port Said", ar: "بورسعيد" },
  { iso: "EG-IS", en: "Ismailia", ar: "الإسماعيلية" },
  { iso: "EG-SUZ", en: "Suez", ar: "السويس" },
  { iso: "EG-SIN", en: "North Sinai", ar: "شمال سيناء" },
  { iso: "EG-JS", en: "South Sinai", ar: "جنوب سيناء" },
  { iso: "EG-BA", en: "Red Sea", ar: "البحر الأحمر" },
  { iso: "EG-FYM", en: "Faiyum", ar: "الفيوم" },
  { iso: "EG-BNS", en: "Beni Suef", ar: "بني سويف" },
  { iso: "EG-MN", en: "Minya", ar: "المنيا" },
  { iso: "EG-AST", en: "Asyut", ar: "أسيوط" },
  { iso: "EG-SHG", en: "Sohag", ar: "سوهاج" },
  { iso: "EG-KN", en: "Qena", ar: "قنا" },
  { iso: "EG-LX", en: "Luxor", ar: "الأقصر" },
  { iso: "EG-ASN", en: "Aswan", ar: "أسوان" },
  { iso: "EG-WAD", en: "New Valley", ar: "الوادي الجديد" },
  { iso: "EG-MT", en: "Matrouh", ar: "مطروح" },
];

/**
 * The province code a delivery zone uses: the ISO code in lower case ("EG-C" → "eg-c"), the form
 * addresses use (data-model.md `Service zone.Fields`).
 */
export function provinceCode(iso: string): string {
  return iso.toLowerCase();
}

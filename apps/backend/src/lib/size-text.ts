// A custom size as the shop writes it (apps/storefront/src/components/bag/lineText.ts): a sofa
// length × depth × height, a mattress (no height) width × length, in cm. The emails and the
// "Casamia order" panel write it the same way.
export interface WrittenSize {
  lengthCm: number;
  widthCm: number;
  heightCm: number | null;
}

/** "242 × 100 × 85" or "160 × 200", without the unit. */
export const sizeText = (size: WrittenSize): string =>
  (size.heightCm === null
    ? [size.widthCm, size.lengthCm]
    : [size.lengthCm, size.widthCm, size.heightCm]
  ).join(" × ");

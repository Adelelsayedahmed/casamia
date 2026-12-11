// The homepage sections a category can be placed in (data-model.md D3: `metadata.home_section`).
// Only the sections Adel kept on 6 Dec 2026 (docs/homepage-design.md "Homepage part 1").
export const homeSections = [
  "rooms",
  "storage",
  "table",
  "textiles_decor",
  "mattress_banner",
] as const;
export type HomeSection = (typeof homeSections)[number];

/** A section key from the admin, or null for an empty or unknown value (D3: unknown is ignored). */
export function toHomeSection(value: unknown): HomeSection | null {
  return homeSections.find((section) => section === value) ?? null;
}

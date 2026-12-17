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

/** Where the homepage can show a collection (D12): the Picked for you section, or a large photo. */
export const collectionSections = ["picked_for_you", "large_photo"] as const;
export type CollectionSection = (typeof collectionSections)[number];

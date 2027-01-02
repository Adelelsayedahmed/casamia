// The shop's photos, as the commands of the opening look at them (feature 006): where they are
// saved, and which came with the examples.
import { PLACEHOLDER_CATEGORIES } from "../../scripts/seed-data/placeholder-catalogue";
import { PLACEHOLDER_LOOKS } from "../../scripts/seed-data/placeholder-looks";
import {
  PLACEHOLDER_COLLECTIONS,
  PLACEHOLDER_FABRICS,
  PLACEHOLDER_PRODUCTS,
} from "../../scripts/seed-data/placeholder-products";

/**
 * Every address a photo is saved with: of a piece, a category, a fabric, a collection or a look, and
 * of the homepage's content.
 */
export const SAVED_PHOTOS = `select url from image where deleted_at is null
  union select thumbnail from product where deleted_at is null and thumbnail is not null
  union select url from category_image where deleted_at is null
  union select (regexp_matches(value::text, '"src": "(http[^"]+)"', 'g'))[1] from site_content`;

/**
 * The addresses these files have once uploaded, as a pattern: Medusa puts the time before a file's
 * name on a developer's computer, and a code of 26 characters after it in the bucket.
 */
const savedAs = (photos: readonly { file: string }[]) =>
  `/(\\d+-)?(${photos.map(({ file }) => file.replace(/\.\w+$/, "")).join("|")})(-\\w{26})?\\.\\w+$`;

const of = (entries: readonly { photo: { file: string } }[]) => entries.map(({ photo }) => photo);
const ofPieces = PLACEHOLDER_PRODUCTS.flatMap(({ photo, more = [] }) => [photo, ...more]);

/** The example photos of each, and all of them. */
export const EXAMPLE_PHOTO = {
  piece: savedAs(ofPieces),
  fabric: savedAs(of(PLACEHOLDER_FABRICS)),
  collection: savedAs(of(PLACEHOLDER_COLLECTIONS)),
  any: savedAs([
    ...ofPieces,
    ...of(PLACEHOLDER_CATEGORIES),
    ...of(PLACEHOLDER_FABRICS),
    ...of(PLACEHOLDER_COLLECTIONS),
    ...of(PLACEHOLDER_LOOKS),
  ]),
};

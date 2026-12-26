// A delivery's address and pieces as the Deliveries page and the printed day write them (feature 005,
// FR-010), and the cash of a day.
import type { Stop } from "../../lib/deliveries";
import { sizeText } from "../../lib/size-text";
import { STAGE_NAMES } from "./order-stage";

/** "Fawzy Moaz Street, building 12, floor 4", "Smouha, Alexandria", "Landmark: …". */
export const addressLines = ({ address: a, governorate }: Stop): string[] => [
  [
    a.street,
    `building ${a.building}`,
    ...(a.floor === null ? [] : [`floor ${a.floor}`]),
    ...(a.apartment === null ? [] : [`apartment ${a.apartment}`]),
  ].join(", "),
  `${a.city}, ${governorate}`,
  ...(a.landmark === null ? [] : [`Landmark: ${a.landmark}`]),
];

/** "2 × Siwa cushion, Olive", "1 × Nile sofa, Linen, custom size 242 × 100 × 85 cm". */
export const pieceLine = ({ name, options, customSize, quantity }: Stop["pieces"][number]) =>
  [
    `${String(quantity)} × ${name}`,
    ...options.map(({ value }) => value),
    ...(customSize === null ? [] : [`custom size ${sizeText(customSize)} cm`]),
  ].join(", ");

export const CANCEL_ASKED = "The customer asked to cancel: answer that first";

/** What keeps it from being delivered as it stands, for the driver's paper. */
export const warnings = ({ stage, cancelAsked }: Pick<Stop, "stage" | "cancelAsked">): string[] => [
  ...(stage === "ready" ? [] : [`Not ready yet: ${STAGE_NAMES[stage].toLowerCase()}`]),
  ...(cancelAsked ? [CANCEL_ASKED] : []),
];

/** The cash to collect on all of them. */
export const cashOf = (stops: Stop[]) => stops.reduce((sum, stop) => sum + stop.toCollect, 0);

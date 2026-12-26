// What a customer picks when they ask to return a piece (feature 005, FR-036), as the backend names it.
// On its own, so that the page doesn't bring the checks of schema.ts with it.
export const RETURN_REASONS = ["changed_mind", "faulty", "wrong_piece"] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export const BACK_BY = ["collected", "showroom"] as const;
export type BackBy = (typeof BACK_BY)[number];

/** The most characters of the explanation. */
export const MOST_EXPLAINED = 1_000;

// What a consultation can be (feature 005, data-model.md D40), for the table, the routes and the
// back office's page, which runs in the browser: nothing of the server is loaded here.

/** Where it is held: the booking drawer's three. */
export const PLACES = ["showroom", "home", "video"] as const;
/** What the visitor is planning: the drawer's three. */
export const PLANS = ["piece", "room", "home"] as const;
/** When one can start, every day (Adel, 13 Dec 2026): 11 am, 1, 3, 5 and 7 pm, Egypt time. */
export const TIMES = ["11:00", "13:00", "15:00", "17:00", "19:00"] as const;
export const STATUSES = ["waiting", "confirmed", "done", "cancelled"] as const;

export type Place = (typeof PLACES)[number];
export type Plan = (typeof PLANS)[number];
export type Time = (typeof TIMES)[number];
export type Status = (typeof STATUSES)[number];

/** The most characters of each text; the database keeps to them too. */
export const MOST = { name: 100, note: 1_000, where: 500, team_note: 1_000 } as const;

/**
 * An event whose emails could not be made, as when the database is away for a moment, comes again:
 * 5 times in about 15 seconds. Medusa's event bus gives an event once unless it is asked for more. An
 * email that was made but not taken by the mail server is sent again later by jobs/resend-failed-emails.ts.
 */
export const TRIES = { attempts: 5, backoff: { type: "exponential", delay: 1_000 } };

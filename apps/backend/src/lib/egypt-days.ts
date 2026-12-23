// Days in Egypt time (feature 003, contracts/admin-api.md "Checks"). A code's end date and an
// offer's dates are days the owner picks in the back office; each starts at midnight in Egypt and
// ends at the next midnight. Egypt is UTC+2, and UTC+3 in summer, whose first midnight is skipped.

const ZONE = "Africa/Cairo";
const HOUR = 3_600_000;

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The day in Egypt, YYYY-MM-DD, at an instant. */
export const egyptDay = (at: Date): string => dayFormat.format(at);

function utcMidnight(day: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const time = match === null ? Number.NaN : Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) {
    throw new RangeError(`Not a day (YYYY-MM-DD): "${day}"`);
  }
  return time;
}

/** Whether a text is a day, YYYY-MM-DD, that the calendar has. */
export function isDay(day: string): boolean {
  try {
    utcMidnight(day);
    return true;
  } catch {
    return false;
  }
}

/**
 * The first moment of a day in Egypt: midnight at UTC+3 when that is already the day there, else
 * midnight at UTC+2 (which, on the day summer time starts, is when 00:00 becomes 01:00).
 */
export function startOfEgyptDay(day: string): Date {
  const midnight = utcMidnight(day);
  const summer = new Date(midnight - 3 * HOUR);
  return egyptDay(summer) === day ? summer : new Date(midnight - 2 * HOUR);
}

/** The end of a day in Egypt: the first moment of the next. */
export function endOfEgyptDay(day: string): Date {
  const next = new Date(utcMidnight(day) + 24 * HOUR).toISOString().slice(0, 10);
  return startOfEgyptDay(next);
}

/** The last day in Egypt of something that ends at an instant. */
export const lastEgyptDay = (end: Date): string => egyptDay(new Date(end.getTime() - 1));

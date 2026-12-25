// Reading the backend's lists (research 001 R11, 002 R3): a slower backend counts as down, so each
// request is given up after 2.5 s; a paged list is read page after page until it has every record
// the backend shows, and each record is checked on its own, so one that does not match is left out
// (and logged), not the whole list.
import type { z } from "zod";

/** How long one request to the backend may take. */
export const REQUEST_TIMEOUT_MS = 2_500;

/** One request to the backend, given up when it takes longer than `ms`. */
export async function timed<T>(
  request: (signal: AbortSignal) => Promise<T>,
  ms = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, ms);
  try {
    return await request(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** One page of a list: its records, and how many the backend shows in all. */
export interface Page {
  records: unknown[];
  count: number;
}

/** Every record of a paged list that matches `item`, in the backend's order. */
export async function readAllPages<T>(options: {
  /** The page that starts at `offset`. */
  page: (offset: number, signal: AbortSignal) => Promise<Page>;
  item: z.ZodType<T>;
  /** Logged, with the record, when a record does not match `item`. */
  mismatch: string;
}): Promise<T[]> {
  const list: T[] = [];
  let offset = 0;
  for (;;) {
    const { records, count } = await timed((signal) => options.page(offset, signal));
    for (const record of records) {
      const checked = options.item.safeParse(record);
      if (checked.success) list.push(checked.data);
      else console.error(options.mismatch, record, checked.error.issues);
    }
    offset += records.length;
    // An empty page ends the read too, should the count promise more than the pages hold.
    if (offset >= count || records.length === 0) return list;
  }
}

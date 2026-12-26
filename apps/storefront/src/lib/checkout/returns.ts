// "Ask to return" as the storefront's routes pass it on (feature 005, FR-036; contracts/routes.md): by
// the order's link or by the account, the same body, answers and refusals. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { codeOf, send } from "@/lib/bag/backend";
import { localeOf } from "@/lib/bag/handler";
import { quoteBodySchema, returnBodySchema, returnQuoteSchema } from "./schema";

/** Kept slowly, a request must not be said to have failed: it can be asked for only once. */
const ASK_WAIT_MS = 10_000;

type Headers = Record<string, string>;

/**
 * What comes back for the pieces picked: `path` is the order's returns at the backend, by its link or
 * with the account's token in `headers`.
 */
export async function quoteReturn(
  request: NextRequest,
  path: string,
  headers: Headers = {},
): Promise<NextResponse> {
  const body = quoteBodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const reply = await send(`${path}/quote`, "POST", localeOf(request), body.data, headers);
  if (reply === null || reply.status >= 500) return refusal("try_again", 503);
  if (reply.status >= 400) return refusal(codeOf(reply), reply.status);
  const quote = returnQuoteSchema.safeParse(reply.answer);
  if (!quote.success) {
    console.error("The backend's return quote is not as expected:", quote.error.issues);
    return refusal("try_again", 503);
  }
  return NextResponse.json(quote.data, { headers: NO_STORE });
}

/** Sends the request; refused because the refund changed, the new one comes with it. */
export async function askReturn(
  request: NextRequest,
  path: string,
  headers: Headers = {},
): Promise<NextResponse> {
  const body = returnBodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const reply = await send(path, "POST", localeOf(request), body.data, headers, ASK_WAIT_MS);
  if (reply === null || reply.status >= 500) return refusal("try_again", 503);
  if (reply.status < 400) return NextResponse.json({}, { status: 201, headers: NO_STORE });
  const { data: quote } = returnQuoteSchema.safeParse(
    (reply.answer as { quote?: unknown } | null)?.quote,
  );
  return NextResponse.json(
    { error: codeOf(reply), quote },
    { status: reply.status, headers: NO_STORE },
  );
}

// The visitor's cookie choice, written again as the shop's own cookie (feature 006, data-model.md
// D47): Safari forgets within a week what a script wrote, and the choice holds for 6 months. It
// writes only the choice the browser sent, so no other site can make one: theirs comes without it.
// Nothing is kept here. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { readEnv } from "@/lib/env";
import { CHOICE_COOKIE, choiceOf, choiceOptions } from "@/lib/measure/consent";

export function POST(request: NextRequest): Response {
  const value = request.cookies.get(CHOICE_COOKIE)?.value;
  if (value === undefined || choiceOf(value) === null) return refusal("invalid", 400);
  const response = NextResponse.json({}, { headers: NO_STORE });
  const secure = readEnv(process.env).siteUrl.startsWith("https://");
  response.cookies.set(CHOICE_COOKIE, value, choiceOptions(secure));
  return response;
}

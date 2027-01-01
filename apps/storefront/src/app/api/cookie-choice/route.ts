// The visitor's cookie choice, written again as the shop's own cookie (feature 006, data-model.md
// D47): Safari forgets within a week what a script wrote, and the choice holds for 6 months. Nothing
// is kept here. Never cached.
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NO_STORE, refusal } from "@/lib/account/handler";
import { readEnv } from "@/lib/env";
import { CHOICE_COOKIE, choiceOptions, choiceValue } from "@/lib/measure/consent";

const asked = z.object({ measuring: z.boolean(), adverts: z.boolean() });

export async function POST(request: NextRequest): Promise<Response> {
  const body = asked.safeParse(await request.json().catch(() => null));
  if (!body.success) return refusal("invalid", 400);
  const response = NextResponse.json({}, { headers: NO_STORE });
  const secure = readEnv(process.env).siteUrl.startsWith("https://");
  response.cookies.set(CHOICE_COOKIE, choiceValue(body.data, new Date()), choiceOptions(secure));
  return response;
}

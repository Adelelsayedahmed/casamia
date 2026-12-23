// What the account's route handlers share (feature 003, contracts/routes.md): answers never
// cached, and a refusal with the backend's code.
import { NextResponse } from "next/server";

export const NO_STORE = { "cache-control": "no-store" };

/** `{ error }` with its status. */
export const refusal = (error: string, status: number): NextResponse =>
  NextResponse.json({ error }, { status, headers: NO_STORE });

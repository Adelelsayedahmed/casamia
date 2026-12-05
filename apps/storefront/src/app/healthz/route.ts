// Health check for Docker and the outside monitor. Never calls the backend (FR-027).
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok" });
}

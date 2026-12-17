// The cards of the pieces a shopper opened last (FR-043, research R14): the browser keeps their ids
// and asks here, in its order. Pieces the shop no longer shows are left out. Worked out from the
// saved catalogue: nothing reaches the backend and nothing is kept. Not a page: search engines are
// told to leave it out.
import { toCard } from "@/components/catalogue/ProductCard";
import { isLocale } from "@/i18n/locales";
import { getCatalogue } from "@/lib/catalog/snapshot";
import { MOST_RECENT } from "@/lib/recent";

const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const locale = searchParams.get("locale") ?? "";
  if (!isLocale(locale)) return Response.json(null, { status: 400, headers });
  const ids = (searchParams.get("ids") ?? "").split(",").slice(0, MOST_RECENT);
  const catalogue = await getCatalogue(locale);
  const pieces = catalogue === "unavailable" ? [] : catalogue;
  const cards = ids.flatMap((id) => pieces.filter((piece) => piece.id === id).map(toCard));
  return Response.json(cards, { headers });
}

// The pieces the search panel shows while the shopper types (research R4): the first five, as the
// shop's cards, and how many match. Not a page: search engines are told to leave it out.
import { toCard } from "@/components/catalogue/ProductCard";
import type { SearchAnswer } from "@/components/search/answer";
import { isLocale } from "@/i18n/locales";
import { readWords } from "@/lib/catalog/listing";
import { findPieces } from "@/lib/catalog/search";

/** How many pieces the panel shows. */
const SHOWN = 5;

const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const locale = searchParams.get("locale") ?? "";
  if (!isLocale(locale)) return Response.json(null, { status: 400, headers });
  try {
    const found = await findPieces(locale, readWords({ q: searchParams.get("q") ?? "" }));
    const answer: SearchAnswer = {
      total: found.length,
      pieces: found.slice(0, SHOWN).map(toCard),
    };
    return Response.json(answer, { headers });
  } catch (error) {
    console.error("The search could not read the catalogue:", error);
    return Response.json(null, { status: 503, headers });
  }
}

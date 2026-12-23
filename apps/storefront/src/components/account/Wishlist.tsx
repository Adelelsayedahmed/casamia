"use client";
// The account's wishlist (feature 003, FR-036; docs/homepage-design.md "Accounts and the
// wishlist", question 7 A): a grid like the shop's, each piece at today's price (the sale price
// with the regular one struck through), with "Remove" under it. Nothing saved: a line saying how.
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { ProductCard } from "@/components/catalogue/ProductCard";
import { changeWishlist, failed } from "@/lib/account/client";
import type { SavedPiece } from "@/lib/account/schema";
import { PART_TITLE, PROBLEM, TEXT_LINK } from "./styles";

/** A tile is a third of the account's column on computers, half the page on phones. */
const SIZES = "(min-width: 1800px) 420px, (min-width: 1001px) 25vw, 50vw";

export function Wishlist({ start }: { start: SavedPiece[] }) {
  const t = useTranslations("wishlist");
  const locale = useLocale();
  const [pieces, setPieces] = useState(start);
  const [problem, setProblem] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  async function remove(productId: string) {
    setProblem(false);
    const answer = await changeWishlist(locale, productId, false, "");
    if (failed(answer)) {
      setProblem(true);
      return;
    }
    setPieces(answer);
    heading.current?.focus();
  }

  return (
    <section aria-labelledby="account-wishlist">
      <h2
        ref={heading}
        id="account-wishlist"
        tabIndex={-1}
        className={`${PART_TITLE} outline-none`}
      >
        {t("title")}
      </h2>
      <p role="alert" className={PROBLEM}>
        {problem ? t("failed") : null}
      </p>
      {pieces.length === 0 ? (
        <p className="max-w-[52ch] pt-6 pb-2 text-[15px]">{t("none")}</p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-x-3.5 gap-y-[26px] desktop:grid-cols-3 desktop:gap-x-[22px] desktop:gap-y-[34px]">
          {pieces.map((piece) => (
            <li key={piece.productId}>
              <ProductCard
                sizes={SIZES}
                product={{
                  handle: piece.handle,
                  name: piece.title,
                  materialLine: null,
                  photo:
                    piece.thumbnail === null ? null : { url: piece.thumbnail, alt: piece.title },
                  price: {
                    priceEgp: piece.price,
                    regularPriceEgp: piece.regularPrice,
                    onSale: piece.regularPrice > piece.price,
                  },
                }}
              />
              <button
                type="button"
                aria-label={t("removeOne", { name: piece.title })}
                onClick={() => {
                  void remove(piece.productId);
                }}
                className={`${TEXT_LINK} mt-2 text-[13.5px]`}
              >
                {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";
// "Save to wishlist" under "Add to bag" (feature 003, FR-036; docs/homepage-design.md "Accounts and
// the wishlist", question 6 A): words with a small heart, filled once saved; pressed again, the
// piece leaves the wishlist. The page is the same for everyone, so a signed-in shopper's saved
// pieces are asked for in the browser. A guest goes to sign in, and the piece is saved once in.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { changeWishlist, failed, readWishlist } from "@/lib/account/client";
import { signedIn } from "@/lib/account/signed-in";

export function SaveToWishlist({ productId }: { productId: string }) {
  const t = useTranslations("wishlist");
  const locale = useLocale();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    if (!signedIn()) return;
    let live = true;
    void readWishlist(locale).then((answer) => {
      if (live && !failed(answer)) setSaved(answer.some((piece) => piece.productId === productId));
    });
    return () => {
      live = false;
    };
  }, [locale, productId]);

  async function press() {
    setProblem(false);
    setBusy(true);
    const here = `${window.location.pathname}${window.location.search}`;
    const answer = await changeWishlist(locale, productId, !saved, here);
    setBusy(false);
    if (!failed(answer)) setSaved(answer.some((piece) => piece.productId === productId));
    else if (answer.address !== undefined) router.push(answer.address);
    else setProblem(true);
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          void press();
        }}
        className="mt-4 inline-flex items-center gap-[9px] text-[14.5px]"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
          <path
            d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.5 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.5 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"
            fill={saved ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
        {saved ? t("saved") : t("save")}
      </button>
      <p role="alert" className="mt-2 text-[13.5px] empty:hidden">
        {problem ? t("failed") : null}
      </p>
    </div>
  );
}

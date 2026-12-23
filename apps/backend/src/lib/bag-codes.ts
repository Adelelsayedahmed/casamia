// Which codes the bag carries after a check (feature 003, research R4 step 4, R12, R19): the
// shopper's one code (FR-030, FR-048) while it can be used, and the free-delivery offer whose
// conditions hold, if any (FR-047). The bag keeps the shopper's code itself (data-model.md D27
// `Cart.metadata.code`): Medusa drops a code that takes nothing off, so an offer's code stays
// applied until its conditions hold. A code that can no longer be used is taken off, with its
// reason, for the bag to say. Money code: 100% coverage (constitution V).
import { couponDiscount } from "./bag-money";
import { type CouponCode, type Offer, offerCodeFacts } from "./codes-and-offers";
import { codeRefusal, type CodeRefusal } from "./coupons";
import { type CategoryParents, type OfferLine, offerToApply } from "./delivery-offers";

export interface CodesInput {
  /** The codes the bag's promotions carry now. */
  current: readonly string[];
  /** The shopper's one code the bag keeps (D27 `Cart.metadata.code`), null when none. */
  kept: string | null;
  /** A code the shopper asked for (upper case), null to remove theirs, undefined to keep it. */
  asked: string | null | undefined;
  coupons: readonly CouponCode[];
  offers: readonly Offer[];
  /** The pieces that can be ordered, at today's prices. */
  pieces: number;
  lines: readonly OfferLine[];
  /** The bag's governorate while it has a fee; null otherwise (nothing to waive). */
  governorate: string | null;
  parents: CategoryParents;
  now: Date;
}

/** A code the check took off, and why (the bag says it once). */
export interface CodeRemoved {
  code: string;
  reason: CodeRefusal;
  /** A coupon's minimum, for "it works on orders of … or more". */
  minOrder: number | null;
}

export interface CodesPlan {
  /** The shopper's one code the bag keeps: a coupon's, or an offer's, applied or waiting for its
   * conditions. */
  code: string | null;
  coupon: { code: string; discount: number } | null;
  /** The code of the offer that waives the fee. */
  waivedBy: string | null;
  removed: CodeRemoved | null;
  /** The codes the bag must carry: Medusa's promotions do the money. */
  promoCodes: string[];
}

/** The codes the bag keeps, what they take off, and what was taken off. */
export function planCodes(input: CodesInput): CodesPlan {
  const shopper = input.asked !== undefined ? input.asked : input.kept;
  let coupon: CodesPlan["coupon"] = null;
  let removed: CodeRemoved | null = null;
  let shoppersOffer: Offer | null = null;
  if (shopper !== null) {
    const found = input.coupons.find((code) => code.code === shopper);
    const offer = input.offers.find((o) => o.code === shopper);
    const facts = found ?? (offer === undefined ? undefined : offerCodeFacts(offer));
    const reason = codeRefusal(facts, input.pieces, input.now);
    if (reason !== null) {
      removed = { code: shopper, reason, minOrder: found?.minOrder ?? null };
    } else if (found !== undefined) {
      coupon = {
        code: found.code,
        discount: couponDiscount(found.kind, found.value, input.pieces),
      };
    } else {
      shoppersOffer = offer as Offer;
    }
  }
  const currentOffer = input.offers.find((o) => input.current.includes(o.promotionCode));
  const applied = offerToApply(
    input.offers.filter((o) => o.code === null || o === shoppersOffer),
    {
      governorate: input.governorate,
      code: shoppersOffer?.code ?? null,
      pieces: input.pieces,
      discount: coupon?.discount ?? 0,
      lines: input.lines,
    },
    input.now,
    input.parents,
    currentOffer?.id ?? null,
  );
  const promoCodes = [coupon?.code, applied?.promotionCode].filter(
    (code): code is string => code !== undefined,
  );
  return {
    code: coupon?.code ?? shoppersOffer?.promotionCode ?? null,
    coupon,
    waivedBy: applied?.promotionCode ?? null,
    removed,
    promoCodes,
  };
}

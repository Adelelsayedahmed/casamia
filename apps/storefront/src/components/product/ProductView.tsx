"use client";
// The product page's body (Adel, 17 Dec 2026, layout B; FR-034 to FR-036): the photos, and beside
// them on computers (under them on phones) the details: the category path, the name, the material
// line, the price, the pickers, "Order fabric samples", "Add to bag", then Dimensions, Making and
// Delivery, whether it can be returned (feature 005, FR-035), and last the description and care. The
// page address alone keeps the choice, as `v`: a pick changes it at once, and a shared link or a step
// back opens the same choice. On a product with a size rule (US4) the address also keeps a custom
// size, as `l`, `w` and `h`, written once a slider rests; its price comes from the backend.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import { Link } from "@/components/ui/Link";
import {
  type Choice,
  choose,
  chosen,
  dimensions,
  making,
  photosOf,
  pickers,
  sizeOption,
  valueOf,
} from "@/lib/catalog/choice";
import {
  type CustomSize as Size,
  queryFor,
  sidesOf,
  sizeFrom,
  type SizeRule,
  startFrom,
} from "@/lib/catalog/custom-size";
import type { Fabric } from "@/lib/catalog/fabrics";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { paths } from "@/lib/routes";
import { whatsAppHref } from "@/lib/whatsapp";
import { AddToBag, AskOnWhatsApp } from "./AddToBag";
import { SaveToWishlist } from "./SaveToWishlist";
import { CustomSize } from "./CustomSize";
import { Delivery } from "./Delivery";
import { Dimensions, sizeText } from "./Dimensions";
import { Gallery } from "./Gallery";
import { ONE_SIZE, Options } from "./Options";
import { CustomPrice, PriceBlock } from "./PriceBlock";
import { SwatchLink } from "./SwatchLink";
import { useCustomPrice } from "./useCustomPrice";

interface Props {
  product: CatalogueProduct;
  fabrics: Fabric[];
  /** The product's category and those above it, from the top. */
  path: { name: string; href: string }[];
  /** Whether "Order fabric samples" shows: fabrics are offered and the swatches are published. */
  swatches: boolean;
  /** The shop's WhatsApp number (digits), or "" for none. */
  whatsApp: string;
}

/** How long after the last move of a slider the address takes the size. */
export const REST_MS = 300;

/**
 * The custom size on screen: the address's, or the one a slider is being moved to, which the
 * address takes once the slider rests. Browsers limit how often an address may change.
 */
function useCustomSize(rule: SizeRule | null, choiceId: string) {
  const query = useSearchParams();
  const address = sizeFrom(rule, query);
  const written = queryFor("", address);
  const [size, setSize] = useState(address);
  /** The address as last seen, and as this page last wrote it. */
  const [seen, setSeen] = useState(written);
  const [own, setOwn] = useState(written);
  if (written !== seen) {
    setSeen(written);
    // A step back or forward; what this page wrote itself is already on screen.
    if (written !== own) setSize(address);
  }
  const go = (nextChoice: string, nextSize: Size | null) => {
    setSize(nextSize);
    setOwn(queryFor("", nextSize));
    window.history.replaceState(null, "", queryFor(nextChoice, nextSize));
  };
  const moving = queryFor("", size) !== own;
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => {
      go(choiceId, size);
    }, REST_MS);
    return () => {
      clearTimeout(timer);
    };
  });
  return { size, setSize, go };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-5 border-b border-line py-3.5">
      <dt className="text-mute">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  );
}

export function ProductView({ product, fabrics, path, swatches, whatsApp }: Props) {
  const t = useTranslations("product");
  const current = chosen(product, useSearchParams().get("v"));
  const { size: set, setSize, go } = useCustomSize(product.sizeRule, current.id);
  const { price: asked, gone, tryAgain } = useCustomPrice(product.id, current.id, set);
  const rule = gone ? null : product.sizeRule;
  const custom = rule === null ? null : set;
  // At the standard size it starts from, a custom size costs the same (contracts/pricing.md rule
  // 5), so the price stays in place while it is asked for.
  const atStandard =
    custom !== null &&
    rule !== null &&
    sidesOf(rule).every((side) => custom[side] === current[side]);
  const price =
    asked.status === "asking" && atStandard ? { ...asked, last: current.priceEgp } : asked;

  const standard = dimensions(current);
  const sides = custom === null || rule === null ? [] : sidesOf(rule).map((side) => custom[side]);
  const customText = sizeText(sides.map(Number));
  // The height of a custom mattress is the mattress's own.
  const measured =
    custom === null
      ? standard
      : [custom.lengthCm, custom.widthCm, custom.heightCm ?? current.heightCm].filter(
          (side) => side !== null,
        );
  // A custom size is always made to order.
  const made = making(product, custom === null ? current : { ...current, readyToShip: false });
  const fabric = pickers(product).find((option) => option.shared);
  const fabricName = fabric?.values.find(({ id }) => id === valueOf(current, fabric))?.value;
  const ask =
    custom === null || whatsApp === ""
      ? null
      : whatsAppHref(
          whatsApp,
          t("whatsAppText", {
            name: product.name,
            size: customText,
            fabric: fabricName ?? "none",
          }),
        );

  const beyond = custom !== null && price.status === "outside_limits";

  const pick = (optionId: string, valueId: string) => {
    const next: Choice = choose(product, current, optionId, valueId);
    // Another fabric or firmness keeps the custom size; a standard size replaces it.
    go(next.id, optionId === (sizeOption(product)?.id ?? ONE_SIZE) ? null : custom);
  };

  return (
    <div className="mx-auto max-w-content pb-[70px] desktop:grid desktop:grid-cols-[minmax(0,1fr)_500px] desktop:gap-x-10 desktop:px-gutter desktop:pt-7 desktop:pb-[110px]">
      <Gallery photos={photosOf(product, current)} name={product.name} />
      <div className="px-gutter-mobile pt-[26px] desktop:px-0 desktop:ps-5 desktop:pt-0">
        {path.length > 0 && (
          <nav aria-label={t("path")}>
            <ol className="flex flex-wrap gap-x-1.5 text-[13px] text-mute">
              {path.map((step, i) => (
                <li key={step.href}>
                  {i > 0 && (
                    <span aria-hidden="true" className="me-1.5">
                      /
                    </span>
                  )}
                  <Link href={step.href}>{step.name}</Link>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="mt-3.5 font-serif text-[34px] leading-[1.05] font-light desktop:text-[46px]">
          {product.name}
        </h1>
        {product.materialLine !== null && (
          <p className="mt-2.5 text-[15px] text-mute">{product.materialLine}</p>
        )}
        {custom === null ? (
          <PriceBlock choice={current} />
        ) : (
          <CustomPrice price={price} tryAgain={tryAgain} />
        )}
        <Options
          product={product}
          current={current}
          fabrics={fabrics}
          onPick={pick}
          {...(rule !== null && {
            custom: {
              size: custom && t("cm", { size: customText }),
              open: () => {
                go(current.id, startFrom(rule, current));
              },
              controls: custom && (
                <CustomSize
                  rule={rule}
                  size={custom}
                  onChange={setSize}
                  // Beyond the limits the button below offers it already.
                  whatsApp={beyond ? null : ask}
                />
              ),
            },
          })}
        />
        {swatches && <SwatchLink />}
        {beyond && ask !== null ? (
          <AskOnWhatsApp href={ask} />
        ) : (
          <AddToBag
            // Another choice or size starts without the last one's message.
            key={`${current.id}${queryFor("", custom)}`}
            variantId={current.id}
            customSize={custom}
            soldOut={current.soldOut}
          />
        )}
        <SaveToWishlist productId={product.id} />
        <dl className="mt-[30px] border-t border-line text-sm">
          {measured !== null && (
            <Row label={t("dimensions")}>
              <Dimensions size={measured} />
            </Row>
          )}
          {/* Nothing to make or ship while sold out (docs/homepage-design.md "The bag"). */}
          {made !== null && !current.soldOut && (
            <Row label={t("making")}>
              {"ready" in made ? t("ready") : t("madeToOrder", { weeks: made.weeks })}
            </Row>
          )}
          <Row label={t("delivery")}>
            <Delivery deliveryClass={product.deliveryClass} />
          </Row>
          {!current.soldOut && (
            <Row label={t("returns")}>
              {custom === null && current.readyToShip ? t("returnWithin") : t("returnIfWrong")}{" "}
              <Link
                href={paths.returns}
                className="ms-auto mt-0.5 block w-fit border-b border-current pb-px"
              >
                {t("returnsPolicy")}
              </Link>
            </Row>
          )}
        </dl>
        {[
          [t("about"), product.description],
          [t("care"), product.careNotes],
        ].map(
          ([heading, text]) =>
            text !== null && (
              <section key={heading} className="mt-10">
                <h2 className="font-serif text-[22px] leading-tight">{heading}</h2>
                <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-ink/80">{text}</p>
              </section>
            ),
        )}
      </div>
    </div>
  );
}

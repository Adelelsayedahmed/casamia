"use client";
// The size and fabric pickers (Adel, 17 Dec 2026, layout B; FR-034, FR-035): sizes as outlined
// boxes, fabrics as round photos, each a group of native radio buttons, with the chosen value's
// name beside the option's name. A value that does not go with the other picks is shown lighter;
// picking it moves to the nearest choice that has it (lib/catalog/choice.ts). On a product that
// takes custom sizes, "Custom size" is the last box of the sizes and opens its controls (US4).
import { useTranslations } from "next-intl";
import Image from "next/image";
import { type ReactNode, useId } from "react";
import {
  type Choice,
  dimensions,
  offered,
  pickers,
  type ProductOption,
  sizeOption,
  valueOf,
} from "@/lib/catalog/choice";
import type { Fabric } from "@/lib/catalog/fabrics";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { sizeText } from "./Dimensions";

interface Props {
  product: CatalogueProduct;
  current: Choice;
  /** The fabric library's photos, by option value id. */
  fabrics: Fabric[];
  onPick: (optionId: string, valueId: string) => void;
  /** Custom sizes, on a product that takes them. */
  custom?: {
    /** The size set, as text ("242 × 100 × 85 cm"); null while a standard size is picked. */
    size: string | null;
    open: () => void;
    /** The sliders, under the sizes while a custom size is set. */
    controls: ReactNode;
  };
}

/** What a product without sizes of its own, only fabrics, offers beside "Custom size". */
export const ONE_SIZE = "one-size";

export function Options({ product, current, fabrics, onPick, custom }: Props) {
  const t = useTranslations("product");
  const id = useId();
  const size = sizeOption(product);
  const options = pickers(product);
  if (custom && size === undefined) {
    const measured = dimensions(current);
    const value = measured === null ? t("size") : t("cm", { size: sizeText(measured) });
    const only: ProductOption = {
      id: ONE_SIZE,
      title: "",
      shared: false,
      values: [{ id: ONE_SIZE, value, rank: 0 }],
    };
    options.unshift(only);
  }
  return (
    <>
      {options.map((option) => {
        const sizes = option.id === (size?.id ?? ONE_SIZE);
        const customSize = sizes ? (custom?.size ?? null) : null;
        const picked =
          customSize !== null
            ? undefined
            : option.id === ONE_SIZE
              ? ONE_SIZE
              : valueOf(current, option);
        const name = customSize ?? option.values.find((value) => value.id === picked)?.value;
        const box = (checked: boolean) => ({
          type: "radio" as const,
          name: `${id}-${option.id}`,
          checked,
          className: "sr-only",
        });
        return (
          <div key={option.id} className="mt-[30px]">
            <fieldset>
              <legend className="text-sm">
                {/* A real space: without one, Arabic letters join across the two words. */}
                {option.shared ? t("fabric") : sizes ? t("size") : option.title}{" "}
                {name !== undefined && <span className="ms-0.5 text-mute">{name}</span>}
              </legend>
              <div className={`mt-3 flex flex-wrap ${option.shared ? "gap-3.5 ps-1" : "gap-2.5"}`}>
                {option.values.map((value) => {
                  const photo = fabrics.find((fabric) => fabric.optionValueId === value.id);
                  const goes =
                    option.id === ONE_SIZE || offered(product, current, option.id, value.id);
                  return (
                    <label
                      key={value.id}
                      className={`${LABEL} ${goes ? "" : "opacity-55"} ${
                        option.shared
                          ? "relative size-[52px] overflow-hidden rounded-full bg-paper2 outline-1 outline-offset-[3px] outline-line has-checked:outline-[1.5px] has-checked:outline-ink"
                          : BOX
                      }`}
                    >
                      <input
                        {...box(value.id === picked)}
                        value={value.id}
                        onChange={() => {
                          onPick(option.id, value.id);
                        }}
                      />
                      {option.shared ? (
                        <>
                          <span className="sr-only">{value.value}</span>
                          {photo?.photoUrl != null && (
                            <Image
                              src={photo.photoUrl}
                              alt=""
                              fill
                              sizes="52px"
                              className="object-cover"
                            />
                          )}
                        </>
                      ) : (
                        value.value
                      )}
                    </label>
                  );
                })}
                {sizes && custom && (
                  <label className={`${LABEL} ${BOX}`}>
                    <input {...box(customSize !== null)} value="custom" onChange={custom.open} />
                    {t("customSize")}
                  </label>
                )}
              </div>
            </fieldset>
            {customSize !== null && custom?.controls}
          </div>
        );
      })}
    </>
  );
}

const LABEL =
  "cursor-pointer has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2";
const BOX = "border border-line px-5 py-[11px] text-sm";

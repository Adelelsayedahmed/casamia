"use client";
// The size and fabric pickers (Adel, 17 Dec 2026, layout B; FR-034, FR-035): sizes as outlined
// boxes, fabrics as round photos, each a group of native radio buttons, with the chosen value's
// name beside the option's name. A value that does not go with the other picks is shown lighter;
// picking it moves to the nearest choice that has it (lib/catalog/choice.ts).
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useId } from "react";
import { type Choice, offered, pickers, valueOf } from "@/lib/catalog/choice";
import type { Fabric } from "@/lib/catalog/fabrics";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";

interface Props {
  product: CatalogueProduct;
  current: Choice;
  /** The fabric library's photos, by option value id. */
  fabrics: Fabric[];
  onPick: (optionId: string, valueId: string) => void;
}

export function Options({ product, current, fabrics, onPick }: Props) {
  const t = useTranslations("product");
  const id = useId();
  return (
    <>
      {pickers(product).map((option) => {
        const picked = valueOf(current, option);
        const name = option.values.find((value) => value.id === picked)?.value;
        return (
          <fieldset key={option.id} className="mt-[30px]">
            <legend className="text-sm">
              {/* A real space: without one, Arabic letters join across the two words. */}
              {option.shared ? t("fabric") : t("size")}{" "}
              {name !== undefined && <span className="ms-0.5 text-mute">{name}</span>}
            </legend>
            <div className={`mt-3 flex flex-wrap ${option.shared ? "gap-3.5 ps-1" : "gap-2.5"}`}>
              {option.values.map((value) => {
                const photo = fabrics.find((fabric) => fabric.optionValueId === value.id);
                const goes = offered(product, current, option.id, value.id);
                return (
                  <label
                    key={value.id}
                    className={`cursor-pointer has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${goes ? "" : "opacity-55"} ${
                      option.shared
                        ? "relative size-[52px] overflow-hidden rounded-full bg-paper2 outline-1 outline-offset-[3px] outline-line has-checked:outline-[1.5px] has-checked:outline-ink"
                        : "border border-line px-5 py-[11px] text-sm"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-${option.id}`}
                      value={value.id}
                      checked={value.id === picked}
                      onChange={() => {
                        onPick(option.id, value.id);
                      }}
                      className="sr-only"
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
            </div>
          </fieldset>
        );
      })}
    </>
  );
}

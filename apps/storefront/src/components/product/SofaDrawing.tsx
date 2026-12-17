// The line drawing over a sofa's size sliders (Adel, 17 Dec 2026, option C): a general sofa, not
// the piece itself, with its length, depth and height marked; the side being changed is darker. It
// is drawn left to right in both languages, like the numbers in it.
import { useTranslations } from "next-intl";
import type { CustomSize, Side } from "@/lib/catalog/custom-size";

export function SofaDrawing({ size, active }: { size: CustomSize; active: Side }) {
  const t = useTranslations("product");
  const mark = (side: Side) => ({
    stroke: active === side ? "var(--color-ink)" : "var(--color-mute)",
    strokeWidth: active === side ? 2 : 1,
    opacity: active === side ? 1 : 0.6,
  });
  const cm = (side: Side) => t("cm", { size: String(size[side]) });
  return (
    <svg
      viewBox="0 0 400 190"
      role="img"
      aria-label={t("sofaDrawing")}
      direction="ltr"
      className="mx-auto mt-1 mb-1.5 block h-auto w-full max-w-[400px] fill-none text-[12.5px]"
    >
      <g stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round">
        {/* The back, the arms and the base from the front. */}
        <path d="M62 88V62q0-28 30-28h180q28 0 28 28v26" />
        <path d="M40 136V88q0-14 14-14h8q16 0 16 16v22h206V90q0-16 16-16h8q14 0 14 14v48Z" />
        {/* The seat cushions. */}
        <path d="M78 112v10h206v-10M181 38v70M181 112v10M84 108h194" />
        {/* The far side, a little above. */}
        <path d="M92 34l28-14h180q30 0 30 26M272 34l28-14M300 62l30-16M308 74l28-16q14-4 14 8v46l-28 24M322 88q28-16 28-22" />
        {/* The legs. */}
        <path d="M52 136v10M310 136v10M344 117v10" />
      </g>
      <path data-side="lengthCm" {...mark("lengthCm")} d="M40 162h282M40 157v10M322 157v10" />
      <path data-side="widthCm" {...mark("widthCm")} d="M330 150l32-26M326 146l8 8M358 120l8 8" />
      <path data-side="heightCm" {...mark("heightCm")} d="M22 34v102M17 34h10M17 136h10" />
      <g fill="currentColor">
        <text x={181} y={182} textAnchor="middle">
          {`${t("length")} ${cm("lengthCm")}`}
        </text>
        <text x={352} y={156}>
          {cm("widthCm")}
        </text>
        <text x={12} y={85} textAnchor="middle" transform="rotate(-90 12 85)">
          {cm("heightCm")}
        </text>
      </g>
    </svg>
  );
}

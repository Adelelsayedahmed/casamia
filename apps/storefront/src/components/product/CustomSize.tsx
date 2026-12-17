"use client";
// The controls under "Custom size" (US4; Adel, 17 Dec 2026): for a sofa the drawing and three
// sliders, for a mattress its two sliders.
import { useState } from "react";
import { SofaDrawing } from "./SofaDrawing";
import { Sliders } from "./Sliders";
import {
  type CustomSize as Size,
  type Side,
  sidesOf,
  type SizeRule,
} from "@/lib/catalog/custom-size";

interface Props {
  rule: SizeRule;
  size: Size;
  onChange: (size: Size) => void;
  whatsApp: string | null;
}

export function CustomSize({ rule, size, onChange, whatsApp }: Props) {
  const [side, setSide] = useState<Side>(sidesOf(rule)[0] as Side);
  return (
    <div className="mt-5">
      {rule.heightCm !== null && <SofaDrawing size={size} active={side} />}
      <Sliders rule={rule} size={size} onChange={onChange} onSide={setSide} whatsApp={whatsApp} />
    </div>
  );
}

import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Solid ink fill instead of the outline. */
  solid?: boolean;
};

/** The mockup's `.btn`: small caps, outlined, filled with ink on hover. */
export function Button({ solid, className, type = "button", ...props }: Props) {
  const classes = ["btn", solid ? "solid" : "", className ?? ""].filter(Boolean).join(" ");
  return <button type={type} className={classes} {...props} />;
}

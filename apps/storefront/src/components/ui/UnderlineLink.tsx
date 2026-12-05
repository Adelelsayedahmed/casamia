import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";

/** A text link with the page's 1 px underline (`.u`). */
export function UnderlineLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={className ? `u ${className}` : "u"} />;
}

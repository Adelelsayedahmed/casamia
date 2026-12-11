// The head row of a homepage section (homepage-design.md taste rules): a serif title at the start,
// a small underlined link at the end.
import { Link } from "@/components/ui/Link";
import type { SiteLink } from "@/content/source";

interface Props {
  id: string;
  title: string;
  link: SiteLink | null;
}

export function SectionHead({ id, title, link }: Props) {
  return (
    <div className="reveal mx-auto mb-[26px] flex max-w-content items-baseline justify-between gap-4 px-gutter-mobile desktop:px-gutter">
      <h2
        id={id}
        className="font-serif text-[30px] leading-none font-light desktop:text-[38px] large:text-[44px]"
      >
        {title}
      </h2>
      {link !== null && (
        <Link
          href={link.href}
          className="shrink-0 border-b border-current pb-0.5 text-[13.5px] large:text-[15px]"
        >
          {link.label}
        </Link>
      )}
    </div>
  );
}

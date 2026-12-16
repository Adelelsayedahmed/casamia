// A list with nothing to show: a serif line and one way back (docs/homepage-design.md "Shop
// pages"): "Clear filters" when the filters emptied it, "Shop all pieces" when the page has no
// pieces at all.
import NextLink from "next/link";

interface Props {
  message: string;
  /** None on the page of all pieces, which has nowhere else to send. */
  link: { label: string; href: string } | null;
}

export function EmptyState({ message, link }: Props) {
  return (
    <div className="px-5 pt-14 pb-10 text-center">
      <p className="mx-auto mb-3.5 font-serif text-[28px] leading-[1.2] font-light desktop:text-[32px]">
        {message}
      </p>
      {link !== null && (
        <NextLink href={link.href} className="border-b border-current pb-0.5 text-[13.5px]">
          {link.label}
        </NextLink>
      )}
    </div>
  );
}

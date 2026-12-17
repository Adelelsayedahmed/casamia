// A full-width banner of the homepage (Adel, 6 Dec 2026): one large photo, one short line in the
// middle and a link. The Mattresses banner and the way to the looks (Adel, 17 Dec 2026, option B).
// The photo is cropped at its centre, so a new photo needs no setting (Adel, 11 Dec 2026). Without
// a photo the banner is a plain paper2 band with ink text (FR-043).
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import type { SiteLink } from "@/content/source";

interface Props {
  /** The section's key on the page, and the start of its heading's id. */
  section: string;
  id: string;
  line: string;
  photo: { url: string | null; alt: string };
  link: SiteLink;
}

export function PhotoBanner({ section, id, line, photo, link }: Props) {
  const dark = photo.url !== null;
  return (
    <section data-section={section} aria-labelledby={id}>
      <div
        className={`relative h-[78svh] min-h-[520px] overflow-hidden desktop:h-[88svh] desktop:min-h-[560px] ${
          dark ? "bg-ink text-white" : "bg-paper2 text-ink"
        }`}
      >
        <Photo src={photo.url} alt={photo.alt} sizes="100vw" className="absolute! inset-0" />
        {dark && <span aria-hidden className="absolute inset-0 bg-[rgba(18,14,10,.32)]" />}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[30px] px-6 text-center">
          <h2
            id={id}
            className="reveal max-w-[16ch] font-serif text-[40px] leading-[1.05] font-light text-balance desktop:text-[68px] large:text-[80px]"
          >
            {line}
          </h2>
          <Link
            href={link.href}
            className="border-b border-current pb-0.5 text-[13.5px] large:text-[15px]"
          >
            {link.label}
          </Link>
        </div>
      </div>
    </section>
  );
}

// The designer spread (FR-032; Adel, 11 Dec 2026, as in the mockup): the designer's photo beside
// their quote, who says it, a short text and the "Book a free consultation" button. The photo and
// words are admin content; the button is code (content-model.md).
import { BookButton } from "@/components/booking/BookingProvider";
import { Photo } from "@/components/ui/Photo";

interface Props {
  image: { src: string; alt: string; focus?: string | undefined };
  quote: string;
  /** Who says the quote, e.g. "Head of Design, Casamia". */
  by: string;
  text: string;
}

export function DesignerSpread({ image, quote, by, text }: Props) {
  return (
    <section
      data-section="designer"
      className="mx-auto grid max-w-content gap-10 px-gutter-mobile pt-[60px] pb-[90px] desktop:grid-cols-[7fr_5fr] desktop:items-center desktop:gap-[77px] desktop:px-gutter desktop:pt-[110px] desktop:pb-[150px]"
    >
      <Photo
        src={image.src}
        alt={image.alt}
        focus={image.focus}
        sizes="(min-width: 1001px) 58vw, 100vw"
        className="aspect-[4/5]"
      />
      <div className="max-w-[470px] large:max-w-[540px]">
        <figure className="reveal">
          <blockquote>
            <p className="quoted mb-[22px] font-serif-italic text-[30px] leading-[1.16] font-light text-balance italic desktop:text-[42px] large:text-[50px]">
              {quote}
            </p>
          </blockquote>
          <figcaption className="mb-[30px] text-[12.5px] tracking-[.08em] text-mute uppercase desktop:mb-[52px] large:text-[13px]">
            {by}
          </figcaption>
        </figure>
        <p className="mb-[34px] max-w-[420px] text-mute large:text-[17px]">{text}</p>
        <BookButton />
      </div>
    </section>
  );
}

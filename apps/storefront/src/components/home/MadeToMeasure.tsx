// The made-to-measure banner (FR-032; Adel, 11 Dec 2026, as in the mockup): one full-width photo
// with one line, nothing else (no label, no link: Adel did not want a "Bespoke" section). The
// photo and line are admin content (content-model.md). The header's "Made to measure" link
// scrolls here. The frame matches the Mattresses banner's.
import { Photo } from "@/components/ui/Photo";

interface Props {
  image: { src: string; alt: string; focus?: string | undefined };
  /** A line break ("\n") splits the line in two. */
  line: string;
}

export function MadeToMeasure({ image, line }: Props) {
  return (
    <section
      id="made-to-measure"
      data-section="made_to_measure"
      aria-labelledby="made-to-measure-title"
      className="scroll-mt-[52px] desktop:scroll-mt-[101px]"
    >
      <div className="relative h-[78svh] min-h-[520px] overflow-hidden bg-ink text-white desktop:h-[88svh] desktop:min-h-[560px]">
        <Photo
          src={image.src}
          alt={image.alt}
          focus={image.focus}
          sizes="100vw"
          className="absolute! inset-0"
        />
        <span aria-hidden className="absolute inset-0 bg-[rgba(18,14,10,.42)]" />
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
          <h2
            id="made-to-measure-title"
            className="reveal font-serif text-[40px] leading-[1.05] font-light desktop:text-[68px] large:text-[80px]"
          >
            {line.split("\n").map((part, i) => (
              <span key={i} className="block">
                {i > 0 && <span className="sr-only"> </span>}
                {part}
              </span>
            ))}
          </h2>
        </div>
      </div>
    </section>
  );
}

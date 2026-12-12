// The showroom (FR-035; Adel, 11 Dec 2026, as in the mockup): a centred title and line, one wide
// photo (square on phones), then the address and opening hours. The line and photo are homepage
// content; the address and hours sit with the site's contact details (admin content, not
// settings: Adel, 11 Dec 2026). One that is not set is left out. The header's and footer's
// "Showroom" links scroll here.
import { useTranslations } from "next-intl";
import { Photo } from "@/components/ui/Photo";

interface Props {
  line: string;
  image: { src: string; alt: string; focus?: string | undefined };
  address: string | null;
  /** A line break ("\n") is kept. */
  hours: string | null;
}

export function Showroom({ line, image, address, hours }: Props) {
  const t = useTranslations("home");
  const details = [
    { term: t("address"), value: address },
    { term: t("hours"), value: hours },
  ].filter((d): d is { term: string; value: string } => d.value !== null);
  return (
    <section
      id="showroom"
      data-section="showroom"
      aria-labelledby="showroom-title"
      className="scroll-mt-[52px] pt-2.5 pb-[100px] text-center desktop:scroll-mt-[101px] desktop:pt-5 desktop:pb-[170px]"
    >
      <div className="reveal mx-auto mb-[34px] max-w-[640px] px-gutter-mobile desktop:mb-14 desktop:px-gutter">
        <h2
          id="showroom-title"
          className="mb-[18px] font-serif text-[36px] leading-none font-light desktop:text-[52px] large:text-[64px]"
        >
          {t("showroom")}
        </h2>
        <p className="text-[15.5px] text-balance text-mute large:text-[17px]">{line}</p>
      </div>
      <Photo
        src={image.src}
        alt={image.alt}
        focus={image.focus}
        sizes="(min-width: 1800px) 1800px, 100vw"
        className="mx-gutter-mobile aspect-square desktop:mx-gutter desktop:aspect-video desktop:max-h-[86vh] large:mx-auto large:max-w-content"
      />
      {details.length > 0 && (
        <dl className="mx-auto mt-[38px] grid max-w-[720px] gap-[26px] px-gutter-mobile desktop:mt-[58px] desktop:grid-flow-col desktop:auto-cols-fr desktop:gap-0 desktop:px-gutter">
          {details.map((d, i) => (
            <div
              key={d.term}
              className={`reveal px-6 ${i > 0 ? "border-t border-line pt-[26px] desktop:border-t-0 desktop:border-s desktop:pt-0" : ""}`}
            >
              <dt className="mb-3 text-[12px] tracking-[.12em] text-mute uppercase large:text-[13px]">
                {d.term}
              </dt>
              <dd className="font-serif text-[21px] leading-[1.3] whitespace-pre-line desktop:text-[23px] large:text-[27px]">
                {d.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

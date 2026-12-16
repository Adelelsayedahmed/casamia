// A photo that fills its box (the box sets the shape, e.g. aspect-[3/4]). Without a photo the box
// is a plain paper2 tile (FR-043). In a link marked `group`, the photo zooms gently on hover,
// unless the visitor asks for less motion (homepage-design.md "Motion").
import Image from "next/image";

interface Props {
  src: string | null;
  alt: string;
  /** Which widths the photo is shown at, for the browser to pick a file (next/image). */
  sizes: string;
  /** The box's shape and any other classes. */
  className?: string;
  /** CSS object-position, e.g. "50% 72%". */
  focus?: string | undefined;
  /** The page's largest photo, at its top: loaded up front instead of when it comes into view. */
  first?: boolean;
}

export function Photo({ src, alt, sizes, className = "", focus, first = false }: Props) {
  return (
    <span className={`relative block overflow-hidden bg-paper2 ${className}`}>
      {src !== null && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          preload={first}
          fetchPriority={first ? "high" : undefined}
          style={focus === undefined ? undefined : { objectPosition: focus }}
          className="object-cover transition-transform duration-[1.6s] ease-casamia motion-safe:group-hover:scale-[1.03]"
        />
      )}
    </span>
  );
}

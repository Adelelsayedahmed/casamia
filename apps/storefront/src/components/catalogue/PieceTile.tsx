// A piece on the shop's one solid background (Adel, 16 Dec 2026, "keep the background solid"). The
// piece shows whole, never cut off, and its photo's white studio background takes the tile's warm
// tone, so every photo taken on white looks the same. The tile keeps that blending to itself
// (`isolate`), so the browser does not blend it with the page behind (code review of
// 16 Dec 2026). Without a photo it is the plain tile.
import Image from "next/image";

interface Props {
  src: string | null;
  alt: string;
  /** Which widths the tile is shown at, for the browser to pick a file (next/image). */
  sizes: string;
  /** The tile's shape. */
  className: string;
  /** The page's main photo: fetched first, before the other photos (SC-006). */
  preload?: boolean;
}

export function PieceTile({ src, alt, sizes, className, preload = false }: Props) {
  return (
    <span className={`relative isolate block overflow-hidden bg-tile ${className}`}>
      {src !== null && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          preload={preload}
          fetchPriority={preload ? "high" : "auto"}
          className="object-contain mix-blend-multiply transition-transform duration-[1.6s] ease-casamia motion-safe:group-hover:scale-[1.03]"
        />
      )}
    </span>
  );
}

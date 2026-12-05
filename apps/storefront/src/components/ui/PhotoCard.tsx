import Image from "next/image";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { Photo } from "@/lib/home-content";
import { stagger } from "@/lib/stagger";

type Props = {
  href: string;
  photo: Omit<Photo, "alt">;
  alt: string;
  sizes: string;
  /** Position in its grid, for the staggered reveal. */
  index: number;
  /** Rooms and "Picked for you" captions rise in too. */
  captionRises?: boolean;
  children: ReactNode;
};

/**
 * A photo card: the photo (paper2 behind it, so a photo that fails to load keeps the card's
 * shape) and a short caption row underneath.
 */
export function PhotoCard({ href, photo, alt, sizes, index, captionRises, children }: Props) {
  const delay = stagger(index);
  return (
    <Link href={href} className="card">
      <div className="im reveal" style={delay}>
        <Image
          src={photo.src}
          alt={alt}
          fill
          sizes={sizes}
          style={{ objectFit: "cover", objectPosition: photo.position ?? "center" }}
        />
      </div>
      <div className={captionRises ? "c up" : "c"} style={captionRises ? delay : undefined}>
        {children}
      </div>
    </Link>
  );
}

// An arrow on one side of a product's large photo, on computers (Adel, 17 Dec 2026, "the next photo
// inside"): a frosted circle that opens under the mouse, or with the keyboard on it, and shows the
// photo it goes to, with the arrow over it. Its look and movement are .photo-arrow in globals.css.
// Phones swipe the photo instead.
import { PieceTile } from "@/components/catalogue/PieceTile";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { Photo } from "@/components/ui/Photo";

interface Props {
  label: string;
  /** The side in the reading direction: "end" goes on, "start" goes back. */
  side: "start" | "end";
  /** The photo it goes to. */
  photo: string;
  /** Whether that is the piece alone on the shop's tone (the first photo), shown whole. */
  piece: boolean;
  onClick: () => void;
}

export function PhotoArrow({ label, side, photo, piece, onClick }: Props) {
  const Next = piece ? PieceTile : Photo;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`photo-arrow hidden desktop:grid ${
        side === "end"
          ? "end-5 [--away:18px] rtl:[--away:-18px]"
          : "start-5 [--away:-18px] rtl:[--away:18px]"
      }`}
    >
      <span className="photo-arrow-next">
        {/* Wide photos are cut to a circle, so they need more pixels than its width. */}
        <Next src={photo} alt="" sizes="200px" className="size-full" />
      </span>
      {/* Opening the circle enlarges the arrow with scale. */}
      <ArrowIcon side={side} />
    </button>
  );
}

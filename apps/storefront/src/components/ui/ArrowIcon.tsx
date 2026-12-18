// The thin arrow of the frosted circles (a product photo's sides, the slide rows' ends). It points
// back in the reading direction, or on with `side` "end": turned with transform, so a parent may
// still move or enlarge it with translate and scale.
interface Props {
  side: "start" | "end";
}

export function ArrowIcon({ side }: Props) {
  return (
    <svg
      viewBox="0 0 24 14"
      width={24}
      height={14}
      aria-hidden="true"
      className={`fill-none stroke-current stroke-[1.1] ${
        side === "end" ? "ltr:[transform:scaleX(-1)]" : "rtl:[transform:scaleX(-1)]"
      }`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M23 7H1M7 1L1 7l6 6" />
    </svg>
  );
}

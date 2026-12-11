// The slideshow's pause button (Adel, 11 Dec 2026, option B; WCAG 2.2.2): two short bars after
// the progress bars, a play triangle once paused. Its name says what pressing it does. Media
// symbols keep their direction on the Arabic site.
import { useTranslations } from "next-intl";

interface Props {
  paused: boolean;
  onToggle: () => void;
}

export function PauseButton({ paused, onToggle }: Props) {
  const t = useTranslations("home");
  return (
    <button
      type="button"
      aria-label={t(paused ? "play" : "pause")}
      onClick={onToggle}
      className="ms-1.5 grid size-6 cursor-pointer place-items-center"
    >
      <svg width="11" height="12" viewBox="0 0 11 12" aria-hidden="true">
        {paused ? (
          <path
            d="M1.5 1 10 6 1.5 11Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        ) : (
          <path d="M2 .5h2v11H2zM7 .5h2v11H7z" fill="currentColor" />
        )}
      </svg>
    </button>
  );
}

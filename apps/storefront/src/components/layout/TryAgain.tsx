// The error pages' "Try again" button, in the style of the booking drawer's send button.
export function TryAgain({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-ink px-7 py-3.5 text-[12.5px] tracking-[.12em] text-paper uppercase transition-colors duration-500 ease-casamia hover:bg-black"
    >
      {label}
    </button>
  );
}

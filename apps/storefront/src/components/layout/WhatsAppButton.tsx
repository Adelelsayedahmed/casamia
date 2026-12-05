// The floating WhatsApp button on every page (FR-025). The number is admin content; with no
// number the button is not shown.
import { useTranslations } from "next-intl";

export function whatsAppHref(number: string): string {
  return `https://wa.me/${number}`;
}

export function WhatsAppButton({ number }: { number: string }) {
  const t = useTranslations("whatsapp");
  if (number === "") return null;
  return (
    <a
      href={whatsAppHref(number)}
      target="_blank"
      rel="noopener"
      aria-label={t("chat")}
      className="fixed end-[22px] bottom-[22px] z-30 grid size-[50px] place-items-center rounded-full bg-ink text-paper"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-[22px] fill-none stroke-current stroke-[1.3]"
      >
        <path d="M4 20l1.2-3.8A8 8 0 1 1 8 19z" />
        <path d="M9 9.5c.3 2.5 2.4 4.6 5 5l1-1.5-2-1-1 1c-1-.4-1.6-1-2-2l1-1-1-2z" />
      </svg>
    </a>
  );
}

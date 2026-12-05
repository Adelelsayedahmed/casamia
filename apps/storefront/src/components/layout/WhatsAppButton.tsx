"use client";

import { useHeaderSolid } from "@/components/motion/useHeaderSolid";

type Props = {
  /** Digits only, with country code; null until the number is decided (placeholder link). */
  whatsappNumber: string | null;
  label: string;
};

/** The floating WhatsApp button at the inline-end corner; appears after the hero (FR-003). */
export function WhatsAppButton({ whatsappNumber, label }: Props) {
  const { solid } = useHeaderSolid();
  const href = whatsappNumber ? `https://wa.me/${whatsappNumber}` : "#";
  return (
    <a
      className={solid ? "wa on" : "wa"}
      href={href}
      aria-label={label}
      target={whatsappNumber ? "_blank" : undefined}
      rel={whatsappNumber ? "noopener noreferrer" : undefined}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20l1.2-3.8A8 8 0 1 1 8 19z" />
        <path d="M9 9.5c.3 2.5 2.4 4.6 5 5l1-1.5-2-1-1 1c-1-.4-1.6-1-2-2l1-1-1-2z" />
      </svg>
    </a>
  );
}

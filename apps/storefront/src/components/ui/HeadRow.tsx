import { Link } from "@/i18n/navigation";

type Props = {
  id: string;
  title: string;
  href: string;
  linkText: string;
  /** Full link name for screen readers when the visible text is short ("Shop all"). */
  linkLabel?: string;
};

/** The page's head row: serif title at the start, a small underlined link at the end. */
export function HeadRow({ id, title, href, linkText, linkLabel }: Props) {
  return (
    <div className="head up">
      <h2 id={id}>{title}</h2>
      <Link href={href} className="u" aria-label={linkLabel}>
        {linkText}
      </Link>
    </div>
  );
}

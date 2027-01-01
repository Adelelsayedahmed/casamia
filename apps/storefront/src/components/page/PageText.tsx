// A text the owner typed on the "Pages" page (feature 006, research R2): its paragraphs, lists and
// links. Anything else in it is shown as typed, never read as HTML.
import { readText, type Span } from "@casamia/site-content";
import { Link } from "@/components/ui/Link";

function Spans({ spans }: { spans: Span[] }) {
  return spans.map(({ text, href }, at) =>
    href === undefined ? (
      text
    ) : (
      <Link key={at} href={href} className="border-b border-current pb-px">
        {text}
      </Link>
    ),
  );
}

export function PageText({ text }: { text: string }) {
  return readText(text).map((block, at) =>
    block.kind === "list" ? (
      <ul key={at} className="list-disc space-y-1.5 ps-5 marker:text-mute">
        {block.items.map((spans, item) => (
          <li key={item}>
            <Spans spans={spans} />
          </li>
        ))}
      </ul>
    ) : (
      <p key={at} className="whitespace-pre-line">
        <Spans spans={block.spans} />
      </p>
    ),
  );
}

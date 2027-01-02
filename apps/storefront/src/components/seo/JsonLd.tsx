// A page's data for search engines (FR-049 of feature 002; feature 006, US5). "<" is escaped, so no
// text in it ends the tag.
export function JsonLd({ data }: { data: object }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

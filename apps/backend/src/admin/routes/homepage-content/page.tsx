// The "Homepage content" page (feature 005, FR-028 to FR-032, contracts/admin-api.md "Homepage
// content"; a pick taken while Adel was away, docs/decisions.md): the twelve parts in the order a
// visitor meets them, with who saved each last. A part opens in a window of its own.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Text, toast } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { call } from "../../lib/request";
import { PartEditor } from "../../lib/site-content/editor";
import { CONTENT_PATH, GROUPS, PARTS, type SavedPart, savedOn } from "../../lib/site-content/parts";

interface Content {
  site: string;
  parts: SavedPart[];
}
const readContent = () => call<Content>(CONTENT_PATH);

const HomepageContentPage = () => {
  const [content, setContent] = useState<Content | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<SavedPart | null>(null);

  useEffect(() => {
    readContent().then(setContent, () => {
      setFailed(true);
    });
  }, []);

  if (content === null) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The homepage's content could not be loaded. Reload the page to try again."
            : "Loading the homepage's content…"}
        </Text>
      </Container>
    );
  }

  const partOf = ({ parts }: Content, part: SavedPart["part"]) =>
    parts.find((one) => one.part === part) as SavedPart;
  /** Reads the parts again first: this page may have been open for hours. */
  const edit = async (part: SavedPart["part"]) => {
    try {
      const now = await readContent();
      setContent(now);
      setOpen(partOf(now, part));
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-4">
        <div>
          <Heading level="h1">Homepage content</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            The words, photos and links around the products. The site shows a change within 5
            minutes.
          </Text>
        </div>
        <Button asChild size="small" variant="secondary">
          <a href={`${content.site}/en`} target="_blank" rel="noreferrer">
            Open the site
          </a>
        </Button>
      </div>
      {GROUPS.map(({ title, parts }) => (
        <section key={title} aria-label={title} className="px-6 py-4">
          <Heading level="h2" className="mb-1">
            {title}
          </Heading>
          <ul className="divide-y">
            {parts.map((part) => {
              const { name, about } = PARTS[part];
              return (
                <li key={part} className="flex items-center justify-between gap-x-4 py-3">
                  <div>
                    <Text size="small" weight="plus">
                      {name}
                    </Text>
                    <Text size="small" className="text-ui-fg-subtle">
                      {about}
                    </Text>
                    <Text size="xsmall" className="text-ui-fg-muted">
                      {savedOn(partOf(content, part))}
                    </Text>
                  </div>
                  <Button
                    size="small"
                    variant="secondary"
                    aria-label={`Edit ${name}`}
                    onClick={() => void edit(part)}
                  >
                    Edit
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {open !== null && (
        <PartEditor
          key={open.part}
          saved={open}
          site={content.site}
          onClose={() => {
            setOpen(null);
          }}
          onSaved={(after) => {
            setContent({
              ...content,
              parts: content.parts.map((one) => (one.part === after.part ? after : one)),
            });
            setOpen(null);
            toast.success(
              `${PARTS[after.part].name} is saved. The site shows it within 5 minutes.`,
            );
          }}
        />
      )}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Homepage content",
  rank: 14,
  permissions: ["casamia_content:read"],
});

export default HomepageContentPage;

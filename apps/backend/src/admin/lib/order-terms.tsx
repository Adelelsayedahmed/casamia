// "Agreed to" on the "Casamia order" panel (feature 006, FR-012, contracts/pages.md "The order's
// terms"): the terms and the returns policy the order was placed under, by their days. Pressing one
// opens its words of that day, in the customer's language, also after the page has changed.
import { type Page, readText } from "@casamia/site-content";
import { Drawer, Heading, Text } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import type { AgreedTo as Agreed } from "../../lib/order-terms";
import { day } from "./casamia-order";
import { call } from "./request";

const NAMES: Record<Agreed["part"], string> = {
  page_terms: "Terms",
  page_returns: "Returns policy",
};
const named = (page: Agreed) => `${NAMES[page.part]} of ${day(page.day)}`;

/** A page's words as the customer read them. A link shows as its words. */
const Words = ({ id, locale }: { id: string; locale: "en" | "ar" }) => {
  const { data, isError } = useQuery({
    queryKey: ["casamia-wording", id],
    queryFn: () => call<Page>(`/admin/site-content/versions/${id}`),
    // That day's words never change.
    staleTime: Infinity,
  });
  if (isError) {
    return (
      <Text size="small" className="text-ui-fg-error">
        These words could not be loaded. Close this and try again
      </Text>
    );
  }
  if (data === undefined) return <Text size="small">Loading…</Text>;
  return (
    <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="flex flex-col gap-y-5">
      {data.parts.map(({ heading, text }, at) => (
        <section key={at} className="flex flex-col gap-y-2">
          <Heading level="h3">{heading[locale]}</Heading>
          {readText(text[locale]).map((block, place) =>
            block.kind === "list" ? (
              <ul key={place} className="list-disc ps-5">
                {block.items.map((item, line) => (
                  <li key={line}>
                    <Text size="small">{item.map((span) => span.text).join("")}</Text>
                  </li>
                ))}
              </ul>
            ) : (
              <Text key={place} size="small">
                {block.spans.map((span) => span.text).join("")}
              </Text>
            ),
          )}
        </section>
      ))}
    </div>
  );
};

export const AgreedTo = ({ pages, locale }: { pages: Agreed[]; locale: "en" | "ar" }) => {
  const [shown, setShown] = useState<Agreed | null>(null);
  return (
    <>
      {pages.map((page, at) => (
        <Fragment key={page.part}>
          {at > 0 && <br />}
          <button
            type="button"
            className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
            onClick={() => {
              setShown(page);
            }}
          >
            {named(page)}
          </button>
        </Fragment>
      ))}
      <Drawer
        open={shown !== null}
        onOpenChange={() => {
          setShown(null);
        }}
      >
        <Drawer.Content aria-describedby={undefined}>
          <Drawer.Header>
            <Drawer.Title>{shown === null ? "" : named(shown)}</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="overflow-y-auto">
            {shown !== null && <Words id={shown.id} locale={locale} />}
          </Drawer.Body>
        </Drawer.Content>
      </Drawer>
    </>
  );
};

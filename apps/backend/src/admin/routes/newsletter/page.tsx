// The "Newsletter" page (data-model.md D23, FR-040; Adel, 24 Dec 2026, option A,
// https://claude.ai/artifact/EYnqKXwd3VVxpxDrA98ZaQ#q3): one list of every address signed up from
// the shop's footer, newest first, 20 to a page, with its language, the day it signed up and its
// status; how many are subscribed under the title; "Download CSV" gives the subscribed ones as
// `email,language,date` for any mailing tool.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, StatusBadge, Table, Text } from "@medusajs/ui";
import { useEffect, useState } from "react";
import { call } from "../../lib/request";

const NEWSLETTER_PATH = "/admin/newsletter";
const PAGE_SIZE = 20;

interface Signup {
  email: string;
  locale: "en" | "ar";
  createdAt: string;
  unsubscribedAt: string | null;
}
interface List {
  signups: Signup[];
  count: number;
  subscribed: number;
}

const LANGUAGE = { en: "English", ar: "Arabic" } as const;

/** Days in Egypt: "23 Dec 2026", and "18 Dec" for when it unsubscribed. */
const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Cairo",
});
const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Africa/Cairo",
});

const NewsletterPage = () => {
  const [page, setPage] = useState(0);
  const [list, setList] = useState<List | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    call<List>(`${NEWSLETTER_PATH}?offset=${String(page * PAGE_SIZE)}&limit=${String(PAGE_SIZE)}`)
      .then((answer) => {
        if (current) setList(answer);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [page]);

  if (list === null || failed) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {failed
            ? "The newsletter list could not be loaded. Reload the page to try again."
            : "Loading the newsletter list…"}
        </Text>
      </Container>
    );
  }

  const pageCount = Math.max(1, Math.ceil(list.count / PAGE_SIZE));
  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <div>
          <Heading level="h1">Newsletter</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            {`Sign-ups from the shop's footer · ${String(list.subscribed)} subscribed`}
          </Text>
        </div>
        <Button size="small" variant="secondary" asChild>
          <a href={`${NEWSLETTER_PATH}/export`} download>
            Download CSV
          </a>
        </Button>
      </div>
      {list.count === 0 ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          No sign-ups yet. Addresses signed up from the shop&apos;s footer show here.
        </Text>
      ) : (
        <div>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Email</Table.HeaderCell>
                <Table.HeaderCell>Language</Table.HeaderCell>
                <Table.HeaderCell>Signed up</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {list.signups.map((signup) => (
                <Table.Row key={signup.email}>
                  <Table.Cell>{signup.email}</Table.Cell>
                  <Table.Cell>{LANGUAGE[signup.locale]}</Table.Cell>
                  <Table.Cell className="text-ui-fg-subtle">
                    {day.format(new Date(signup.createdAt))}
                  </Table.Cell>
                  <Table.Cell>
                    {signup.unsubscribedAt === null ? (
                      <StatusBadge color="green">Subscribed</StatusBadge>
                    ) : (
                      <StatusBadge color="grey">
                        {`Unsubscribed ${dayMonth.format(new Date(signup.unsubscribedAt))}`}
                      </StatusBadge>
                    )}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <Table.Pagination
            count={list.count}
            pageSize={PAGE_SIZE}
            pageIndex={page}
            pageCount={pageCount}
            canPreviousPage={page > 0}
            canNextPage={page + 1 < pageCount}
            previousPage={() => {
              setPage(page - 1);
            }}
            nextPage={() => {
              setPage(page + 1);
            }}
          />
        </div>
      )}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Newsletter",
  rank: 16,
  permissions: ["casamia_shop:read"],
});

export default NewsletterPage;

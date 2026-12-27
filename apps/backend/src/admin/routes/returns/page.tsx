// The "Returns" page (feature 005 phase 6, FR-037, FR-040, contracts/admin-api.md "Returns"; a pick
// taken while Adel was away, docs/decisions.md): the returns that are not over, by what the team does
// next: answer the customer, refund the pieces that are back, wait for those on their way; and, a tab
// away, those closed and those declined. Everything is done on the order, a press away.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Tabs, Text } from "@medusajs/ui";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { ListedReturn } from "../../../lib/returns-list";
import type { ReturnStatus } from "../../../modules/return-request/values";
import { day, egp } from "../../lib/casamia-order";
import { call } from "../../lib/request";
import { REASON_NAMES, RefundDue } from "../../lib/returns";
import { pieceLine } from "../../lib/stop-words";

const TABS = [
  ["open", "Open"],
  ["refunded", "Closed"],
  ["declined", "Declined"],
] as const;
type Tab = (typeof TABS)[number][0];

/** The parts of the open ones, in the order the backend lists them. */
const PARTS: { status: ReturnStatus; title: string; says: string }[] = [
  {
    status: "sent",
    title: "Waiting for your answer",
    says: "Accept or decline each on its order. The customer is emailed your answer.",
  },
  {
    status: "received",
    title: "Pieces are back",
    says: "The owner refunds each on its order, by its day.",
  },
  {
    status: "refunded",
    title: "Refund not sent yet",
    says: "On each order, record the transfer as sent, or try the refund again. The return is then closed.",
  },
  {
    status: "accepted",
    title: "On their way back",
    says: "Once the pieces are here, say on the order how they came back.",
  },
];

const PAGE = 50;

const Row = ({ request }: { request: ListedReturn }) => (
  <li className="grid gap-x-6 gap-y-2 px-6 py-4 md:grid-cols-[1fr_2fr_1fr]">
    <div>
      <Text size="small" weight="plus">
        <Link to={`/orders/${request.order.id}`} className="underline">
          {`Order ${String(request.order.number)}`}
        </Link>
      </Text>
      <Text size="small">{request.order.name}</Text>
      <Text size="xsmall" className="text-ui-fg-subtle">
        {`Asked on ${day(request.askedAt)}`}
      </Text>
    </div>
    <ul className="flex flex-col gap-y-1">
      {request.pieces.map((piece, index) => (
        <li key={index}>
          <Text size="small">{pieceLine(piece)}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {REASON_NAMES[piece.reason]}
          </Text>
        </li>
      ))}
    </ul>
    <div>
      <Text size="small">{`They were told ${egp(request.offered)}`}</Text>
      {request.refundDue !== null && <RefundDue refundDue={request.refundDue} />}
    </div>
  </li>
);

const Listed = ({ tab }: { tab: Tab }) => {
  const { data, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["casamia", "returns", tab],
    queryFn: ({ pageParam }) =>
      call<{ returns: ListedReturn[]; count: number }>(
        `/admin/return-requests?limit=${String(PAGE)}&offset=${String(pageParam)}${tab === "open" ? "" : `&status=${tab}`}`,
      ),
    initialPageParam: 0,
    getNextPageParam: ({ count }, pages) => {
      const read = pages.length * PAGE;
      return read < count ? read : undefined;
    },
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
  });
  if (data === undefined) {
    return (
      <Text size="small" className="text-ui-fg-subtle px-6 py-4">
        {isError
          ? "The returns could not be loaded. Reload the page to try again."
          : "Loading the returns…"}
      </Text>
    );
  }
  const returns = data.pages.flatMap((page) => page.returns);
  const list = (label: string, shown: ListedReturn[]) => (
    <ul aria-label={label} className="divide-y">
      {shown.map((request) => (
        <Row key={request.id} request={request} />
      ))}
    </ul>
  );
  return (
    <>
      {returns.length === 0 && (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          {tab === "open"
            ? "No open returns. One comes here when a customer asks, or when you start one on a delivered order."
            : "None yet."}
        </Text>
      )}
      {tab === "open"
        ? PARTS.map(({ status, title, says }) => {
            const shown = returns.filter((request) => request.status === status);
            return shown.length === 0 ? null : (
              <section
                key={status}
                aria-labelledby={`returns-${status}`}
                className="divide-y border-t"
              >
                <div className="px-6 py-4">
                  <Heading level="h2" id={`returns-${status}`}>
                    {title}
                  </Heading>
                  <Text size="small" className="text-ui-fg-subtle">
                    {says}
                  </Text>
                </div>
                {list(title, shown)}
              </section>
            );
          })
        : returns.length > 0 && list(tab === "refunded" ? "Closed" : "Declined", returns)}
      {hasNextPage && (
        <div className="border-t px-6 py-4">
          <Button
            size="small"
            variant="secondary"
            isLoading={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            Show more
          </Button>
        </div>
      )}
    </>
  );
};

const ReturnsPage = () => {
  const [tab, setTab] = useState<Tab>("open");
  return (
    <Container className="p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Returns</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Pieces customers send back. Open the order to answer one, to say its pieces are back, or
          to start one for a customer who called.
        </Text>
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as Tab);
        }}
      >
        <div className="border-t px-6 py-3">
          <Tabs.List>
            {TABS.map(([value, label]) => (
              <Tabs.Trigger key={value} value={value}>
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </div>
        {TABS.map(([value]) => (
          <Tabs.Content key={value} value={value} className="border-t">
            <Listed tab={value} />
          </Tabs.Content>
        ))}
      </Tabs>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Returns",
  rank: 3,
  permissions: ["casamia_returns:read"],
});

export default ReturnsPage;

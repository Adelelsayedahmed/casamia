// "Orders by stage", above Medusa's list of orders (feature 005, FR-006, contracts/admin-api.md
// "Lists"; a pick taken while Adel was away, docs/decisions.md): how many orders wait at each stage
// and how many are late. Pressing one lists them here, with a link to each; pressing it again closes
// the list. Medusa's own list stays as it is: it can't filter by a stage of ours.
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { Button, Container, Heading, Table, Text } from "@medusajs/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { OpenCounts, StagedOrder } from "../../lib/orders-by-stage";
import { egp } from "../lib/casamia-order";
import { DueDay, STAGE_NAMES, StageBadge } from "../lib/order-stage";
import { call } from "../lib/request";

type Shown = keyof OpenCounts;
interface Answer {
  orders: StagedOrder[];
  count: number;
  open: OpenCounts;
}

const PAGE = 20;
const CHIPS: [Shown, string][] = [
  ["placed", STAGE_NAMES.placed],
  ["in_production", STAGE_NAMES.in_production],
  ["quality_check", STAGE_NAMES.quality_check],
  ["ready", STAGE_NAMES.ready],
  ["late", "Late"],
];

const OrderStages = () => {
  const [shown, setShown] = useState<Shown | null>(null);
  const [page, setPage] = useState(0);
  const which: Record<string, string> =
    shown === null ? {} : shown === "late" ? { late: "true" } : { stage: shown };
  const query = new URLSearchParams({
    ...which,
    // Only the counts, until a stage is pressed.
    limit: String(shown === null ? 1 : PAGE),
    offset: String(page * PAGE),
  }).toString();
  const { data, isError } = useQuery({
    queryKey: ["casamia", "order-stages", query],
    queryFn: () => call<Answer>(`/admin/order-stages?${query}`),
    // The counts stay while a stage's orders are on their way.
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
  });

  const show = (stage: Shown) => {
    setShown(stage === shown ? null : stage);
    setPage(0);
  };
  const pages = data === undefined ? 0 : Math.ceil(data.count / PAGE);
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Heading level="h2">Orders by stage</Heading>
        {data === undefined ? (
          <Text size="small" className="text-ui-fg-subtle">
            {isError ? "The stages could not be loaded. Reload the page to try again." : "Loading…"}
          </Text>
        ) : (
          <div className="flex flex-wrap gap-2">
            {CHIPS.map(([stage, name]) => (
              <Button
                key={stage}
                size="small"
                variant={stage === shown ? "primary" : "secondary"}
                aria-pressed={stage === shown}
                className={
                  stage === "late" && data.open.late > 0 && shown !== "late"
                    ? "text-ui-fg-error"
                    : undefined
                }
                onClick={() => {
                  show(stage);
                }}
              >
                {`${name} · ${String(data.open[stage])}`}
              </Button>
            ))}
          </div>
        )}
      </div>
      {shown !== null && data !== undefined && (
        <>
          {data.count === 0 ? (
            <Text size="small" className="text-ui-fg-subtle px-6 py-4">
              No orders here.
            </Text>
          ) : (
            <div className="overflow-x-auto">
              <Table aria-label={CHIPS.find(([stage]) => stage === shown)?.[1]}>
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell>Order</Table.HeaderCell>
                    <Table.HeaderCell>Customer</Table.HeaderCell>
                    <Table.HeaderCell>Stage</Table.HeaderCell>
                    <Table.HeaderCell>Due</Table.HeaderCell>
                    <Table.HeaderCell className="text-end">Total</Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {data.orders.map((order) => (
                    <Table.Row key={order.id}>
                      <Table.Cell>
                        <Link to={`/orders/${order.id}`} className="text-ui-fg-interactive">
                          {`#${String(order.number)}`}
                        </Link>
                      </Table.Cell>
                      <Table.Cell>{order.name}</Table.Cell>
                      <Table.Cell>
                        <StageBadge stage={order.stage} />
                      </Table.Cell>
                      <Table.Cell>
                        <DueDay {...order} />
                      </Table.Cell>
                      <Table.Cell className="text-end">{egp(order.total)}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-end gap-3 px-6 py-3">
              <Text size="small" className="text-ui-fg-subtle">
                {`Page ${String(page + 1)} of ${String(pages)}`}
              </Text>
              <Button
                size="small"
                variant="secondary"
                disabled={page === 0}
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                Previous
              </Button>
              <Button
                size="small"
                variant="secondary"
                disabled={page + 1 >= pages}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "order.list.before" });

export default OrderStages;

// The "Workshop" page (feature 005, FR-005, contracts/admin-api.md "Lists"; a pick taken while Adel
// was away, docs/decisions.md): the orders to make, the earliest due day first, each with its pieces.
// An order opens on a page of its own, where it is moved. Read again whenever the window is looked at.
import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Container, Heading, Text } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { WorkshopOrder } from "../../../lib/workshop";
import { DueDay, StageBadge } from "../../lib/order-stage";
import { call } from "../../lib/request";
import { PieceToMake } from "../../lib/workshop-piece";

/** What the page says while it has no list to show. */
function said({ orders, failed }: { orders: WorkshopOrder[] | undefined; failed: boolean }) {
  if (orders !== undefined) return orders.length === 0 ? "Nothing to make right now." : null;
  return failed
    ? "The orders to make could not be loaded. Reload the page to try again."
    : "Loading the orders to make…";
}

const WorkshopPage = () => {
  const { data, isError } = useQuery({
    queryKey: ["casamia", "workshop"],
    queryFn: () => call<{ orders: WorkshopOrder[] }>("/admin/workshop"),
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
  });
  const says = said({ orders: data?.orders, failed: isError });
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Workshop</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          The orders to make, the earliest due day first. Open one to move it on.
        </Text>
      </div>
      {says !== null && (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          {says}
        </Text>
      )}
      <ul className="divide-y">
        {data?.orders.map((order) => (
          <li
            key={order.id}
            className="hover:bg-ui-bg-base-hover relative flex flex-col gap-y-3 px-6 py-4"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Heading level="h2">
                {/* The whole row opens it. */}
                <Link
                  to={`/workshop/${order.id}`}
                  className="after:absolute after:inset-0 focus-visible:underline"
                >
                  {`Order ${String(order.number)}`}
                </Link>
              </Heading>
              <StageBadge stage={order.stage} />
              <DueDay {...order} />
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {order.pieces.map((piece, at) => (
                <PieceToMake key={at} piece={piece} large={false} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Workshop",
  rank: 5,
  permissions: ["casamia_workshop:read"],
});

export default WorkshopPage;
